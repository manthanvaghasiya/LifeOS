const BusinessRoutine = require('../models/BusinessRoutine');
const User = require('../models/User');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const DEFAULT_BUSINESS_ROUTINES = [
  { title: 'LifeOS daily update', category: 'Operations', timeSlot: 'morning', scheduledTime: '9:00 AM', note: 'Morning start: review today’s goals, habits, and pending tasks.', linkPath: '/', order: 0 },
  { title: 'If business transaction, add in Khata', category: 'Finance', timeSlot: 'morning', scheduledTime: '9:15 AM', note: 'Morning start: log any business income, expense, or payment in Khata.', linkPath: '/transactions?tab=khata', order: 1 },
  { title: 'Gmail and mail check', category: 'Comms', timeSlot: 'morning', scheduledTime: '9:30 AM', note: 'Morning check: check inbox, reply to important emails, and clear follow-ups.', linkPath: '', order: 2 },
  { title: 'LinkedIn message check', category: 'Marketing', timeSlot: 'morning', scheduledTime: '9:45 AM', note: 'Morning check: check DMs and replies across both LinkedIn accounts.', linkPath: '', order: 3 },
  { title: 'check gemini all automation', category: 'Operations', timeSlot: 'morning', scheduledTime: '10:00 AM', note: 'Morning check: review and apply Gemini automation updates.', linkPath: '/', order: 4 },
  { title: 'Note down lead chat', category: 'Sales & Leads', timeSlot: 'afternoon', scheduledTime: '11:00 AM', note: '11:00 AM: record client details, requirements, and chat summaries in Notes.', linkPath: '/notes', order: 5 },
  { title: 'Cold call and follow-up', category: 'Sales & Leads', timeSlot: 'afternoon', scheduledTime: '11–5 PM', note: '11:00 AM – 5:00 PM: make outbound calls and follow up with warm prospects.', linkPath: '', order: 6 },
  { title: 'Investment check and IPO check', category: 'Finance', timeSlot: 'afternoon', scheduledTime: '1:00 PM', note: '1:00 PM (Afternoon): review portfolio, open IPOs, and allotment updates.', linkPath: '/assets?tab=ipos', order: 7 },
  { title: 'LinkedIn proposal send to connection', category: 'Marketing', timeSlot: 'evening', scheduledTime: '6:30 PM', note: 'Evening: send targeted proposals and outreach to LinkedIn connections.', linkPath: '', order: 8 },
  { title: 'Upwork account update and chat', category: 'Freelance', timeSlot: 'evening', scheduledTime: '9:00 PM', note: 'Night / early morning: reply to client messages, update proposals, and check invites.', linkPath: '', order: 9 },
  { title: 'Freelancer job check', category: 'Freelance', timeSlot: 'evening', scheduledTime: '', note: 'Browse new jobs and submit targeted bids on Freelancer.', linkPath: '', order: 10 },
];

const getLocalTodayFallback = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const calculateRoutineStreak = (completedDates, referenceDateStr) => {
  if (!completedDates || completedDates.length === 0) return 0;
  const sorted = [...new Set(completedDates)].sort((a, b) => (a < b ? 1 : -1));
  const refStr = DATE_REGEX.test(referenceDateStr) ? referenceDateStr : getLocalTodayFallback();

  const refDate = new Date(`${refStr}T00:00:00.000Z`);
  const yesterdayDate = new Date(refDate);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yestStr = yesterdayDate.toISOString().split('T')[0];

  if (sorted[0] !== refStr && sorted[0] !== yestStr) return 0;

  let streak = 0;
  const cursor = new Date(`${sorted[0]}T00:00:00.000Z`);
  const dateSet = new Set(sorted);

  while (dateSet.has(cursor.toISOString().split('T')[0])) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
};

const sanitizeLinkPath = (raw) => {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed.slice(0, 120);
  return '';
};

const formatRoutine = (doc, referenceDateStr) => {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject({ flattenMaps: true }) : { ...doc };
  const rawNotes = obj.dailyNotes instanceof Map ? Object.fromEntries(obj.dailyNotes) : (obj.dailyNotes || {});
  return {
    ...obj,
    completedDates: [...new Set(obj.completedDates || [])],
    dailyNotes: rawNotes,
    streak: obj.kind === 'daily' ? calculateRoutineStreak(obj.completedDates, referenceDateStr) : 0,
  };
};

const seedDefaultsIfNeeded = async (userId) => {
  const user = await User.findById(userId).select('routineInitialized').lean();
  if (!user || user.routineInitialized) return;

  const existingDailyCount = await BusinessRoutine.countDocuments({ user: userId, kind: 'daily' });
  if (existingDailyCount === 0) {
    await BusinessRoutine.insertMany(
      DEFAULT_BUSINESS_ROUTINES.map((item) => ({
        ...item,
        user: userId,
        kind: 'daily',
        completedDates: [],
        dailyNotes: {},
      }))
    );
  }

  user.routineInitialized = true;
  await user.save();
};

const restoreMissingDefaults = async (userId, referenceDateStr) => {
  const existing = await BusinessRoutine.find({ user: userId, kind: 'daily' });
  const existingTitles = new Set(existing.map((i) => i.title.trim().toLowerCase()));
  const maxOrder = existing.reduce((max, i) => Math.max(max, i.order || 0), -1);

  const toInsert = DEFAULT_BUSINESS_ROUTINES
    .filter((d) => !existingTitles.has(d.title.trim().toLowerCase()))
    .map((d, idx) => ({
      ...d,
      user: userId,
      kind: 'daily',
      order: maxOrder + 1 + idx,
      completedDates: [],
      dailyNotes: {},
    }));

  if (toInsert.length > 0) await BusinessRoutine.insertMany(toInsert);
  await User.findByIdAndUpdate(userId, { routineInitialized: true });

  const allItems = await BusinessRoutine.find({ user: userId }).sort({ kind: 1, order: 1, createdAt: -1 });
  return {
    addedCount: toInsert.length,
    items: allItems.map((item) => formatRoutine(item, referenceDateStr)),
  };
};

module.exports = {
  DATE_REGEX,
  getLocalTodayFallback,
  calculateRoutineStreak,
  sanitizeLinkPath,
  formatRoutine,
  seedDefaultsIfNeeded,
  restoreMissingDefaults,
};
