import { Router } from 'express';
import { query, withTransaction } from '../config/db';
import { requireAuth, SAFE_USER_COLUMNS } from '../middleware/auth';
import { requireNotSuspended, requirePasswordUpdated } from '../middleware/authorize';
import { validateBody, validateParams } from '../middleware/validate';
import { ApiError, asyncHandler } from '../middleware/errorHandler';
import { updateProfileSchema } from '../validators/user';
import { createInvestmentSchema, createWithdrawalSchema } from '../validators/financial';
import { createReplySchema, createTicketSchema, uuidParamSchema } from '../validators/common';
import { calculateExpectedReturn, parseToCents } from '../utils/money';

const router = Router();

// All user routes require authentication
router.use(requireAuth);

// GET /api/user/overview
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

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
        [userId]
      ),
      query(
        `SELECT id, investment_id, amount, bank_name, account_name, account_number,
                status, admin_note, created_at, processed_at
         FROM withdrawal_requests
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      ),
      query(
        `SELECT COUNT(*)::INTEGER AS open_count
         FROM support_tickets
         WHERE user_id = $1 AND status IN ('open', 'in_progress')`,
        [userId]
      ),
    ]);

    // Aggregate monetary totals in exact cents
    let totalDepositedCents = 0n;
    let totalExpectedCents = 0n;
    let activeCount = 0;
    let maturedCount = 0;

    for (const inv of investmentsRes.rows) {
      if (inv.status !== 'cancelled') {
        totalDepositedCents += parseToCents(inv.initial_deposit);
        totalExpectedCents += parseToCents(inv.expected_return);
      }
      if (inv.status === 'active') activeCount++;
      if (inv.is_matured && !inv.has_active_withdrawal) maturedCount++;
    }

    const totalWithdrawnCents = withdrawalsRes.rows
      .filter((w) => w.status === 'paid')
      .reduce((sum, w) => sum + parseToCents(w.amount), 0n);

    const fmt = (cents: bigint) => `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;

    res.json({
      user: req.user,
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

// PATCH /api/user/profile (email is intentionally read-only)
router.patch(
  '/profile',
  requirePasswordUpdated,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const { name, phone, address, currency } = req.body;
    const { rows } = await query(
      `UPDATE users
       SET name = $1, phone = $2, address = $3, currency = COALESCE($4, currency)
       WHERE id = $5
       RETURNING ${SAFE_USER_COLUMNS}`,
      [name, phone || null, address || null, currency ?? null, req.user!.id]
    );
    res.json({ user: rows[0], message: 'Profile updated successfully.' });
  })
);

// GET /api/user/investments
router.get(
  '/investments',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT i.id, i.package_id, i.package_name, i.initial_deposit, i.roi_percent,
              i.expected_return, i.start_date, i.end_date, i.status,
              i.days_left, i.is_matured, i.created_at,
              EXISTS (
                SELECT 1 FROM withdrawal_requests w
                WHERE w.investment_id = i.id
                  AND w.status IN ('pending', 'approved', 'paid')
              ) AS has_active_withdrawal
       FROM investments_with_days_left i
       WHERE i.user_id = $1
       ORDER BY i.created_at DESC`,
      [req.user!.id]
    );
    res.json({ investments: rows });
  })
);

// POST /api/user/investments (blocked if suspended or must_change_password)
router.post(
  '/investments',
  requirePasswordUpdated,
  requireNotSuspended,
  validateBody(createInvestmentSchema),
  asyncHandler(async (req, res) => {
    const { package_id, amount } = req.body;
    const userId = req.user!.id;

    const investment = await withTransaction(async (client) => {
      // Lock the package row briefly to ensure consistent min/max/ROI rules
      const pkgRes = await client.query(
        `SELECT id, name, min_amount, max_amount, roi_percent, duration_days, is_active
         FROM packages
         WHERE id = $1
         FOR SHARE`,
        [package_id]
      );

      if (pkgRes.rows.length === 0 || !pkgRes.rows[0].is_active) {
        throw new ApiError(404, 'Selected investment package is not available.');
      }

      const pkg = pkgRes.rows[0];
      const depositCents = parseToCents(amount);
      const minCents = parseToCents(pkg.min_amount);
      const maxCents = parseToCents(pkg.max_amount);

      if (depositCents < minCents || depositCents > maxCents) {
        throw new ApiError(
          400,
          `Amount must be between $${pkg.min_amount} and $${pkg.max_amount} for the ${pkg.name} package.`
        );
      }

      const expectedReturn = calculateExpectedReturn(amount, pkg.roi_percent);

      const inserted = await client.query(
        `INSERT INTO investments
          (user_id, package_id, package_name, initial_deposit, roi_percent, expected_return, start_date, end_date, status)
         VALUES
          ($1, $2, $3, $4::NUMERIC(14,2), $5::NUMERIC(6,2), $6::NUMERIC(14,2),
           NOW(), NOW() + ($7 || ' days')::INTERVAL, 'active')
         RETURNING id, package_id, package_name, initial_deposit, roi_percent, expected_return,
                   start_date, end_date, status, created_at`,
        [
          userId,
          pkg.id,
          pkg.name,
          amount,
          pkg.roi_percent,
          expectedReturn,
          String(pkg.duration_days),
        ]
      );

      return {
        ...inserted.rows[0],
        days_left: pkg.duration_days,
        is_matured: false,
      };
    });

    res.status(201).json({
      investment,
      message: `Successfully invested in ${investment.package_name}.`,
    });
  })
);

// GET /api/user/withdrawals
router.get(
  '/withdrawals',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT w.id, w.investment_id, i.package_name, w.amount, w.bank_name, w.account_name,
              w.account_number, w.status, w.admin_note, w.created_at, w.processed_at
       FROM withdrawal_requests w
       LEFT JOIN investments i ON i.id = w.investment_id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user!.id]
    );
    res.json({ withdrawals: rows });
  })
);

// POST /api/user/withdrawals (transactional, matured-only, blocked if suspended)
router.post(
  '/withdrawals',
  requirePasswordUpdated,
  requireNotSuspended,
  validateBody(createWithdrawalSchema),
  asyncHandler(async (req, res) => {
    const { investment_id, amount, bank_name, account_name, account_number } = req.body;
    const userId = req.user!.id;

    const withdrawal = await withTransaction(async (client) => {
      // Lock the investment row to prevent race-condition double withdrawals
      const invRes = await client.query(
        `SELECT i.id, i.user_id, i.package_name, i.expected_return, i.end_date, i.status,
                (NOW() >= i.end_date AND i.status IN ('active', 'completed')) AS is_matured
         FROM investments i
         WHERE i.id = $1 AND i.user_id = $2
         FOR UPDATE`,
        [investment_id, userId]
      );

      if (invRes.rows.length === 0) {
        throw new ApiError(404, 'Investment not found.');
      }

      const inv = invRes.rows[0];

      if (!inv.is_matured) {
        throw new ApiError(
          400,
          'This investment has not matured yet. Withdrawals are only allowed after the maturity date.'
        );
      }

      const existingReq = await client.query(
        `SELECT id, status FROM withdrawal_requests
         WHERE investment_id = $1 AND status IN ('pending', 'approved', 'paid')
         LIMIT 1`,
        [investment_id]
      );

      if (existingReq.rows.length > 0) {
        throw new ApiError(
          409,
          `A ${existingReq.rows[0].status} withdrawal request already exists for this investment.`
        );
      }

      const requestedCents = parseToCents(amount);
      const maxCents = parseToCents(inv.expected_return);
      if (requestedCents > maxCents) {
        throw new ApiError(
          400,
          `Requested amount exceeds the eligible matured return ($${inv.expected_return}).`
        );
      }

      const inserted = await client.query(
        `INSERT INTO withdrawal_requests
          (user_id, investment_id, amount, bank_name, account_name, account_number, status)
         VALUES ($1, $2, $3::NUMERIC(14,2), $4, $5, $6, 'pending')
         RETURNING id, investment_id, amount, bank_name, account_name, account_number,
                   status, admin_note, created_at, processed_at`,
        [userId, investment_id, amount, bank_name, account_name, account_number]
      );

      return inserted.rows[0];
    });

    res.status(201).json({
      withdrawal,
      message: 'Withdrawal request submitted and is pending review.',
    });
  })
);

// GET /api/user/tickets
router.get(
  '/tickets',
  asyncHandler(async (req, res) => {
    const { rows: tickets } = await query(
      `SELECT id, subject, message, status, created_at, updated_at
       FROM support_tickets
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [req.user!.id]
    );

    if (tickets.length === 0) {
      res.json({ tickets: [] });
      return;
    }

    const ticketIds = tickets.map((t) => t.id);
    const { rows: replies } = await query(
      `SELECT r.id, r.ticket_id, r.sender_id, r.message, r.created_at,
              u.name AS sender_name, u.role AS sender_role
       FROM ticket_replies r
       JOIN users u ON u.id = r.sender_id
       WHERE r.ticket_id = ANY($1::UUID[])
       ORDER BY r.created_at ASC`,
      [ticketIds]
    );

    const repliesByTicket = new Map<string, typeof replies>();
    for (const reply of replies) {
      const list = repliesByTicket.get(reply.ticket_id) ?? [];
      list.push(reply);
      repliesByTicket.set(reply.ticket_id, list);
    }

    res.json({
      tickets: tickets.map((t) => ({
        ...t,
        replies: repliesByTicket.get(t.id) ?? [],
      })),
    });
  })
);

