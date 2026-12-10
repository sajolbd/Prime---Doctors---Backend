import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Express 4 cannot catch rejections from async handlers — an thrown error
 * inside `async (req, res)` leaves the request hanging forever (worst on
 * serverless, where the caller just times out). Wrap every async handler
 * with this so rejections reach the central error handler instead.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => unknown,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
