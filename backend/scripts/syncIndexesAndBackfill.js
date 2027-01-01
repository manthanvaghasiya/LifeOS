/**
 * Safe, idempotent database audit & maintenance script for LifeOS (All 24 models).
 *
 * Modes:
 *   Read-only pre-flight audit:  node backend/scripts/syncIndexesAndBackfill.js --audit
 *   Safe backfill + syncIndexes: node backend/scripts/syncIndexesAndBackfill.js
 */
const dns = require('dns');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Habit = require('../models/Habit');
const Goal = require('../models/Goal');
const Note = require('../models/Note');
const Task = require('../models/Task');
const BusinessRoutine = require('../models/BusinessRoutine');
const KhataParty = require('../models/KhataParty');
const Budget = require('../models/Budget');
const Ipo = require('../models/Ipo');
const RecurringItem = require('../models/RecurringItem');
const RecurringExecution = require('../models/RecurringExecution');
const Lead = require('../models/Lead');
const Health = require('../models/Health');
const Asset = require('../models/Asset');
const Project = require('../models/Project');
const ProjectPhase = require('../models/ProjectPhase');
const ProjectTask = require('../models/ProjectTask');
const ProjectVendor = require('../models/ProjectVendor');
const PortfolioSnapshot = require('../models/PortfolioSnapshot');
const AiBrief = require('../models/AiBrief');
const AiKeyPool = require('../models/AiKeyPool');
const CalendarConnection = require('../models/CalendarConnection');
const IdempotencyKey = require('../models/IdempotencyKey');
const AuditLog = require('../models/AuditLog');

const ALL_MODELS = [
  User,
  Transaction,
  Habit,
  Goal,
  Note,
  Task,
  BusinessRoutine,
  KhataParty,
  Budget,
  Ipo,
  RecurringItem,
  RecurringExecution,
  Lead,
  Health,
  Asset,
  Project,
  ProjectPhase,
  ProjectTask,
  ProjectVendor,
  PortfolioSnapshot,
  AiBrief,
  AiKeyPool,
  CalendarConnection,
  IdempotencyKey,
  AuditLog,
];

const AUDIT_ONLY = process.argv.includes('--audit');

const connect = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing.');
  const attempt = () => mongoose.connect(uri, { serverSelectionTimeoutMS: 6000 });
  try {
    await attempt();
  } catch (err) {
    if (uri.startsWith('mongodb+srv://') && /querySrv\s+E(CONNREFUSED|REFUSED|TIMEOUT)/i.test(err.message || '')) {
      console.warn('Local DNS refused SRV lookup, retrying via 8.8.8.8 / 1.1.1.1...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await attempt();
    } else {
      throw err;
    }
  }
};

