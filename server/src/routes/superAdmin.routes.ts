import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import { query, withTransaction } from '../config/db';
import { env } from '../config/env';
import {
  ADMIN_TABLE_REGISTRY,
  getTableConfig,
  MANAGED_TABLE_NAMES,
} from '../config/adminTableRegistry';
import { requireAuth, SAFE_USER_COLUMNS } from '../middleware/auth';
import { requirePasswordUpdated, requireRole } from '../middleware/authorize';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { ApiError, asyncHandler } from '../middleware/errorHandler';
import { createAdminSchema, suspendUserSchema, updateAdminSchema } from '../validators/user';
import {
  adminCreateInvestmentSchema,
  adminUpdateInvestmentSchema,
  createPackageSchema,
  updateInvestmentStatusSchema,
  updatePackageSchema,
  updateWithdrawalSchema,
} from '../validators/financial';
import { paginationQuerySchema, uuidParamSchema } from '../validators/common';
import { logAuditAction } from '../utils/audit';
import { calculateExpectedReturn } from '../utils/money';
import {
  isBcryptHash,
  parseBooleanFlag,
  parseUsersCsv,
  parseUsersSql,
  RawImportRow,
} from '../utils/csvSqlParser';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    if (lower.endsWith('.csv') || lower.endsWith('.sql')) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Only .csv and .sql files are allowed for bulk import.'));
    }
  },
});

// All routes in this file strictly require super_admin role
router.use(requireAuth, requirePasswordUpdated, requireRole('super_admin'));

// ============================================================
// 1. PACKAGES MANAGEMENT
// ============================================================
router.get(
  '/packages',
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT id, name, description, min_amount, max_amount, roi_percent, duration_days,
              is_active, created_at, updated_at
       FROM packages ORDER BY min_amount ASC`
    );
    res.json({ items: rows });
  })
);

router.post(
  '/packages',
  validateBody(createPackageSchema),
  asyncHandler(async (req, res) => {
    const { name, description, min_amount, max_amount, roi_percent, duration_days, is_active } =
      req.body;
    const { rows } = await query(
      `INSERT INTO packages (name, description, min_amount, max_amount, roi_percent, duration_days, is_active)
       VALUES ($1, $2, $3::NUMERIC(14,2), $4::NUMERIC(14,2), $5::NUMERIC(6,2), $6, $7)
       RETURNING *`,
      [name, description || null, min_amount, max_amount, roi_percent, duration_days, is_active]
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'PACKAGE_CREATED',
      tableName: 'packages',
      recordId: rows[0].id,
      details: { name, min_amount, max_amount, roi_percent, duration_days },
    });

    res.status(201).json({ item: rows[0] });
  })
);

router.patch(
  '/packages/:id',
  validateParams(uuidParamSchema),
  validateBody(updatePackageSchema),
  asyncHandler(async (req, res) => {
    const pkgId = req.params.id;
    const existing = await query(`SELECT * FROM packages WHERE id = $1 LIMIT 1`, [pkgId]);
    if (existing.rows.length === 0) {
      throw new ApiError(404, 'Package not found.');
    }

    const curr = existing.rows[0];
    const minAmount = req.body.min_amount ?? curr.min_amount;
    const maxAmount = req.body.max_amount ?? curr.max_amount;
    if (Number(maxAmount) < Number(minAmount)) {
      throw new ApiError(400, 'Maximum amount must be greater than or equal to minimum amount.');
    }

    const { rows } = await query(
      `UPDATE packages
       SET name = $1,
           description = $2,
           min_amount = $3::NUMERIC(14,2),
           max_amount = $4::NUMERIC(14,2),
           roi_percent = $5::NUMERIC(6,2),
           duration_days = $6,
           is_active = $7
       WHERE id = $8
       RETURNING *`,
      [
        req.body.name ?? curr.name,
        req.body.description !== undefined ? req.body.description : curr.description,
        minAmount,
        maxAmount,
        req.body.roi_percent ?? curr.roi_percent,
        req.body.duration_days ?? curr.duration_days,
        req.body.is_active ?? curr.is_active,
        pkgId,
      ]
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'PACKAGE_UPDATED',
      tableName: 'packages',
      recordId: pkgId,
      details: req.body,
    });

    res.json({ item: rows[0] });
  })
);

router.delete(
  '/packages/:id',
  validateParams(uuidParamSchema),
  asyncHandler(async (req, res) => {
    const { rows } = await query(`DELETE FROM packages WHERE id = $1 RETURNING id, name`, [
      req.params.id,
    ]);
    if (rows.length === 0) {
      throw new ApiError(404, 'Package not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'PACKAGE_DELETED',
      tableName: 'packages',
      recordId: rows[0].id,
      details: { name: rows[0].name },
    });

    res.json({ message: 'Package deleted.' });
  })
);

// ============================================================
// 2. ADMIN ACCOUNT MANAGEMENT
// ============================================================
router.get(
  '/admins',
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT ${SAFE_USER_COLUMNS}
       FROM users
       WHERE role IN ('admin', 'super_admin')
       ORDER BY role DESC, created_at DESC`
    );
    res.json({ items: rows });
  })
);

