const { z } = require('zod');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const createRoutineSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  kind: z.enum(['daily', 'general']).optional().default('daily'),
  category: z.string().trim().max(40).optional().default('Operations'),
  note: z.string().trim().max(500).optional().default(''),
  linkPath: z.string().trim().max(120).optional().default(''),
  priority: z.enum(['High', 'Medium', 'Low']).optional().default('Medium'),
  dueDate: z.union([z.string(), z.null()]).optional(),
  date: z.string().optional(),
});

const updateRoutineSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(160).optional(),
  kind: z.enum(['daily', 'general']).optional(),
  category: z.string().trim().max(40).optional(),
  note: z.string().trim().max(500).optional(),
  linkPath: z.string().trim().max(120).optional(),
  priority: z.enum(['High', 'Medium', 'Low']).optional(),
  dueDate: z.union([z.string(), z.null()]).optional(),
  order: z.preprocess((v) => (v === undefined ? undefined : Number(v)), z.number()).optional(),
  date: z.string().optional(),
});

const dailyNoteSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'Valid date (YYYY-MM-DD) is required'),
  note: z.string().max(500).optional().default(''),
});

module.exports = {
  createRoutineSchema,
  updateRoutineSchema,
  dailyNoteSchema,
};