// POST /api/user/tickets
router.post(
  '/tickets',
  requirePasswordUpdated,
  validateBody(createTicketSchema),
  asyncHandler(async (req, res) => {
    const { subject, message } = req.body;
    const { rows } = await query(
      `INSERT INTO support_tickets (user_id, subject, message, status)
       VALUES ($1, $2, $3, 'open')
       RETURNING id, subject, message, status, created_at, updated_at`,
      [req.user!.id, subject, message]
    );
    res.status(201).json({ ticket: { ...rows[0], replies: [] } });
  })
);

// POST /api/user/tickets/:id/replies
router.post(
  '/tickets/:id/replies',
  requirePasswordUpdated,
  validateParams(uuidParamSchema),
  validateBody(createReplySchema),
  asyncHandler(async (req, res) => {
    const ticketId = req.params.id;
    const { message } = req.body;

    const ticketCheck = await query(
      `SELECT id, status FROM support_tickets WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [ticketId, req.user!.id]
    );

    if (ticketCheck.rows.length === 0) {
      throw new ApiError(404, 'Support ticket not found.');
    }

    if (ticketCheck.rows[0].status === 'closed') {
      throw new ApiError(400, 'Cannot reply to a closed support ticket.');
    }

    const { rows } = await query(
      `INSERT INTO ticket_replies (ticket_id, sender_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, ticket_id, sender_id, message, created_at`,
      [ticketId, req.user!.id, message]
    );

    await query(`UPDATE support_tickets SET updated_at = NOW() WHERE id = $1`, [ticketId]);

    res.status(201).json({
      reply: {
        ...rows[0],
        sender_name: req.user!.name,
        sender_role: req.user!.role,
      },
    });
  })
);

export default router;
