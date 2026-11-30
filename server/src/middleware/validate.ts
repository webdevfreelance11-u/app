import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from './error.js';

function issuesOf(error: { issues: Array<{ path: Array<unknown>; message: string }> }) {
  return error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message }));
}

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Please check the information you entered.', { issues: issuesOf(result.error) }));
    }
    req.validatedBody = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', { issues: issuesOf(result.error) }));
    }
    req.validatedQuery = result.data;
    next();
  };
}

export function validateParams(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid route parameters.', { issues: issuesOf(result.error) }));
    }
    req.validatedParams = result.data;
    next();
  };
}
