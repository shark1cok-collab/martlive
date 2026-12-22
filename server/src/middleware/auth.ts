import { NextFunction, Request, Response } from 'express';
import { query } from '../config/db';
import { env } from '../config/env';
import { verifySessionToken } from '../utils/jwt';
import { ApiError } from './errorHandler';
import type { AuthUser } from '../types/express';

export const SAFE_USER_COLUMNS = `
  id, name, email, phone, address, username, role,
  is_suspended, suspension_reason, must_change_password,
  currency, created_at, updated_at
`;

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new ApiError(401, 'Authentication required');
    }

    const payload = verifySessionToken(token);
    const { rows } = await query<AuthUser>(
      `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) {
      throw new ApiError(401, 'Session is no longer valid');
    }

    req.user = rows[0];
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(new ApiError(401, 'Invalid or expired session'));
  }
}
