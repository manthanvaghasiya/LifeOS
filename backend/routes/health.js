const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Health = require('../models/Health');
const Habit = require('../models/Habit');
const { protect } = require('../middleware/authMiddleware');

// IST-aware today key ("YYYY-MM-DD") so India midnight rolls cleanly at 12:00 AM IST
const getIstTodayKey = () => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

const getIstHHMM = (date = new Date()) => {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(11, 16);
};

const dateKeyToMidnightUtc = (key) => {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(String(key || '')) ? key : getIstTodayKey();
  return new Date(`${clean}T00:00:00.000Z`);
};

// Auto-sync matching Habits when key Health targets are achieved (non-blocking)
const syncHealthToHabits = async (userId, doc, dateKey) => {
  const synced = [];
  try {
    const habits = await Habit.find({ user: userId });
    if (!habits.length) return synced;

    const rules = [
      {
        regex: /water|hydra|paani|pani/i,
        achieved: (doc.waterMl || 0) >= (doc.waterGoalMl || 3000),
        value: Number(((doc.waterMl || 0) / 1000).toFixed(2)),
      },
      {
        regex: /step|walk|run|jog/i,
        achieved: (doc.totalSteps || 0) >= (doc.dailyStepGoal || 10000),
        value: Number(doc.totalSteps || 0),
      },
      {
        regex: /workout|gym|exer?cise|exrcise|yoga|fitness|sport/i,
        achieved: (doc.workoutDuration || 0) >= (doc.workoutGoalMin || 45),
        value: Number(doc.workoutDuration || 0),
      },
      {
        regex: /sleep|bed|rest/i,
        achieved: (doc.sleepHours || 0) >= (doc.sleepGoalHours || 7.5),
        value: Number(doc.sleepHours || 0),
      },
    ];

    for (const habit of habits) {
      const rule = rules.find((r) => r.regex.test(habit.title || ''));
      if (!rule || !rule.achieved) continue;

      const alreadyDone = (habit.completedDates || []).includes(dateKey);
      let changed = false;
      if (!alreadyDone) {
        habit.completedDates = [...(habit.completedDates || []), dateKey];
        changed = true;
      }

      if (habit.trackingType === 'target' || habit.trackingType === 'limit') {
        const existingLog = habit.logs?.get(dateKey);
        if (!existingLog || existingLog.value !== rule.value || !existingLog.completed) {
          habit.logs.set(dateKey, {
            value: rule.value,
            text: 'Auto-synced from Health',
            completed: true,
            updatedAt: new Date(),
          });
          changed = true;
        }
      }

      if (changed) {
        await habit.save();
        synced.push(habit.title);
      }
    }
  } catch (err) {
    console.warn('Health -> Habit auto-sync skipped:', err.message);
  }
  return synced;
};

// @route   GET /api/health
// @desc    Public system diagnostic check
// @access  Public
router.get('/', async (req, res) => {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const dbState = stateMap[mongoose.connection.readyState] || 'unknown';
  const isHealthy = mongoose.connection.readyState === 1 && !!process.env.JWT_SECRET;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'unhealthy',
    environment: process.env.NODE_ENV || 'development',
    database: {
      connected: mongoose.connection.readyState === 1,
      state: dbState,
      hasMongoUri: !!process.env.MONGO_URI,
    },
    auth: {
      hasJwtSecret: !!process.env.JWT_SECRET,
    },
    timestamp: new Date().toISOString(),
  });
});