const runReadOnlyAudit = async (db) => {
  console.log('\n=== READ-ONLY DATABASE PRE-FLIGHT AUDIT ===');
  const hello = await db.admin().command({ hello: 1 });
  const txSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
  console.log(`Replica set / transactions supported: ${txSupported ? 'YES' : 'NO'} (${hello.setName || hello.msg || 'standalone'})`);

  const counts = {};
  for (const Model of ALL_MODELS) {
    counts[Model.collection.name] = await Model.collection.countDocuments();
  }
  console.log('\nCollection counts:');
  Object.entries(counts).forEach(([name, c]) => console.log(`  - ${name}: ${c}`));

  // Referential checks (read-only)
  const validIds = async (col) =>
    new Set((await db.collection(col).find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id)));

  const [userIds, goalIds, txIds, assetIds, projectIds, phaseIds, vendorIds] = await Promise.all([
    validIds('users'),
    validIds('goals'),
    validIds('transactions'),
    validIds('assets'),
    validIds('projects'),
    validIds('projectphases'),
    validIds('projectvendors'),
  ]);

  const txMissingPaise = await Transaction.collection.countDocuments({
    $or: [{ amountPaise: { $exists: false } }, { amountPaise: null }],
  });
  const txMissingDeletedAt = await Transaction.collection.countDocuments({ deletedAt: { $exists: false } });
  const badTransferTx = await Transaction.collection.countDocuments({
    $or: [
      { type: 'transfer', transferTo: null },
      { type: { $in: ['income', 'expense'] }, transferTo: { $ne: null } },
    ],
  });

  const ipoLinks = await Ipo.collection.find({ linkedTransactionId: { $ne: null } }, { projection: { linkedTransactionId: 1 } }).toArray();
  const brokenIpoLinks = ipoLinks.filter((d) => !txIds.has(String(d.linkedTransactionId))).length;

  const taskLinks = await Task.collection.find({ linkedGoal: { $ne: null } }, { projection: { linkedGoal: 1 } }).toArray();
  const brokenTaskGoals = taskLinks.filter((d) => !goalIds.has(String(d.linkedGoal))).length;

  const recLinks = await RecurringItem.collection.find({ linkedAssetId: { $ne: null } }, { projection: { linkedAssetId: 1 } }).toArray();
  const brokenRecAssets = recLinks.filter((d) => !assetIds.has(String(d.linkedAssetId))).length;

  const txProj = await Transaction.collection.find(
    { $or: [{ projectId: { $ne: null } }, { phaseId: { $ne: null } }, { vendorId: { $ne: null } }] },
    { projection: { projectId: 1, phaseId: 1, vendorId: 1, user: 1 } }
  ).toArray();
  const brokenTxProj = txProj.filter((t) => t.projectId && !projectIds.has(String(t.projectId))).length;
  const brokenTxPhase = txProj.filter((t) => t.phaseId && !phaseIds.has(String(t.phaseId))).length;
  const brokenTxVendor = txProj.filter((t) => t.vendorId && !vendorIds.has(String(t.vendorId))).length;

  // Duplicate case-insensitive KhataParty names per user
  const dupKhata = await KhataParty.collection.aggregate([
    { $project: { user: 1, lowerName: { $toLower: { $trim: { input: '$name' } } } } },
    { $group: { _id: { user: '$user', lowerName: '$lowerName' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();

  // Orphaned docs belonging to deleted users
  let orphanUserDocs = 0;
  for (const Model of ALL_MODELS) {
    if (Model === User) continue;
    const docs = await Model.collection.find({}, { projection: { user: 1 } }).toArray();
    orphanUserDocs += docs.filter((d) => d.user && !userIds.has(String(d.user))).length;
  }

  console.log('\nIntegrity checks:');
  console.log(`  - Transactions missing amountPaise: ${txMissingPaise}`);
  console.log(`  - Transactions missing deletedAt: ${txMissingDeletedAt}`);
  console.log(`  - Transactions violating transferTo invariant: ${badTransferTx}`);
  console.log(`  - Broken Ipo.linkedTransactionId refs: ${brokenIpoLinks}`);
  console.log(`  - Broken Task.linkedGoal refs: ${brokenTaskGoals}`);
  console.log(`  - Broken RecurringItem.linkedAssetId refs: ${brokenRecAssets}`);
  console.log(`  - Broken Transaction.{projectId,phaseId,vendorId}: ${brokenTxProj}, ${brokenTxPhase}, ${brokenTxVendor}`);
  console.log(`  - Duplicate KhataParty names (case-insensitive): ${dupKhata.length}`);
  console.log(`  - Orphaned records referencing missing User: ${orphanUserDocs}`);
};

const backfillTransactionsBatched = async () => {
  const cursor = Transaction.collection.find(
    {
      $or: [
        { amountPaise: { $exists: false } },
        { amountPaise: null },
        { deletedAt: { $exists: false } },
        { scope: { $exists: false } },
      ],
    },
    { projection: { _id: 1, amount: 1, amountPaise: 1, deletedAt: 1, scope: 1 } }
  ).batchSize(500);

  let ops = [];
  let updated = 0;
  while (await cursor.hasNext()) {
    const doc = await cursor.next();
    const $set = {};
    if (!doc.scope) $set.scope = 'personal';
    if (doc.deletedAt === undefined) $set.deletedAt = null;
    if (doc.amountPaise == null && Number.isFinite(Number(doc.amount)) && Number(doc.amount) > 0) {
      const paise = Math.round((Number(doc.amount) + Number.EPSILON) * 100);
      if (Number.isSafeInteger(paise) && paise >= 1) $set.amountPaise = paise;
    }
    if (Object.keys($set).length > 0) {
      ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set } } });
    }
    if (ops.length >= 500) {
      const r = await Transaction.collection.bulkWrite(ops, { ordered: false });
      updated += r.modifiedCount;
      ops = [];
    }
  }
  if (ops.length > 0) {
    const r = await Transaction.collection.bulkWrite(ops, { ordered: false });
    updated += r.modifiedCount;
  }
  console.log(`Transactions backfilled (amountPaise/deletedAt/scope): ${updated}`);
};

(async () => {
  await connect();
  const db = mongoose.connection.db;
  console.log(`Connected to DB: ${db.databaseName}`);

  await runReadOnlyAudit(db);

  if (AUDIT_ONLY) {
    console.log('\nAudit-only mode complete (zero mutations executed).');
    await mongoose.disconnect();
    return;
  }

  console.log('\n=== SAFE EXPAND-AND-CONTRACT BACKFILL & INDEX SYNC ===');
  await backfillTransactionsBatched();

  const habitRes = await Habit.collection.updateMany(
    { trackingType: { $exists: false } },
    { $set: { trackingType: 'boolean', dailyTarget: null, unit: '', logs: {} } }
  );
  console.log(`Habits backfilled: ${habitRes.modifiedCount}`);

  const assetRes = await Asset.collection.updateMany(
    { assetClass: { $exists: false } },
    { $set: { assetClass: 'Other', subCategory: 'Other', broker: 'Other', unitType: 'units', investedAmount: 0 } }
  );
  console.log(`Assets backfilled: ${assetRes.modifiedCount}`);

  // Null broken Task.linkedGoal pointers (non-destructive)
  const validGoalIds = new Set(
    (await Goal.collection.find({}, { projection: { _id: 1 } }).toArray()).map((g) => String(g._id))
  );
  const linkedTasks = await Task.collection.find({ linkedGoal: { $ne: null } }, { projection: { _id: 1, linkedGoal: 1 } }).toArray();
  const brokenTaskIds = linkedTasks.filter((t) => !validGoalIds.has(String(t.linkedGoal))).map((t) => t._id);
  if (brokenTaskIds.length > 0) {
    const taskFix = await Task.collection.updateMany({ _id: { $in: brokenTaskIds } }, { $set: { linkedGoal: null } });
    console.log(`Broken Task.linkedGoal refs nulled: ${taskFix.modifiedCount}`);
  } else {
    console.log('Broken Task.linkedGoal refs nulled: 0');
  }

  console.log(`\nSyncing indexes across ${ALL_MODELS.length} models...`);
  for (const Model of ALL_MODELS) {
    await Model.createCollection().catch(() => {});
    const dropped = await Model.syncIndexes();
    const idxs = await Model.collection.indexes();
    console.log(`  - ${Model.collection.name}: ${idxs.length} indexes${dropped.length ? ` (dropped: ${dropped.join(', ')})` : ''}`);
  }

  console.log('\nDatabase maintenance complete.');
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Maintenance failed:', err.message);
  process.exit(1);
});