router.post(
  '/admins',
  validateBody(createAdminSchema),
  asyncHandler(async (req, res) => {
    const { name, email, username, phone, address, password, must_change_password } = req.body;
    const hash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

    const { rows } = await query(
      `INSERT INTO users (name, email, username, phone, address, password_hash, role, must_change_password)
       VALUES ($1, $2, $3, $4, $5, $6, 'admin', $7)
       RETURNING ${SAFE_USER_COLUMNS}`,
      [name, email.toLowerCase(), username, phone || null, address || null, hash, must_change_password]
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'ADMIN_CREATED',
      tableName: 'users',
      recordId: rows[0].id,
      details: { email: rows[0].email, username: rows[0].username },
    });

    res.status(201).json({ item: rows[0] });
  })
);

router.patch(
  '/admins/:id',
  validateParams(uuidParamSchema),
  validateBody(updateAdminSchema),
  asyncHandler(async (req, res) => {
    const adminId = req.params.id;
    const existing = await query(`SELECT * FROM users WHERE id = $1 AND role = 'admin' LIMIT 1`, [
      adminId,
    ]);
    if (existing.rows.length === 0) {
      throw new ApiError(404, 'Admin account not found.');
    }

    const curr = existing.rows[0];
    const newHash = req.body.password
      ? await bcrypt.hash(req.body.password, env.BCRYPT_ROUNDS)
      : curr.password_hash;

    const { rows } = await query(
      `UPDATE users
       SET name = $1,
           email = $2,
           username = $3,
           phone = $4,
           address = $5,
           password_hash = $6,
           must_change_password = $7
       WHERE id = $8
       RETURNING ${SAFE_USER_COLUMNS}`,
      [
        req.body.name ?? curr.name,
        req.body.email ? req.body.email.toLowerCase() : curr.email,
        req.body.username ?? curr.username,
        req.body.phone !== undefined ? req.body.phone : curr.phone,
        req.body.address !== undefined ? req.body.address : curr.address,
        newHash,
        req.body.must_change_password ?? curr.must_change_password,
        adminId,
      ]
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'ADMIN_UPDATED',
      tableName: 'users',
      recordId: adminId,
      details: req.body,
    });

    res.json({ item: rows[0] });
  })
);

router.delete(
  '/admins/:id',
  validateParams(uuidParamSchema),
  asyncHandler(async (req, res) => {
    const adminId = req.params.id;
    if (adminId === req.user!.id) {
      throw new ApiError(400, 'You cannot delete your own account.');
    }

    const { rows } = await query(
      `DELETE FROM users WHERE id = $1 AND role = 'admin' RETURNING id, email`,
      [adminId]
    );
    if (rows.length === 0) {
      throw new ApiError(404, 'Admin account not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'ADMIN_DELETED',
      tableName: 'users',
      recordId: adminId,
      details: { email: rows[0].email },
    });

    res.json({ message: 'Admin account removed.' });
  })
);

