import { NextFunction, Request, Response } from 'express';
import { ApiError } from './errorHandler';
import type { UserRole } from '../types/express';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, 'Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ApiError(403, 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}

export function requireNotSuspended(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new ApiError(401, 'Authentication required'));
    return;
  }
  if (req.user.is_suspended) {
    next(
      new ApiError(
        403,
        req.user.suspension_reason
          ? `Account suspended: ${req.user.suspension_reason}`
          : 'Your account is currently suspended. Please contact support.'
      )
    );
    return;
  }
  next();
}

export function requirePasswordUpdated(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new ApiError(401, 'Authentication required'));
    return;
  }
  if (req.user.must_change_password) {
    next(
      new ApiError(
        403,
        'You must change your password before accessing this resource.',
        { code: 'MUST_CHANGE_PASSWORD' }
      )
    );
    return;
  }
  next();
}