// @route   GET /api/health/today
// @desc    Get user's health record for today (or ?date=YYYY-MM-DD)
// @access  Private
router.get('/today', protect, async (req, res) => {
  try {
    const dateKey = req.query.date || getIstTodayKey();
    const targetDate = dateKeyToMidnightUtc(dateKey);

    let healthData = await Health.findOne({
      user: req.user._id,
      date: targetDate,
    }).lean();

    // Check if an active overnight sleep session started yesterday
    const prevDate = new Date(targetDate);
    prevDate.setUTCDate(prevDate.getUTCDate() - 1);
    const yesterday = await Health.findOne({ user: req.user._id, date: prevDate })
      .select('sleepAutoStartAt bedTime')
      .lean();

    if (!healthData) {
      const latest = await Health.findOne({ user: req.user._id })
        .sort({ date: -1 })
        .lean();

      const carriedSupplements = Array.isArray(latest?.supplements)
        ? latest.supplements.map((s) => ({
            name: s.name,
            time: s.time || '',
            taken: false,
          }))
        : [];

      healthData = {
        date: targetDate.toISOString(),
        waterMl: 0,
        waterGoalMl: latest?.waterGoalMl || 3000,
        lastWaterLoggedAt: null,
        sleepHours: 0,
        sleepGoalHours: latest?.sleepGoalHours || 7.5,
        bedTime: '',
        wakeTime: '',
        sleepQuality: 0,
        sleepAutoStartAt: yesterday?.sleepAutoStartAt || null,
        totalSteps: 0,
        dailyStepGoal: latest?.dailyStepGoal || 10000,
        distanceKm: null,
        lastSyncedSource: '',
        lastHealthSyncAt: latest?.lastHealthSyncAt || null,
        workoutDuration: 0,
        workoutGoalMin: latest?.workoutGoalMin || 45,
        workouts: [],
        mood: 0,
        energyLevel: 0,
        stressLevel: 0,
        deskBreaks: 0,
        notes: '',
        supplements: carriedSupplements,
        weight: null,
        lastKnownWeight: latest?.weight ?? null,
        dailyCalorieGoal: latest?.dailyCalorieGoal || 2000,
        caloriesConsumed: 0,
        caloriesBurned: 0,
      };
    } else if (!healthData.sleepAutoStartAt && yesterday?.sleepAutoStartAt) {
      healthData.sleepAutoStartAt = yesterday.sleepAutoStartAt;
    }

    res.json(healthData);
  } catch (err) {
    console.error('Error fetching today health:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   GET /api/health/history?days=90
// @desc    Get user's health history (7, 30, 90, up to 180 days)
// @access  Private
router.get('/history', protect, async (req, res) => {
  try {
    const rawDays = Number(req.query.days) || 30;
    const days = Math.min(180, Math.max(7, rawDays));
    const start = dateKeyToMidnightUtc(getIstTodayKey());
    start.setUTCDate(start.getUTCDate() - (days - 1));

    const history = await Health.find({
      user: req.user._id,
      date: { $gte: start },
    })
      .sort({ date: 1 })
      .lean();

    res.json(history);
  } catch (err) {
    console.error('Error fetching health history:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/health/today
// @desc    Create or update today's (or specified date's) health metrics
// @access  Private
router.post('/today', protect, async (req, res) => {
  try {
    const dateKey = req.body?.date || getIstTodayKey();
    const targetDate = dateKeyToMidnightUtc(dateKey);

    const existing = await Health.findOne({ user: req.user._id, date: targetDate }).lean();

    const {
      waterMl,
      waterGoalMl,
      sleepHours,
      sleepGoalHours,
      bedTime,
      wakeTime,
      sleepQuality,
      totalSteps,
      dailyStepGoal,
      distanceKm,
      workoutDuration,
      workoutGoalMin,
      workouts,
      mood,
      energyLevel,
      stressLevel,
      deskBreaks,
      notes,
      supplements,
      weight,
      dailyCalorieGoal,
      caloriesConsumed,
      caloriesBurned,
    } = req.body || {};

    const updateData = {};
    if (waterMl !== undefined) {
      const nextWater = Math.max(0, Number(waterMl) || 0);
      updateData.waterMl = nextWater;
      if (nextWater > (existing?.waterMl || 0)) {
        updateData.lastWaterLoggedAt = new Date();
      }
    }
    if (waterGoalMl !== undefined) updateData.waterGoalMl = Math.max(500, Number(waterGoalMl) || 3000);
    if (sleepHours !== undefined) updateData.sleepHours = Math.max(0, Math.min(24, Number(sleepHours) || 0));
    if (sleepGoalHours !== undefined) updateData.sleepGoalHours = Math.max(4, Math.min(14, Number(sleepGoalHours) || 7.5));
    if (bedTime !== undefined) updateData.bedTime = String(bedTime || '').slice(0, 12);
    if (wakeTime !== undefined) updateData.wakeTime = String(wakeTime || '').slice(0, 12);
    if (sleepQuality !== undefined) updateData.sleepQuality = Math.max(0, Math.min(5, Number(sleepQuality) || 0));
    if (totalSteps !== undefined) updateData.totalSteps = Math.max(0, Number(totalSteps) || 0);
    if (dailyStepGoal !== undefined) updateData.dailyStepGoal = Math.max(500, Number(dailyStepGoal) || 10000);
    if (distanceKm !== undefined) {
      updateData.distanceKm = distanceKm === null || distanceKm === '' ? null : Math.max(0, Number(distanceKm) || 0);
    }
    if (workoutGoalMin !== undefined) updateData.workoutGoalMin = Math.max(5, Number(workoutGoalMin) || 45);
    if (mood !== undefined) updateData.mood = Math.max(0, Math.min(5, Number(mood) || 0));
    if (energyLevel !== undefined) updateData.energyLevel = Math.max(0, Math.min(5, Number(energyLevel) || 0));
    if (stressLevel !== undefined) updateData.stressLevel = Math.max(0, Math.min(5, Number(stressLevel) || 0));
    if (deskBreaks !== undefined) updateData.deskBreaks = Math.max(0, Number(deskBreaks) || 0);
    if (notes !== undefined) updateData.notes = String(notes || '').slice(0, 800);

    if (Array.isArray(workouts)) {
      const cleanWorkouts = workouts.slice(0, 20).map((w) => ({
        type: ['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other'].includes(w?.type)
          ? w.type
          : 'Gym',
        title: String(w?.title || '').trim().slice(0, 120),
        durationMin: Math.max(0, Math.min(600, Number(w?.durationMin) || 0)),
        intensity: ['Light', 'Moderate', 'High'].includes(w?.intensity) ? w.intensity : 'Moderate',
        notes: String(w?.notes || '').trim().slice(0, 300),
        loggedAt: w?.loggedAt ? new Date(w.loggedAt) : new Date(),
      }));
      updateData.workouts = cleanWorkouts;
      updateData.workoutDuration = cleanWorkouts.reduce((sum, w) => sum + w.durationMin, 0);
    } else if (workoutDuration !== undefined) {
      updateData.workoutDuration = Math.max(0, Number(workoutDuration) || 0);
    }

    if (Array.isArray(supplements)) {
      updateData.supplements = supplements
        .filter((s) => String(s?.name || '').trim())
        .slice(0, 25)
        .map((s) => ({
          name: String(s.name).trim().slice(0, 80),
          time: String(s.time || '').trim().slice(0, 20),
          taken: Boolean(s.taken),
        }));
    }

    if (weight !== undefined) {
      updateData.weight = weight === null || weight === '' ? null : Number(weight);
    }
    if (dailyCalorieGoal !== undefined) updateData.dailyCalorieGoal = Number(dailyCalorieGoal) || 2000;
    if (caloriesConsumed !== undefined) updateData.caloriesConsumed = Number(caloriesConsumed) || 0;
    if (caloriesBurned !== undefined) updateData.caloriesBurned = Number(caloriesBurned) || 0;

    const healthData = await Health.findOneAndUpdate(
      { user: req.user._id, date: targetDate },
      { $set: updateData },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    const syncedHabits = await syncHealthToHabits(req.user._id, healthData, targetDate.toISOString().slice(0, 10));

    res.json({
      ...healthData,
      syncedHabits,
    });
  } catch (err) {
    console.error('Error updating health data:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/health/water/quick
// @desc    Ultra-fast 1-tap water increment from hourly notification action
// @access  Private
router.post('/water/quick', protect, async (req, res) => {
  try {
    const deltaMl = Math.min(2000, Math.max(50, Number(req.body?.deltaMl) || 250));
    const dateKey = req.body?.date || getIstTodayKey();
    const targetDate = dateKeyToMidnightUtc(dateKey);

    const healthData = await Health.findOneAndUpdate(
      { user: req.user._id, date: targetDate },
      {
        $inc: { waterMl: deltaMl },
        $set: { lastWaterLoggedAt: new Date() },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    const syncedHabits = await syncHealthToHabits(req.user._id, healthData, dateKey);
    res.json({ ...healthData, addedMl: deltaMl, syncedHabits });
  } catch (err) {
    console.error('Error quick-logging water:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/health/sleep/action
// @desc    Alarm-connected 1-tap bedtime / wake-up auto sleep logger
// @access  Private
router.post('/sleep/action', protect, async (req, res) => {
  try {
    const { action, quality } = req.body || {};
    const now = new Date();
    const todayKey = getIstTodayKey();
    const targetDate = dateKeyToMidnightUtc(todayKey);

    if (action === 'sleep_start') {
      const hhmm = getIstHHMM(now);
      const doc = await Health.findOneAndUpdate(
        { user: req.user._id, date: targetDate },
        { $set: { sleepAutoStartAt: now, bedTime: hhmm } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({ ...doc, action: 'sleep_start' });
    }

    if (action === 'reset') {
      await Health.updateMany(
        { user: req.user._id, sleepAutoStartAt: { $ne: null } },
        { $set: { sleepAutoStartAt: null } }
      );
      return res.json({ ok: true, action: 'reset' });
    }

    if (action === 'wake_up') {
      // Find active sleep session (today or yesterday)
      const prevDate = new Date(targetDate);
      prevDate.setUTCDate(prevDate.getUTCDate() - 1);
      const activeDoc = await Health.findOne({
        user: req.user._id,
        date: { $in: [targetDate, prevDate] },
        sleepAutoStartAt: { $ne: null },
      })
        .sort({ date: -1 })
        .lean();

      const wakeHHMM = getIstHHMM(now);
      const update = {
        wakeTime: wakeHHMM,
        sleepAutoStartAt: null,
      };
      if (quality !== undefined) update.sleepQuality = Math.max(0, Math.min(5, Number(quality) || 0));

      if (activeDoc?.sleepAutoStartAt) {
        const hrs = (now.getTime() - new Date(activeDoc.sleepAutoStartAt).getTime()) / (1000 * 60 * 60);
        if (hrs > 0.25 && hrs <= 18) {
          update.sleepHours = Number(hrs.toFixed(1));
          update.bedTime = activeDoc.bedTime || getIstHHMM(new Date(activeDoc.sleepAutoStartAt));
        }
        // Clear stale marker on yesterday doc if applicable
        if (String(activeDoc.date).slice(0, 10) !== todayKey) {
          await Health.findByIdAndUpdate(activeDoc._id, { $set: { sleepAutoStartAt: null } });
        }
      }

      const healthData = await Health.findOneAndUpdate(
        { user: req.user._id, date: targetDate },
        { $set: update },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();

      const syncedHabits = await syncHealthToHabits(req.user._id, healthData, todayKey);
      return res.json({ ...healthData, action: 'wake_up', syncedHabits });
    }

    return res.status(400).json({ message: 'Invalid sleep action' });
  } catch (err) {
    console.error('Error in sleep action:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

// @route   POST /api/health/sync
// @desc    Ingest deduplicated daily Steps, Distance, Sleep & Workouts from Android Health Connect (Google Fit / Google Health)
// @access  Private
router.post('/sync', protect, async (req, res) => {
  try {
    const {
      date,
      totalSteps,
      distanceKm,
      sleepHours,
      workoutDuration,
      weight,
      source = 'health_connect',
      force = false,
    } = req.body || {};

    const dateKey = date || getIstTodayKey();
    const targetDate = dateKeyToMidnightUtc(dateKey);
    const existing = await Health.findOne({ user: req.user._id, date: targetDate }).lean();

    const updateData = {
      lastSyncedSource: ['health_connect', 'google_fit'].includes(source) ? source : 'health_connect',
      lastHealthSyncAt: new Date(),
    };

    if (totalSteps !== undefined) {
      const incomingSteps = Math.max(0, Math.round(Number(totalSteps) || 0));
      // Never accidentally downgrade a higher manual/existing total unless force=true
      if (force || incomingSteps >= (existing?.totalSteps || 0)) {
        updateData.totalSteps = incomingSteps;
      }
    }
    if (distanceKm !== undefined && distanceKm !== null) {
      updateData.distanceKm = Math.max(0, Number(Number(distanceKm).toFixed(2)) || 0);
    }
    if (sleepHours !== undefined && Number(sleepHours) > 0) {
      updateData.sleepHours = Math.min(24, Number(Number(sleepHours).toFixed(1)));
    }
    if (workoutDuration !== undefined && Number(workoutDuration) > 0) {
      const incomingMin = Math.round(Number(workoutDuration) || 0);
      if (force || incomingMin >= (existing?.workoutDuration || 0)) {
        updateData.workoutDuration = incomingMin;
      }
    }
    if (weight !== undefined && Number(weight) > 20) {
      updateData.weight = Number(Number(weight).toFixed(1));
    }

    const healthData = await Health.findOneAndUpdate(
      { user: req.user._id, date: targetDate },
      { $set: updateData },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    const syncedHabits = await syncHealthToHabits(req.user._id, healthData, dateKey);
    res.json({ ...healthData, syncedHabits });
  } catch (err) {
    console.error('Error syncing Health Connect data:', err.message);
    res.status(500).json({ message: 'Server Error' });
  }
});

module.exports = router;
