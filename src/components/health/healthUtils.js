export const WORKOUT_TYPES = ['Gym', 'Walk', 'Run', 'Yoga', 'Sports', 'Cycle', 'Stretch', 'Other'];
export const WORKOUT_INTENSITIES = ['Light', 'Moderate', 'High'];

export const MOOD_OPTIONS = [
  { value: 1, label: 'Low', emoji: '😔' },
  { value: 2, label: 'Tired', emoji: '😐' },
  { value: 3, label: 'Okay', emoji: '🙂' },
  { value: 4, label: 'Good', emoji: '😊' },
  { value: 5, label: 'Peak', emoji: '🔥' },
];

export const getIstTodayKey = () => {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

// Average stride ~0.762 m => 1,000 steps ≈ 0.76 km
export const stepsToKm = (steps = 0) => {
  const n = Math.max(0, Number(steps) || 0);
  return (n * 0.000762).toFixed(2);
};

export const formatLiters = (ml = 0) => {
  const val = Math.max(0, Number(ml) || 0) / 1000;
  return `${val.toFixed(val % 1 === 0 ? 1 : 2)} L`;
};

// Compute sleep duration hours from "23:15" -> "06:45"
export const calcSleepHours = (bedTime, wakeTime) => {
  if (!bedTime || !wakeTime) return null;
  const b = String(bedTime).match(/^(\d{1,2}):(\d{2})$/);
  const w = String(wakeTime).match(/^(\d{1,2}):(\d{2})$/);
  if (!b || !w) return null;
  const bedMin = Number(b[1]) * 60 + Number(b[2]);
  let wakeMin = Number(w[1]) * 60 + Number(w[2]);
  if (wakeMin <= bedMin) wakeMin += 24 * 60;
  const hrs = (wakeMin - bedMin) / 60;
  if (hrs <= 0 || hrs > 20) return null;
  return Number(hrs.toFixed(1));
};

// Honest weighted daily health completion score (0–100) from real logged targets
export const computeDailyHealthScore = (data = {}) => {
  const waterGoal = Math.max(500, Number(data.waterGoalMl) || 3000);
  const sleepGoal = Math.max(4, Number(data.sleepGoalHours) || 7.5);
  const stepGoal = Math.max(500, Number(data.dailyStepGoal) || 10000);
  const workoutGoal = Math.max(5, Number(data.workoutGoalMin) || 45);

  const waterRatio = Math.min(1, (Number(data.waterMl) || 0) / waterGoal);
  const sleepRatio = Math.min(1, (Number(data.sleepHours) || 0) / sleepGoal);
  const qualityBoost = data.sleepQuality > 0 ? (0.75 + (Number(data.sleepQuality) / 5) * 0.25) : 1;
  const effectiveSleep = Math.min(1, sleepRatio * qualityBoost);
  const stepRatio = Math.min(1, (Number(data.totalSteps) || 0) / stepGoal);
  const workoutRatio = Math.min(1, (Number(data.workoutDuration) || 0) / workoutGoal);

  const score = Math.round(
    effectiveSleep * 30 +
    waterRatio * 25 +
    stepRatio * 25 +
    workoutRatio * 20
  );

  return {
    score,
    parts: {
      sleep: Math.round(effectiveSleep * 100),
      water: Math.round(waterRatio * 100),
      steps: Math.round(stepRatio * 100),
      workout: Math.round(workoutRatio * 100),
    },
    tone: score >= 80 ? 'positive' : score >= 50 ? 'accent' : 'warning',
    label: score >= 80 ? 'Peak Day' : score >= 50 ? 'Steady Pace' : score > 0 ? 'Getting Started' : 'Not Logged Yet',
  };
};

// Real Personal Bests & Consistency Stats from history array
export const computeHealthPersonalBests = (history = []) => {
  let bestSteps = 0;
  let longestWorkout = 0;
  let hydratedDays = 0;
  let sleepSum = 0;
  let sleepDays = 0;
  let stepsSum = 0;
  let stepsDays = 0;

  history.forEach((d) => {
    const s = Number(d.totalSteps) || 0;
    const w = Number(d.workoutDuration) || 0;
    const sl = Number(d.sleepHours) || 0;
    const wt = Number(d.waterMl) || 0;
    const wtGoal = Number(d.waterGoalMl) || 3000;

    if (s > bestSteps) bestSteps = s;
    if (s > 0) { stepsSum += s; stepsDays += 1; }
    if (w > longestWorkout) longestWorkout = w;
    if (sl > 0) { sleepSum += sl; sleepDays += 1; }
    if (wt >= wtGoal) hydratedDays += 1;
  });

  return {
    bestSteps,
    avgSteps: stepsDays > 0 ? Math.round(stepsSum / stepsDays) : 0,
    longestWorkout,
    avgSleep: sleepDays > 0 ? Number((sleepSum / sleepDays).toFixed(1)) : 0,
    hydratedDays,
    loggedDays: history.length,
  };
};