// ============================================================
// 3. USER DETAIL OVERVIEW & SUSPENSION / UNSUSPENSION
// ============================================================
router.get(
  '/users/:id/overview',
  validateParams(uuidParamSchema),
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;

    const userRes = await query(
      `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`,
      [targetId]
    );
    if (userRes.rows.length === 0) {
      throw new ApiError(404, 'User not found.');
    }

    const [investmentsRes, withdrawalsRes, ticketsRes] = await Promise.all([
      query(
        `SELECT i.id, i.user_id, i.package_id, i.package_name, i.initial_deposit,
                i.roi_percent, i.expected_return, i.start_date, i.end_date,
                i.status, i.days_left, i.is_matured, i.created_at,
                EXISTS (
                  SELECT 1 FROM withdrawal_requests w
                  WHERE w.investment_id = i.id
                    AND w.status IN ('pending', 'approved', 'paid')
                ) AS has_active_withdrawal
         FROM investments_with_days_left i
         WHERE i.user_id = $1
         ORDER BY i.created_at DESC`,
        [targetId]
      ),
      query(
        `SELECT id, investment_id, amount, bank_name, account_name, account_number,
                status, admin_note, created_at, processed_at
         FROM withdrawal_requests
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [targetId]
      ),
      query(
        `SELECT COUNT(*)::INTEGER AS open_count
         FROM support_tickets
         WHERE user_id = $1 AND status IN ('open', 'in_progress')`,
        [targetId]
      ),
    ]);

    let totalDepositedCents = 0n;
    let totalExpectedCents = 0n;
    let activeCount = 0;
    let maturedCount = 0;

    for (const inv of investmentsRes.rows) {
      if (inv.status !== 'cancelled') {
        const dep = parseFloat(inv.initial_deposit || '0');
        const exp = parseFloat(inv.expected_return || '0');
        totalDepositedCents += BigInt(Math.round(dep * 100));
        totalExpectedCents += BigInt(Math.round(exp * 100));
      }
      if (inv.status === 'active') activeCount++;
      if (inv.is_matured && !inv.has_active_withdrawal) maturedCount++;
    }

    const totalWithdrawnCents = withdrawalsRes.rows
      .filter((w) => w.status === 'paid')
      .reduce((sum, w) => sum + BigInt(Math.round(parseFloat(w.amount || '0') * 100)), 0n);

    const fmt = (cents: bigint) => `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;

    res.json({
      user: userRes.rows[0],
      summary: {
        total_deposited: fmt(totalDepositedCents),
        total_expected_return: fmt(totalExpectedCents),
        total_paid_withdrawals: fmt(totalWithdrawnCents),
        active_investments: activeCount,
        matured_ready_count: maturedCount,
        open_tickets: ticketsRes.rows[0]?.open_count ?? 0,
      },
      investments: investmentsRes.rows,
      withdrawals: withdrawalsRes.rows,
    });
  })
);

router.patch(
  '/users/:id/suspend',
  validateParams(uuidParamSchema),
  validateBody(suspendUserSchema),
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    const { is_suspended, suspension_reason } = req.body;

    if (targetId === req.user!.id) {
      throw new ApiError(400, 'You cannot suspend your own account.');
    }

    const { rows } = await query(
      `UPDATE users
       SET is_suspended = $1,
           suspension_reason = $2
       WHERE id = $3
       RETURNING ${SAFE_USER_COLUMNS}`,
      [is_suspended, is_suspended ? suspension_reason : null, targetId]
    );

    if (rows.length === 0) {
      throw new ApiError(404, 'User not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: is_suspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
      tableName: 'users',
      recordId: targetId,
      details: { suspension_reason: is_suspended ? suspension_reason : null },
    });

    res.json({ user: rows[0] });
  })
);

