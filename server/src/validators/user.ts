import { z } from 'zod';
import { passwordSchema } from './auth';
import { SUPPORTED_CURRENCIES } from '../utils/currencies';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
});

export const createAdminSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(255),
  username: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  password: passwordSchema,
  must_change_password: z.boolean().optional().default(true),
});

export const updateAdminSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(255).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  password: passwordSchema.optional(),
  must_change_password: z.boolean().optional(),
});

export const suspendUserSchema = z
  .object({
    is_suspended: z.boolean(),
    suspension_reason: z.string().trim().max(500).optional().nullable(),
  })
  .refine(
    (data) => !data.is_suspended || (data.suspension_reason && data.suspension_reason.length >= 3),
    {
      message: 'A suspension reason (at least 3 characters) is required when suspending a user.',
      path: ['suspension_reason'],
    }
  );
