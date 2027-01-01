const { z } = require('zod');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TRACKING_TYPES = ['boolean', 'target', 'limit', 'text'];
const TIME_OF_DAY_OPTIONS = ['morning', 'anytime', 'night'];

const numericOrNull = z.preprocess((v) => {
  if (v === '' || v === undefined || v === null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? v : n;
}, z.number().min(0).nullable());

const createHabitSchema = z.object({
  title: z.string().trim().min(1, 'Habit title is required').max(160),
  trackingType: z.enum(TRACKING_TYPES).optional().default('boolean'),
  dailyTarget: numericOrNull.optional(),
  unit: z.string().trim().max(30).optional().default(''),
  timeOfDay: z.enum(TIME_OF_DAY_OPTIONS).optional().default('anytime'),
  target: z.preprocess((v) => (v === '' || v === undefined ? 21 : Number(v)), z.number().min(1).max(31)).optional().default(21),
});

const updateHabitSchema = z.object({
  title: z.string().trim().min(1, 'Habit title cannot be empty').max(160).optional(),
  trackingType: z.enum(TRACKING_TYPES).optional(),
  dailyTarget: numericOrNull.optional(),
  unit: z.string().trim().max(30).optional(),
  timeOfDay: z.enum(TIME_OF_DAY_OPTIONS).optional(),
  target: z.preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), z.number().min(1).max(31)).optional(),
});

const toggleHabitSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Valid date (YYYY-MM-DD) is required'),
});

const logHabitSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Valid date (YYYY-MM-DD) is required'),
  value: numericOrNull.optional(),
  text: z.string().max(500).optional(),
  completed: z.boolean().optional(),
  clear: z.boolean().optional(),
});

module.exports = {
  createHabitSchema,
  updateHabitSchema,
  toggleHabitSchema,
  logHabitSchema,
};