// ============================================================
// 4. WITHDRAWAL APPROVAL / REJECTION / PAID + INVESTMENT STATUS
// ============================================================
router.patch(
  '/withdrawals/:id',
  validateParams(uuidParamSchema),
  validateBody(updateWithdrawalSchema),
  asyncHandler(async (req, res) => {
    const withdrawalId = req.params.id;
    const { status, admin_note } = req.body;

    const updated = await withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT * FROM withdrawal_requests WHERE id = $1 FOR UPDATE`,
        [withdrawalId]
      );
      if (existing.rows.length === 0) {
        throw new ApiError(404, 'Withdrawal request not found.');
      }

      const wd = existing.rows[0];
      const { rows } = await client.query(
        `UPDATE withdrawal_requests
         SET status = $1,
             admin_note = $2,
             processed_by = $3,
             processed_at = CASE WHEN $1 IN ('approved', 'rejected', 'paid') THEN NOW() ELSE processed_at END
         WHERE id = $4
         RETURNING *`,
        [status, admin_note !== undefined ? admin_note : wd.admin_note, req.user!.id, withdrawalId]
      );

      // Automatically mark linked investment completed when withdrawal is paid
      if (status === 'paid' && wd.investment_id) {
        await client.query(`UPDATE investments SET status = 'completed' WHERE id = $1`, [
          wd.investment_id,
        ]);
      }

      await logAuditAction(
        {
          actorId: req.user!.id,
          action: `WITHDRAWAL_${status.toUpperCase()}`,
          tableName: 'withdrawal_requests',
          recordId: withdrawalId,
          details: { previous_status: wd.status, status, admin_note },
        },
        client
      );

      return rows[0];
    });

    res.json({ withdrawal: updated });
  })
);

// GET /api/super-admin/users/available-for-portfolio
// Returns only users who do NOT have any investment portfolio yet, with search support.
router.get(
  '/users/available-for-portfolio',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const limit = Math.min(Number(req.query.limit) || 50, 100);

    const whereParts: string[] = [
      `NOT EXISTS (SELECT 1 FROM investments i WHERE i.user_id = u.id)`,
    ];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(`(u.name ILIKE ${p} OR u.email ILIKE ${p} OR u.username ILIKE ${p})`);
    }

    const whereSql = `WHERE ${whereParts.join(' AND ')}`;
    params.push(limit);

    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.username, u.role, u.currency, u.created_at
       FROM users u
       ${whereSql}
       ORDER BY u.name ASC, u.created_at DESC
       LIMIT $${params.length}`,
      params
    );

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total FROM users u ${whereSql}`,
      params.slice(0, -1)
    );

    res.json({ items: rows, total: countRes.rows[0].total });
  })
);

const ENRICHED_INVESTMENT_SELECT = `
  SELECT i.id, i.user_id, u.name AS user_name, u.email AS user_email, u.currency AS user_currency,
         i.package_id, i.package_name, i.initial_deposit, i.roi_percent,
         i.expected_return, i.start_date, i.end_date, i.days_left,
         i.is_matured, i.status, i.created_at
  FROM investments_with_days_left i
  JOIN users u ON u.id = i.user_id
`;

router.post(
  '/investments',
  validateBody(adminCreateInvestmentSchema),
  asyncHandler(async (req, res) => {
    const {
      user_id,
      package_id,
      package_name,
      initial_deposit,
      roi_percent,
      expected_return,
      start_date,
      end_date,
      status,
      currency,
    } = req.body;

    const userRes = await query(`SELECT id FROM users WHERE id = $1 LIMIT 1`, [user_id]);
    if (userRes.rows.length === 0) {
      throw new ApiError(404, 'Selected user not found.');
    }

    const cleanPackageId = package_id ? package_id : null;
    if (cleanPackageId) {
      const pkgRes = await query(`SELECT id FROM packages WHERE id = $1 LIMIT 1`, [cleanPackageId]);
      if (pkgRes.rows.length === 0) {
        throw new ApiError(404, 'Selected package not found.');
      }
    }

    const startMs = Date.parse(start_date);
    const endMs = Date.parse(end_date);
    if (endMs < startMs) {
      throw new ApiError(400, 'End date must be on or after the start date.');
    }

    const finalExpectedReturn =
      expected_return ?? calculateExpectedReturn(initial_deposit, roi_percent);

    const createdId = await withTransaction(async (client) => {
      if (currency) {
        await client.query(`UPDATE users SET currency = $1 WHERE id = $2`, [currency, user_id]);
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO investments (
           user_id, package_id, package_name, initial_deposit, roi_percent,
           expected_return, start_date, end_date, status
         )
         VALUES ($1, $2, $3, $4::NUMERIC(14,2), $5::NUMERIC(6,2), $6::NUMERIC(14,2), $7::TIMESTAMPTZ, $8::TIMESTAMPTZ, $9)
         RETURNING id`,
        [
          user_id,
          cleanPackageId,
          package_name,
          initial_deposit,
          roi_percent,
          finalExpectedReturn,
          new Date(startMs).toISOString(),
          new Date(endMs).toISOString(),
          status,
        ]
      );

      await logAuditAction(
        {
          actorId: req.user!.id,
          action: 'INVESTMENT_CREATED',
          tableName: 'investments',
          recordId: inserted.rows[0].id,
          details: {
            user_id,
            package_id: cleanPackageId,
            package_name,
            initial_deposit,
            roi_percent,
            expected_return: finalExpectedReturn,
            start_date: new Date(startMs).toISOString(),
            end_date: new Date(endMs).toISOString(),
            status,
            currency,
          },
        },
        client
      );

      return inserted.rows[0].id;
    });

    const enrichedRes = await query(`${ENRICHED_INVESTMENT_SELECT} WHERE i.id = $1 LIMIT 1`, [
      createdId,
    ]);

    res.status(201).json({ investment: enrichedRes.rows[0] });
  })
);

