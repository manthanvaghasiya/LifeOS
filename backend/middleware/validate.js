/**
 * Strict boundary input validation middleware using Zod.
 * Always use `.strict()` on object schemas so unexpected fields are rejected (blocks mass-assignment).
 */
const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => ({
      field: i.path.join('.') || 'body',
      message: i.message,
    }));
    return res.status(400).json({
      message: details[0]?.message || 'Invalid request payload.',
      code: 'VALIDATION_ERROR',
      details,
    });
  }
  req.body = parsed.data;
  return next();
};

module.exports = { validateBody };
