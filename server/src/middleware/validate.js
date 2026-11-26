import { AppError } from '../utils/appError.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
      throw new AppError(400, issues[0] || 'Validation failed.', 'VALIDATION_ERROR', issues);
    }
    req.validatedBody = parsed.data;
    next();
  };
}