router.patch(
  '/investments/:id',
  validateParams(uuidParamSchema),
  validateBody(adminUpdateInvestmentSchema),
  asyncHandler(async (req, res) => {
    const invId = req.params.id;
    const existingRes = await query(`SELECT * FROM investments WHERE id = $1 LIMIT 1`, [invId]);
    if (existingRes.rows.length === 0) {
      throw new ApiError(404, 'Investment not found.');
    }

    const curr = existingRes.rows[0];
    const nextUserId = req.body.user_id ?? curr.user_id;
    if (req.body.user_id && req.body.user_id !== curr.user_id) {
      const userRes = await query(`SELECT id FROM users WHERE id = $1 LIMIT 1`, [nextUserId]);
      if (userRes.rows.length === 0) {
        throw new ApiError(404, 'Selected user not found.');
      }
    }

    const nextPackageId =
      req.body.package_id !== undefined
        ? req.body.package_id || null
        : curr.package_id;
    if (nextPackageId && nextPackageId !== curr.package_id) {
      const pkgRes = await query(`SELECT id FROM packages WHERE id = $1 LIMIT 1`, [nextPackageId]);
      if (pkgRes.rows.length === 0) {
        throw new ApiError(404, 'Selected package not found.');
      }
    }

    const nextPackageName = req.body.package_name ?? curr.package_name;
    const nextDeposit = req.body.initial_deposit ?? String(curr.initial_deposit);
    const nextRoi = req.body.roi_percent ?? String(curr.roi_percent);

    const depositOrRoiChanged =
      req.body.initial_deposit !== undefined || req.body.roi_percent !== undefined;
    const nextExpectedReturn =
      req.body.expected_return !== undefined
        ? req.body.expected_return
        : depositOrRoiChanged
          ? calculateExpectedReturn(nextDeposit, nextRoi)
          : String(curr.expected_return);

    const nextStartDate = req.body.start_date
      ? new Date(Date.parse(req.body.start_date)).toISOString()
      : new Date(curr.start_date).toISOString();
    const nextEndDate = req.body.end_date
      ? new Date(Date.parse(req.body.end_date)).toISOString()
      : new Date(curr.end_date).toISOString();

    if (Date.parse(nextEndDate) < Date.parse(nextStartDate)) {
      throw new ApiError(400, 'End date must be on or after the start date.');
    }

    const nextStatus = req.body.status ?? curr.status;

    await withTransaction(async (client) => {
      if (req.body.currency) {
        await client.query(`UPDATE users SET currency = $1 WHERE id = $2`, [
          req.body.currency,
          nextUserId,
        ]);
      }

      await client.query(
        `UPDATE investments
         SET user_id = $1,
             package_id = $2,
             package_name = $3,
             initial_deposit = $4::NUMERIC(14,2),
             roi_percent = $5::NUMERIC(6,2),
             expected_return = $6::NUMERIC(14,2),
             start_date = $7::TIMESTAMPTZ,
             end_date = $8::TIMESTAMPTZ,
             status = $9
         WHERE id = $10`,
        [
          nextUserId,
          nextPackageId,
          nextPackageName,
          nextDeposit,
          nextRoi,
          nextExpectedReturn,
          nextStartDate,
          nextEndDate,
          nextStatus,
          invId,
        ]
      );

      await logAuditAction(
        {
          actorId: req.user!.id,
          action: 'INVESTMENT_UPDATED',
          tableName: 'investments',
          recordId: invId,
          details: {
            previous: {
              user_id: curr.user_id,
              package_id: curr.package_id,
              package_name: curr.package_name,
              initial_deposit: curr.initial_deposit,
              roi_percent: curr.roi_percent,
              expected_return: curr.expected_return,
              start_date: curr.start_date,
              end_date: curr.end_date,
              status: curr.status,
            },
            updated: req.body,
            effective_expected_return: nextExpectedReturn,
          },
        },
        client
      );
    });

    const enrichedRes = await query(`${ENRICHED_INVESTMENT_SELECT} WHERE i.id = $1 LIMIT 1`, [
      invId,
    ]);

    res.json({ investment: enrichedRes.rows[0] });
  })
);

router.patch(
  '/investments/:id/status',
  validateParams(uuidParamSchema),
  validateBody(updateInvestmentStatusSchema),
  asyncHandler(async (req, res) => {
    const invId = req.params.id;
    const { status } = req.body;

    const { rows } = await query(
      `UPDATE investments
       SET status = $1
       WHERE id = $2
       RETURNING *`,
      [status, invId]
    );
    if (rows.length === 0) {
      throw new ApiError(404, 'Investment not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'INVESTMENT_STATUS_UPDATED',
      tableName: 'investments',
      recordId: invId,
      details: { status },
    });

    res.json({ investment: rows[0] });
  })
);

// ============================================================
// 5. AUDIT LOGS VIEWER
// ============================================================
router.get(
  '/audit-logs',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 25;
    const search = String(req.query.search || '').trim();
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(
        `(a.action ILIKE ${p} OR a.table_name ILIKE ${p} OR COALESCE(u.email,'') ILIKE ${p})`
      );
    }

    const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id ${whereSql}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT a.id, a.actor_id, u.email AS actor_email, u.name AS actor_name,
              a.action, a.table_name, a.record_id, a.details, a.created_at
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ${whereSql}
       ORDER BY a.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({ items: rows, total: countRes.rows[0].total, page, limit });
  })
);

// ============================================================
// 6. GENERIC WHITELISTED DATA MANAGER
// ============================================================
router.get('/data/tables', (_req, res) => {
  const tables = MANAGED_TABLE_NAMES.map((name) => {
    const cfg = ADMIN_TABLE_REGISTRY[name];
    return {
      name: cfg.name,
      label: cfg.label,
      allowCreate: cfg.allowCreate,
      allowUpdate: cfg.allowUpdate,
      allowDelete: cfg.allowDelete,
      columns: cfg.selectColumns,
      fields: cfg.fields,
    };
  });
  res.json({ tables });
});

