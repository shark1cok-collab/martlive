import { Router } from 'express';
import { query } from '../config/db';
import { requireAuth } from '../middleware/auth';
import { requirePasswordUpdated, requireRole } from '../middleware/authorize';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { ApiError, asyncHandler } from '../middleware/errorHandler';
import {
  createReplySchema,
  paginationQuerySchema,
  updateTicketStatusSchema,
  uuidParamSchema,
} from '../validators/common';
import { logAuditAction } from '../utils/audit';

const router = Router();

// Accessible to both admin (read-only + tickets) and super_admin
router.use(requireAuth, requirePasswordUpdated, requireRole('admin', 'super_admin'));

// GET /api/admin/overview
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [usersRes, invRes, wdRes, tktRes, msgRes] = await Promise.all([
      query(`SELECT COUNT(*)::INTEGER AS total,
                    COUNT(*) FILTER (WHERE is_suspended)::INTEGER AS suspended
             FROM users WHERE role = 'user'`),
      query(`SELECT COUNT(*)::INTEGER AS total,
                    COUNT(*) FILTER (WHERE status = 'active')::INTEGER AS active,
                    COALESCE(SUM(initial_deposit) FILTER (WHERE status <> 'cancelled'), 0)::NUMERIC(14,2) AS volume
             FROM investments`),
      query(`SELECT COUNT(*) FILTER (WHERE status = 'pending')::INTEGER AS pending_count,
                    COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::NUMERIC(14,2) AS paid_total
             FROM withdrawal_requests`),
      query(`SELECT COUNT(*) FILTER (WHERE status IN ('open', 'in_progress'))::INTEGER AS open_count
             FROM support_tickets`),
      query(`SELECT COUNT(*)::INTEGER AS total FROM contact_messages`),
    ]);

    res.json({
      stats: {
        total_users: usersRes.rows[0].total,
        suspended_users: usersRes.rows[0].suspended,
        total_investments: invRes.rows[0].total,
        active_investments: invRes.rows[0].active,
        total_invested_volume: invRes.rows[0].volume,
        pending_withdrawals: wdRes.rows[0].pending_count,
        paid_withdrawals_total: wdRes.rows[0].paid_total,
        open_tickets: tktRes.rows[0].open_count,
        contact_messages: msgRes.rows[0].total,
      },
    });
  })
);

// GET /api/admin/users (read-only for admin; includes full safe info, never password_hash)
router.get(
  '/users',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = String(req.query.search || '').trim();
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(
        `(name ILIKE ${p} OR email ILIKE ${p} OR username ILIKE ${p} OR COALESCE(phone,'') ILIKE ${p})`
      );
    }

    const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total FROM users ${whereSql}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT id, name, email, phone, address, username, role,
              is_suspended, suspension_reason, must_change_password, currency,
              failed_login_attempts, locked_until, created_at, updated_at
       FROM users
       ${whereSql}
       ORDER BY created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      items: rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  })
);

// GET /api/admin/investments (read-only)
router.get(
  '/investments',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(
        `(i.package_name ILIKE ${p} OR u.name ILIKE ${p} OR u.email ILIKE ${p})`
      );
    }
    if (status) {
      params.push(status);
      whereParts.push(`i.status = $${params.length}`);
    }

    const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total
       FROM investments_with_days_left i
       JOIN users u ON u.id = i.user_id
       ${whereSql}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT i.id, i.user_id, u.name AS user_name, u.email AS user_email, u.currency AS user_currency,
              i.package_id, i.package_name, i.initial_deposit, i.roi_percent,
              i.expected_return, i.start_date, i.end_date, i.days_left,
              i.is_matured, i.status, i.created_at
       FROM investments_with_days_left i
       JOIN users u ON u.id = i.user_id
       ${whereSql}
       ORDER BY i.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      items: rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  })
);

// GET /api/admin/withdrawals (read-only)
router.get(
  '/withdrawals',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const offset = (page - 1) * limit;

    const whereParts: string[] = [];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(
        `(u.name ILIKE ${p} OR u.email ILIKE ${p} OR w.bank_name ILIKE ${p} OR w.account_name ILIKE ${p} OR w.account_number ILIKE ${p})`
      );
    }
    if (status) {
      params.push(status);
      whereParts.push(`w.status = $${params.length}`);
    }

    const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total
       FROM withdrawal_requests w
       JOIN users u ON u.id = w.user_id
       ${whereSql}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT w.id, w.user_id, u.name AS user_name, u.email AS user_email,
              w.investment_id, i.package_name, w.amount, w.bank_name,
              w.account_name, w.account_number, w.status, w.admin_note,
              w.created_at, w.processed_at
       FROM withdrawal_requests w
       JOIN users u ON u.id = w.user_id
       LEFT JOIN investments i ON i.id = w.investment_id
       ${whereSql}
       ORDER BY w.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    res.json({
      items: rows,
      total: countRes.rows[0].total,
      page,
      limit,
    });
  })
);

