import { z } from 'zod';

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(180),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(4000),
});

export const createReplySchema = z.object({
  message: z.string().trim().min(1, 'Reply message cannot be empty').max(4000),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(255),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(4000),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional().default(''),
  status: z.string().trim().max(40).optional().default(''),
});
