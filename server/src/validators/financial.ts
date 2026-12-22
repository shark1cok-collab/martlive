import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../utils/currencies';

const moneyStringSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0, {
    message: 'Amount must be a positive number with up to 2 decimal places',
  });

const roiPercentSchema = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0 && Number(val) <= 1000, {
    message: 'ROI percent must be between 0.01 and 1000',
  });

const isoDateStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date/time format',
  });

export const createInvestmentSchema = z.object({
  package_id: z.string().uuid('Invalid package ID'),
  amount: moneyStringSchema,
});

export const updateInvestmentStatusSchema = z.object({
  status: z.enum(['pending', 'active', 'completed', 'cancelled']),
});

export const adminCreateInvestmentSchema = z.object({
  user_id: z.string().uuid('Please select a valid user'),
  package_id: z.string().uuid('Invalid package ID').optional().nullable().or(z.literal('')),
  package_name: z.string().trim().min(1, 'Package name is required').max(80),
  initial_deposit: moneyStringSchema,
  roi_percent: roiPercentSchema,
  expected_return: moneyStringSchema.optional(),
  start_date: isoDateStringSchema,
  end_date: isoDateStringSchema,
  status: z.enum(['pending', 'active', 'completed', 'cancelled']).default('active'),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
});

export const adminUpdateInvestmentSchema = z.object({
  user_id: z.string().uuid('Please select a valid user').optional(),
  package_id: z.string().uuid('Invalid package ID').optional().nullable().or(z.literal('')),
  package_name: z.string().trim().min(1, 'Package name is required').max(80).optional(),
  initial_deposit: moneyStringSchema.optional(),
  roi_percent: roiPercentSchema.optional(),
  expected_return: moneyStringSchema.optional(),
  start_date: isoDateStringSchema.optional(),
  end_date: isoDateStringSchema.optional(),
  status: z.enum(['pending', 'active', 'completed', 'cancelled']).optional(),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
});

export const createPackageSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(600).optional().nullable(),
    min_amount: moneyStringSchema,
    max_amount: moneyStringSchema,
    roi_percent: z
      .union([z.string(), z.number()])
      .transform((val) => String(val).trim())
      .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0 && Number(val) <= 1000, {
        message: 'ROI percent must be between 0.01 and 1000',
      }),
    duration_days: z.coerce.number().int().min(1).max(3650),
    is_active: z.boolean().default(true),
  })
  .refine((data) => Number(data.max_amount) >= Number(data.min_amount), {
    message: 'Maximum amount must be greater than or equal to minimum amount',
    path: ['max_amount'],
  });

export const updatePackageSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(600).optional().nullable(),
  min_amount: moneyStringSchema.optional(),
  max_amount: moneyStringSchema.optional(),
  roi_percent: z
    .union([z.string(), z.number()])
    .transform((val) => String(val).trim())
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0 && Number(val) <= 1000, {
      message: 'ROI percent must be between 0.01 and 1000',
    })
    .optional(),
  duration_days: z.coerce.number().int().min(1).max(3650).optional(),
  is_active: z.boolean().optional(),
});

export const createWithdrawalSchema = z.object({
  investment_id: z.string().uuid('Please select a matured investment'),
  amount: moneyStringSchema,
  bank_name: z.string().trim().min(2, 'Bank name is required').max(120),
  account_name: z.string().trim().min(2, 'Account holder name is required').max(120),
  account_number: z
    .string()
    .trim()
    .min(5, 'Account number must be at least 5 characters')
    .max(60)
    .regex(/^[a-zA-Z0-9\s-]+$/, 'Invalid account number format'),
});

export const updateWithdrawalSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'paid']),
  admin_note: z.string().trim().max(1000).optional().nullable(),
});