// GET /api/admin/tickets
router.get(
  '/tickets',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const whereParts: string[] = [];
    const params: unknown[] = [];

    if (status) {
      params.push(status);
      whereParts.push(`t.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      whereParts.push(`(t.subject ILIKE ${p} OR u.name ILIKE ${p} OR u.email ILIKE ${p})`);
    }

    const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    const { rows: tickets } = await query(
      `SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email,
              t.subject, t.message, t.status, t.created_at, t.updated_at
       FROM support_tickets t
       JOIN users u ON u.id = t.user_id
       ${whereSql}
       ORDER BY t.updated_at DESC
       LIMIT 100`,
      params
    );

    if (tickets.length === 0) {
      res.json({ items: [] });
      return;
    }

    const ids = tickets.map((t) => t.id);
    const { rows: replies } = await query(
      `SELECT r.id, r.ticket_id, r.sender_id, r.message, r.created_at,
              u.name AS sender_name, u.role AS sender_role
       FROM ticket_replies r
       JOIN users u ON u.id = r.sender_id
       WHERE r.ticket_id = ANY($1::UUID[])
       ORDER BY r.created_at ASC`,
      [ids]
    );

    const byTicket = new Map<string, typeof replies>();
    for (const r of replies) {
      const list = byTicket.get(r.ticket_id) ?? [];
      list.push(r);
      byTicket.set(r.ticket_id, list);
    }

    res.json({
      items: tickets.map((t) => ({ ...t, replies: byTicket.get(t.id) ?? [] })),
    });
  })
);

// POST /api/admin/tickets/:id/replies (admins CAN reply)
router.post(
  '/tickets/:id/replies',
  validateParams(uuidParamSchema),
  validateBody(createReplySchema),
  asyncHandler(async (req, res) => {
    const ticketId = req.params.id;
    const { message } = req.body;

    const ticketRes = await query(`SELECT id FROM support_tickets WHERE id = $1 LIMIT 1`, [
      ticketId,
    ]);
    if (ticketRes.rows.length === 0) {
      throw new ApiError(404, 'Support ticket not found.');
    }

    const { rows } = await query(
      `INSERT INTO ticket_replies (ticket_id, sender_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, ticket_id, sender_id, message, created_at`,
      [ticketId, req.user!.id, message]
    );

    await query(
      `UPDATE support_tickets
       SET updated_at = NOW(),
           status = CASE WHEN status = 'open' THEN 'in_progress' ELSE status END
       WHERE id = $1`,
      [ticketId]
    );

    await logAuditAction({
      actorId: req.user!.id,
      action: 'TICKET_REPLY',
      tableName: 'ticket_replies',
      recordId: rows[0].id,
      details: { ticket_id: ticketId },
    });

    res.status(201).json({
      reply: {
        ...rows[0],
        sender_name: req.user!.name,
        sender_role: req.user!.role,
      },
    });
  })
);

// PATCH /api/admin/tickets/:id/status (admins CAN update ticket status)
router.patch(
  '/tickets/:id/status',
  validateParams(uuidParamSchema),
  validateBody(updateTicketStatusSchema),
  asyncHandler(async (req, res) => {
    const ticketId = req.params.id;
    const { status } = req.body;

    const { rows } = await query(
      `UPDATE support_tickets
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, status, updated_at`,
      [status, ticketId]
    );

    if (rows.length === 0) {
      throw new ApiError(404, 'Support ticket not found.');
    }

    await logAuditAction({
      actorId: req.user!.id,
      action: 'TICKET_STATUS_UPDATED',
      tableName: 'support_tickets',
      recordId: ticketId,
      details: { status },
    });

    res.json({ ticket: rows[0] });
  })
);

// GET /api/admin/contact-messages (read-only)
router.get(
  '/contact-messages',
  validateQuery(paginationQuerySchema),
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::INTEGER AS total FROM contact_messages`
    );
    const { rows } = await query(
      `SELECT id, name, email, message, created_at
       FROM contact_messages
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ items: rows, total: countRes.rows[0].total, page, limit });
  })
);

export default router;
