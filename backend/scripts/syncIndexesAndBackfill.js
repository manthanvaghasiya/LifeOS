/**
 * Safe, idempotent database maintenance script for LifeOS:
 * 1. Backfills missing legacy defaults (never deletes any documents)
 * 2. Nulls out broken foreign-key references (keeps child records intact)
 * 3. Runs syncIndexes() across all 14 Mongoose models
 *
 * Usage: node backend/scripts/syncIndexesAndBackfill.js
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
const Lead = require('../models/Lead');
const Health = require('../models/Health');
const Asset = require('../models/Asset');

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
  Lead,
  Health,
  Asset,
];

const connect = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI is missing.');
  const attempt = () => mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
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

(async () => {
  await connect();
  const db = mongoose.connection.db;
  console.log(`Connected to DB: ${db.databaseName}`);

  // 1. Backfill Transaction.scope -> 'personal'
  const txRes = await Transaction.collection.updateMany(
    { scope: { $exists: false } },
    { $set: { scope: 'personal' } }
  );
  console.log(`Transactions backfilled (scope='personal'): ${txRes.modifiedCount}`);

  // 2. Backfill Habit legacy tracking fields
  const habitRes = await Habit.collection.updateMany(
    { trackingType: { $exists: false } },
    { $set: { trackingType: 'boolean', dailyTarget: null, unit: '', logs: {} } }
  );
  console.log(`Habits backfilled (trackingType='boolean'): ${habitRes.modifiedCount}`);

  // 3. Backfill Asset defaults if any legacy docs exist
  const assetRes = await Asset.collection.updateMany(
    { assetClass: { $exists: false } },
    { $set: { assetClass: 'Other', subCategory: 'Other', broker: 'Other', unitType: 'units', investedAmount: 0 } }
  );
  console.log(`Assets backfilled: ${assetRes.modifiedCount}`);

  // 4. Clean up broken Task.linkedGoal pointers (non-destructive)
  const validGoalIds = new Set(
    (await Goal.collection.find({}, { projection: { _id: 1 } }).toArray()).map((g) => String(g._id))
  );
  const linkedTasks = await Task.collection.find({ linkedGoal: { $ne: null } }, { projection: { _id: 1, linkedGoal: 1 } }).toArray();
  const brokenTaskIds = linkedTasks
    .filter((t) => !validGoalIds.has(String(t.linkedGoal)))
    .map((t) => t._id);
  if (brokenTaskIds.length > 0) {
    const taskFix = await Task.collection.updateMany(
      { _id: { $in: brokenTaskIds } },
      { $set: { linkedGoal: null } }
    );
    console.log(`Broken Task.linkedGoal refs nulled: ${taskFix.modifiedCount}`);
  } else {
    console.log('Broken Task.linkedGoal refs nulled: 0');
  }

  // 5. Ensure all collections exist & sync Mongoose indexes
  console.log('Syncing indexes across 14 models...');
  for (const Model of ALL_MODELS) {
    await Model.createCollection().catch(() => {});
    const dropped = await Model.syncIndexes();
    const idxs = await Model.collection.indexes();
    console.log(`  - ${Model.collection.name}: ${idxs.length} indexes${dropped.length ? ` (dropped: ${dropped.join(', ')})` : ''}`);
  }

  console.log('Database maintenance complete.');
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Maintenance failed:', err.message);
  process.exit(1);
});
