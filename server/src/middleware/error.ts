import type { NextFunction, Request, RequestHandler, Response, ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../logger.js';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'PAYMENT_REQUIRED'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
      details: { path: req.path },
    },
  });
};

export const errorHandler: ErrorRequestHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;

  let status = 500;
  let code: ErrorCode = 'SERVER_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details: Record<string, unknown> = {};

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Please check the information you entered.';
    details = {
      issues: err.issues.map((issue) => ({
        path: issue.path.map(String).join('.'),
        message: issue.message,
      })),
    };
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
      message = 'The requested record was not found.';
    } else if (err.code === 'P2002' || err.code === 'P2003') {
      status = 400;
      code = 'VALIDATION_ERROR';
      message = 'A record with these details already exists.';
      details = { target: err.meta?.target };
    } else {
      logger.error({ err, path: req.path }, 'Unhandled Prisma error');
    }
  } else if (err instanceof SyntaxError && 'body' in err) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'The request body is not valid JSON.';
  } else {
    logger.error({ err, path: req.path }, 'Unhandled request error');
    if (err instanceof Error && /network|fetch|ECONN|ETIMEDOUT/i.test(err.message)) {
      code = 'NETWORK_ERROR';
      message = 'A network service is temporarily unavailable.';
    }
  }

  res.status(status).json({ error: { code, message, details } });
};
