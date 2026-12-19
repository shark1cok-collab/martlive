import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../config/db';
import { env } from '../config/env';
import { requireAuth, SAFE_USER_COLUMNS } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { ApiError, asyncHandler } from '../middleware/errorHandler';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth';
import { clearSessionCookie, setSessionCookie, signSessionToken } from '../utils/jwt';
import { logAuditAction } from '../utils/audit';
import type { AuthUser } from '../types/express';

const router = Router();

interface DbUserWithSecret extends AuthUser {
  password_hash: string;
  failed_login_attempts: number;
  locked_until: string | null;
}

// POST /api/auth/register
router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, username, phone, address, password } = req.body;

    const existing = await query(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2) LIMIT 1`,
      [email, username]
    );
    if (existing.rows.length > 0) {
      throw new ApiError(409, 'An account with that email or username already exists.');
    }

    const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

    const { rows } = await query<AuthUser>(
      `INSERT INTO users (name, email, phone, address, username, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, $6, 'user')
       RETURNING ${SAFE_USER_COLUMNS}`,
      [name, email.toLowerCase(), phone || null, address || null, username, passwordHash]
    );

    const user = rows[0];
    const token = signSessionToken(user.id, user.role);
    setSessionCookie(res, token);

    res.status(201).json({ user });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;

    const { rows } = await query<DbUserWithSecret>(
      `SELECT ${SAFE_USER_COLUMNS}, password_hash, failed_login_attempts, locked_until
       FROM users
       WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    if (rows.length === 0) {
      // Constant-time-ish dummy comparison to reduce user enumeration timing leak
      await bcrypt.compare(password, '$2a$12$invalidhashinvalidhashinvalidhashinvalidhashinvalidha');
      throw new ApiError(401, 'Invalid credentials.');
    }

    const userRow = rows[0];

    // Check account lockout
    if (userRow.locked_until && new Date(userRow.locked_until).getTime() > Date.now()) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((new Date(userRow.locked_until).getTime() - Date.now()) / 60_000)
      );
      throw new ApiError(
        423,
        `Account temporarily locked due to repeated failed logins. Try again in ${minutesLeft} minute(s).`
      );
    }

    const isBcrypt = /^\$2[aby]\$\d{2}\$/.test(userRow.password_hash);
    const matches = isBcrypt ? await bcrypt.compare(password, userRow.password_hash) : false;

    if (!matches) {
      const attempts = userRow.failed_login_attempts + 1;
      if (attempts >= env.MAX_FAILED_LOGINS) {
        await query(
          `UPDATE users
           SET failed_login_attempts = $1,
               locked_until = NOW() + ($2 || ' minutes')::INTERVAL
           WHERE id = $3`,
          [attempts, String(env.LOCKOUT_MINUTES), userRow.id]
        );
        throw new ApiError(
          423,
          `Account locked for ${env.LOCKOUT_MINUTES} minutes due to too many failed login attempts.`
        );
      }

      await query(`UPDATE users SET failed_login_attempts = $1 WHERE id = $2`, [
        attempts,
        userRow.id,
      ]);

      if (!isBcrypt) {
        throw new ApiError(
          401,
          'Password format requires reset. Please contact support to reset your password.'
        );
      }
      throw new ApiError(401, 'Invalid credentials.');
    }

    // Reset failed login counter on successful authentication
    await query(
      `UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1`,
      [userRow.id]
    );

    const { password_hash: _ph, failed_login_attempts: _fa, locked_until: _lu, ...safeUser } =
      userRow;

    const token = signSessionToken(safeUser.id, safeUser.role);
    setSessionCookie(res, token);

    res.json({ user: safeUser });
  })
);

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// POST /api/auth/change-password
router.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user!.id;

    if (currentPassword === newPassword) {
      throw new ApiError(400, 'New password must be different from your current password.');
    }

    const { rows } = await query<{ password_hash: string }>(
      `SELECT password_hash FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      throw new ApiError(404, 'User not found');
    }

    const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!matches) {
      throw new ApiError(400, 'Current password is incorrect.');
    }

    const newHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
    const updated = await query<AuthUser>(
      `UPDATE users
       SET password_hash = $1,
           must_change_password = FALSE,
           failed_login_attempts = 0,
           locked_until = NULL
       WHERE id = $2
       RETURNING ${SAFE_USER_COLUMNS}`,
      [newHash, userId]
    );

    if (req.user!.role === 'admin' || req.user!.role === 'super_admin') {
      await logAuditAction({
        actorId: userId,
        action: 'PASSWORD_CHANGED',
        tableName: 'users',
        recordId: userId,
      });
    }

    res.json({ message: 'Password updated successfully.', user: updated.rows[0] });
  })
);

export default router;