router.get(
  '/data/:table',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const cfg = getTableConfig(req.params.table);
    if (!cfg) {
      throw new ApiError(404, 'Table is not allowed in the data manager.');
    }

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = String(req.query.search || '').trim();
    const offset = (page - 1) * limit;

    const params: unknown[] = [];
    let whereSql = '';

    if (search && cfg.searchColumns.length > 0) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      const ors = cfg.searchColumns.map((col) => `CAST(${col} AS TEXT) ILIKE ${p}`);
      whereSql = `WHERE (${ors.join(' OR ')})`;
    }

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total FROM ${cfg.name} ${whereSql}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const colsSql = cfg.selectColumns.join(', ');
    const { rows } = await query(
      `SELECT ${colsSql}
       FROM ${cfg.name}
       ${whereSql}
       ORDER BY ${cfg.orderBy}
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      table: cfg.name,
      items: rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  })
);

router.post(
  '/data/:table',
  asyncHandler(async (req, res) => {
    const cfg = getTableConfig(req.params.table);
    if (!cfg || !cfg.allowCreate || !cfg.createSchema) {
      throw new ApiError(403, 'Creating records in this table is not permitted.');
    }

    const parsed = cfg.createSchema.parse(req.body) as Record<string, unknown>;
    const insertData: Record<string, unknown> = { ...parsed };

    // Hash password cleanly for users table
    if (cfg.name === 'users' && typeof insertData.password === 'string') {
      insertData.password_hash = await bcrypt.hash(insertData.password, env.BCRYPT_ROUNDS);
      delete insertData.password;
      if (insertData.is_suspended && !String(insertData.suspension_reason || '').trim()) {
        throw new ApiError(400, 'suspension_reason is required when is_suspended is true.');
      }
      if (!insertData.is_suspended) {
        insertData.suspension_reason = null;
      }
    }

    // Clean empty-string optional UUID fields
    for (const [k, v] of Object.entries(insertData)) {
      if (v === '') insertData[k] = null;
    }

    const keys = Object.keys(insertData);
    const placeholders = keys.map((_, i) => `$${i + 1}`);
    const values = keys.map((k) => insertData[k]);
    const returningCols = cfg.selectColumns.join(', ');

    const { rows } = await query(
      `INSERT INTO ${cfg.name} (${keys.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING ${returningCols}`,
      values
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'DATA_MANAGER_CREATE',
      tableName: cfg.name,
      recordId: String(rows[0].id),
      details: parsed,
    });

    res.status(201).json({ item: rows[0] });
  })
);

router.patch(
  '/data/:table/:id',
  validateParams(uuidParamSchema),
  asyncHandler(async (req, res) => {
    const cfg = getTableConfig(req.params.table);
    if (!cfg || !cfg.allowUpdate || !cfg.updateSchema) {
      throw new ApiError(403, 'Updating records in this table is not permitted.');
    }

    const parsed = cfg.updateSchema.parse(req.body) as Record<string, unknown>;
    const updateData: Record<string, unknown> = { ...parsed };

    if (cfg.name === 'users') {
      if (typeof updateData.password === 'string' && updateData.password.length > 0) {
        updateData.password_hash = await bcrypt.hash(updateData.password, env.BCRYPT_ROUNDS);
      }
      delete updateData.password;
      if (updateData.is_suspended === false) {
        updateData.suspension_reason = null;
      }
    }

    for (const [k, v] of Object.entries(updateData)) {
      if (v === '') updateData[k] = null;
    }

    const keys = Object.keys(updateData);
    if (keys.length === 0) {
      throw new ApiError(400, 'No valid fields provided to update.');
    }

    const setClauses = keys.map((k, i) => `${k} = $${i + 1}`);
    const values = keys.map((k) => updateData[k]);
    values.push(req.params.id);

    const returningCols = cfg.selectColumns.join(', ');
    const { rows } = await query(
      `UPDATE ${cfg.name}
       SET ${setClauses.join(', ')}
       WHERE id = $${values.length}
       RETURNING ${returningCols}`,
      values
    );

    if (rows.length === 0) {
      throw new ApiError(404, 'Record not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'DATA_MANAGER_UPDATE',
      tableName: cfg.name,
      recordId: req.params.id,
      details: parsed,
    });

    res.json({ item: rows[0] });
  })
);

router.delete(
  '/data/:table/:id',
  validateParams(uuidParamSchema),
  asyncHandler(async (req, res) => {
    const cfg = getTableConfig(req.params.table);
    if (!cfg || !cfg.allowDelete) {
      throw new ApiError(403, 'Deleting records from this table is not permitted.');
    }

    if (cfg.name === 'users' && req.params.id === req.user!.id) {
      throw new ApiError(400, 'You cannot delete your own account.');
    }

    const { rows } = await query(`DELETE FROM ${cfg.name} WHERE id = $1 RETURNING id`, [
      req.params.id,
    ]);
    if (rows.length === 0) {
      throw new ApiError(404, 'Record not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'DATA_MANAGER_DELETE',
      tableName: cfg.name,
      recordId: req.params.id,
    });

    res.json({ message: 'Record deleted.' });
  })
);

// ============================================================
// 7. BULK USER IMPORT (.csv or .sql) — PREVIEW + TRANSACTIONAL COMMIT
// ============================================================
const importRowSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Invalid email address').max(255),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username contains invalid characters'),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  role: z.enum(['user', 'admin', 'super_admin']).default('user'),
  password: z.string().optional(),
  password_hash: z.string().optional(),
  is_suspended: z.boolean().default(false),
  suspension_reason: z.string().trim().max(500).optional().nullable(),
  must_change_password: z.boolean().default(false),
});

interface EvaluatedImportRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  warnings: string[];
  data: {
    name: string;
    email: string;
    username: string;
    phone: string | null;
    address: string | null;
    role: 'user' | 'admin' | 'super_admin';
    password?: string;
    password_hash?: string;
    is_suspended: boolean;
    suspension_reason: string | null;
    must_change_password: boolean;
    passwordMode: 'plaintext_will_hash' | 'bcrypt_kept' | 'non_bcrypt_needs_reset' | 'missing_will_lock';
  };
}

async function evaluateImportRows(rawRows: RawImportRow[]): Promise<EvaluatedImportRow[]> {
  // Fetch existing emails & usernames for duplicate detection
  const existingRes = await query<{ email: string; username: string }>(
    `SELECT LOWER(email) AS email, LOWER(username) AS username FROM users`
  );
  const existingEmails = new Set(existingRes.rows.map((r) => r.email));
  const existingUsernames = new Set(existingRes.rows.map((r) => r.username));
  const seenEmailsInFile = new Set<string>();
  const seenUsernamesInFile = new Set<string>();

  return rawRows.map((raw) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const normalizedEmail = (raw.email ?? '').trim().toLowerCase();
    const derivedUsername =
      (raw.username ?? '').trim() ||
      normalizedEmail.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '') ||
      '';

    const parsed = importRowSchema.safeParse({
      name: raw.name ?? '',
      email: normalizedEmail,
      username: derivedUsername,
      phone: raw.phone || null,
      address: raw.address || null,
      role: (raw.role || 'user').toLowerCase(),
      password: raw.password,
      password_hash: raw.password_hash,
      is_suspended: parseBooleanFlag(raw.is_suspended, false),
      suspension_reason: raw.suspension_reason || null,
      must_change_password: parseBooleanFlag(raw.must_change_password, false),
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(`${issue.path.join('.')}: ${issue.message}`);
      }
    }

    if (normalizedEmail) {
      if (existingEmails.has(normalizedEmail)) {
        errors.push(`Duplicate email: "${normalizedEmail}" already exists in database`);
      } else if (seenEmailsInFile.has(normalizedEmail)) {
        errors.push(`Duplicate email within file: "${normalizedEmail}"`);
      }
      seenEmailsInFile.add(normalizedEmail);
    }

    const unameLower = derivedUsername.toLowerCase();
    if (unameLower) {
      if (existingUsernames.has(unameLower)) {
        errors.push(`Duplicate username: "${derivedUsername}" already exists in database`);
      } else if (seenUsernamesInFile.has(unameLower)) {
        errors.push(`Duplicate username within file: "${derivedUsername}"`);
      }
      seenUsernamesInFile.add(unameLower);
    }

    let passwordMode: EvaluatedImportRow['data']['passwordMode'] = 'missing_will_lock';
    let mustChange = parsed.success ? parsed.data.must_change_password : false;

    if (raw.password_hash && isBcryptHash(raw.password_hash)) {
      passwordMode = 'bcrypt_kept';
    } else if (raw.password_hash && !isBcryptHash(raw.password_hash)) {
      passwordMode = 'non_bcrypt_needs_reset';
      mustChange = true;
      warnings.push('Non-bcrypt hash detected; account will be flagged must_change_password=true');
    } else if (raw.password && raw.password.length >= 6) {
      passwordMode = 'plaintext_will_hash';
      if (raw.password.length < 8) {
        warnings.push('Short password will be bcrypt-hashed; flagged for password change');
        mustChange = true;
      }
    } else {
      passwordMode = 'missing_will_lock';
      mustChange = true;
      warnings.push('No valid password supplied; random locked password generated & reset required');
    }

    return {
      rowNumber: raw.rowNumber,
      valid: errors.length === 0,
      errors,
      warnings,
      data: {
        name: parsed.success ? parsed.data.name : String(raw.name ?? ''),
        email: normalizedEmail,
        username: derivedUsername,
        phone: raw.phone || null,
        address: raw.address || null,
        role: parsed.success ? parsed.data.role : 'user',
        password: raw.password,
        password_hash: raw.password_hash,
        is_suspended: parsed.success ? parsed.data.is_suspended : false,
        suspension_reason:
          parsed.success && parsed.data.is_suspended
            ? parsed.data.suspension_reason || 'Imported as suspended'
            : null,
        must_change_password: mustChange,
        passwordMode,
      },
    };
  });
}

// POST /api/super-admin/import-users/preview
router.post(
  '/import-users/preview',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Please upload a .csv or .sql file.');
    }

    const content = req.file.buffer.toString('utf-8');
    const isSql = req.file.originalname.toLowerCase().endsWith('.sql');

    let rawRows: RawImportRow[];
    try {
      rawRows = isSql ? parseUsersSql(content) : parseUsersCsv(content);
    } catch (err) {
      throw new ApiError(400, (err as Error).message || 'Failed to parse uploaded file.');
    }

    if (rawRows.length === 0) {
      throw new ApiError(400, 'The uploaded file contains no user rows.');
    }
    if (rawRows.length > 2000) {
      throw new ApiError(400, 'Maximum 2,000 rows per bulk import file.');
    }

    const evaluated = await evaluateImportRows(rawRows);
    const validCount = evaluated.filter((r) => r.valid).length;
    const errorCount = evaluated.length - validCount;

    res.json({
      filename: req.file.originalname,
      totalRows: evaluated.length,
      validCount,
      errorCount,
      rows: evaluated.map((r) => ({
        rowNumber: r.rowNumber,
        valid: r.valid,
        errors: r.errors,
        warnings: r.warnings,
        // Never echo plaintext passwords in preview table beyond masked mode flag
        data: {
          name: r.data.name,
          email: r.data.email,
          username: r.data.username,
          phone: r.data.phone,
          address: r.data.address,
          role: r.data.role,
          is_suspended: r.data.is_suspended,
          suspension_reason: r.data.suspension_reason,
          must_change_password: r.data.must_change_password,
          passwordMode: r.data.passwordMode,
        },
      })),
    });
  })
);

// POST /api/super-admin/import-users/commit (re-validates and imports inside ONE transaction)
router.post(
  '/import-users/commit',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Please re-attach the .csv or .sql file to confirm import.');
    }

    const content = req.file.buffer.toString('utf-8');
    const isSql = req.file.originalname.toLowerCase().endsWith('.sql');
    const rawRows = isSql ? parseUsersSql(content) : parseUsersCsv(content);
    const evaluated = await evaluateImportRows(rawRows);
    const validRows = evaluated.filter((r) => r.valid);

    if (validRows.length === 0) {
      throw new ApiError(400, 'No valid rows available to import.');
    }

    const imported = await withTransaction(async (client) => {
      const createdIds: string[] = [];

      for (const row of validRows) {
        let finalHash: string;
        if (row.data.passwordMode === 'bcrypt_kept' && row.data.password_hash) {
          finalHash = row.data.password_hash;
        } else if (row.data.passwordMode === 'plaintext_will_hash' && row.data.password) {
          finalHash = await bcrypt.hash(row.data.password, env.BCRYPT_ROUNDS);
        } else {
          // Store unusable bcrypt hash for non-bcrypt / missing password rows and force reset
          const randomSecret = `RESET_REQUIRED_${Date.now()}_${Math.random().toString(36).slice(2)}`;
          finalHash = await bcrypt.hash(randomSecret, env.BCRYPT_ROUNDS);
        }

        const insertRes = await client.query<{ id: string }>(
          `INSERT INTO users
            (name, email, phone, address, username, password_hash, role,
             is_suspended, suspension_reason, must_change_password)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id`,
          [
            row.data.name,
            row.data.email,
            row.data.phone,
            row.data.address,
            row.data.username,
            finalHash,
            row.data.role,
            row.data.is_suspended,
            row.data.is_suspended ? row.data.suspension_reason : null,
            row.data.must_change_password,
          ]
        );
        createdIds.push(insertRes.rows[0].id);
      }

      await logAuditAction(
        {
          actorId: req.user!.id,
          action: 'BULK_USER_IMPORT',
          tableName: 'users',
          details: {
            filename: req.file!.originalname,
            imported_count: createdIds.length,
            skipped_count: evaluated.length - validRows.length,
          },
        },
        client
      );

      return createdIds;
    });

    res.status(201).json({
      message: `Successfully imported ${imported.length} user(s).`,
      importedCount: imported.length,
      skippedCount: evaluated.length - validRows.length,
      errors: evaluated
        .filter((r) => !r.valid)
        .map((r) => ({ rowNumber: r.rowNumber, email: r.data.email, errors: r.errors })),
    });
  })
);

export default router;
