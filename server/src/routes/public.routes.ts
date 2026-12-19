import { Router } from 'express';
import { query } from '../config/db';
import { contactRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../middleware/errorHandler';
import { contactMessageSchema } from '../validators/common';

const router = Router();

// GET /api/public/packages
router.get(
  '/packages',
  asyncHandler(async (_req, res) => {
    const { rows } = await query(
      `SELECT id, name, description, min_amount, max_amount, roi_percent, duration_days, is_active
       FROM packages
       WHERE is_active = TRUE
       ORDER BY min_amount ASC`
    );
    res.json({ packages: rows });
  })
);

// POST /api/public/contact
router.post(
  '/contact',
  contactRateLimiter,
  validateBody(contactMessageSchema),
  asyncHandler(async (req, res) => {
    const { name, email, message } = req.body;
    const { rows } = await query(
      `INSERT INTO contact_messages (name, email, message)
       VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [name, email.toLowerCase(), message]
    );
    res.status(201).json({
      message: 'Thank you for contacting Kess Market Live. Our team will respond shortly.',
      ticketRef: rows[0].id,
    });
  })
);

export default router;
