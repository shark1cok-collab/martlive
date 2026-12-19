import { z } from 'zod';

export type ManagedTableName =
  | 'users'
  | 'packages'
  | 'investments'
  | 'withdrawal_requests'
  | 'support_tickets'
  | 'ticket_replies'
  | 'contact_messages'
  | 'audit_logs';

export interface TableFieldMeta {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'datetime' | 'uuid' | 'password';
  editable: boolean;
  creatable: boolean;
  options?: string[];
  requiredOnCreate?: boolean;
}

export interface TableConfig {
  name: ManagedTableName;
  label: string;
  selectColumns: string[];
  searchColumns: string[];
  orderBy: string;
  allowCreate: boolean;
  allowUpdate: boolean;
  allowDelete: boolean;
  fields: TableFieldMeta[];
  createSchema?: z.ZodTypeAny;
  updateSchema?: z.ZodTypeAny;
}

const optMoney = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, 'Must be a positive decimal');

const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date/time string');

/**
 * Whitelisted table registry for the Super Admin Generic Data Manager.
 * NEVER accepts arbitrary table or column names from client input.
 */
export const ADMIN_TABLE_REGISTRY: Record<ManagedTableName, TableConfig> = {
  users: {
    name: 'users',
    label: 'Users',
    selectColumns: [
      'id',
      'name',
      'email',
      'phone',
      'address',
      'username',
      'role',
      'is_suspended',
      'suspension_reason',
      'must_change_password',
      'failed_login_attempts',
      'locked_until',
      'created_at',
      'updated_at',
    ],
    searchColumns: ['name', 'email', 'username', 'phone', 'role'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'name', label: 'Full Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'email', label: 'Email', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'username', label: 'Username', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'password', label: 'Password (hashed on save)', type: 'password', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'phone', label: 'Phone', type: 'text', editable: true, creatable: true },
      { name: 'address', label: 'Address', type: 'textarea', editable: true, creatable: true },
      { name: 'role', label: 'Role', type: 'select', options: ['user', 'admin', 'super_admin'], editable: true, creatable: true },
      { name: 'is_suspended', label: 'Suspended', type: 'boolean', editable: true, creatable: true },
      { name: 'suspension_reason', label: 'Suspension Reason', type: 'textarea', editable: true, creatable: true },
      { name: 'must_change_password', label: 'Must Change Password', type: 'boolean', editable: true, creatable: true },
      { name: 'failed_login_attempts', label: 'Failed Logins', type: 'number', editable: true, creatable: false },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email().max(255),
      username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/),
      password: z.string().min(8).max(128),
      phone: z.string().trim().max(40).optional().nullable(),
      address: z.string().trim().max(500).optional().nullable(),
      role: z.enum(['user', 'admin', 'super_admin']).default('user'),
      is_suspended: z.boolean().default(false),
      suspension_reason: z.string().trim().max(500).optional().nullable(),
      must_change_password: z.boolean().default(false),
    }),
    updateSchema: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      email: z.string().trim().toLowerCase().email().max(255).optional(),
      username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/).optional(),
      password: z.string().min(8).max(128).optional().or(z.literal('')),
      phone: z.string().trim().max(40).optional().nullable(),
      address: z.string().trim().max(500).optional().nullable(),
      role: z.enum(['user', 'admin', 'super_admin']).optional(),
      is_suspended: z.boolean().optional(),
      suspension_reason: z.string().trim().max(500).optional().nullable(),
      must_change_password: z.boolean().optional(),
      failed_login_attempts: z.coerce.number().int().min(0).optional(),
    }),
  },

  packages: {
    name: 'packages',
    label: 'Investment Packages',
    selectColumns: ['id', 'name', 'description', 'min_amount', 'max_amount', 'roi_percent', 'duration_days', 'is_active', 'created_at', 'updated_at'],
    searchColumns: ['name', 'description'],
    orderBy: 'min_amount ASC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'name', label: 'Package Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'description', label: 'Description', type: 'textarea', editable: true, creatable: true },
      { name: 'min_amount', label: 'Min Amount', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'max_amount', label: 'Max Amount', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'roi_percent', label: 'ROI %', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'duration_days', label: 'Duration (days)', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'is_active', label: 'Active', type: 'boolean', editable: true, creatable: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(600).optional().nullable(),
      min_amount: optMoney,
      max_amount: optMoney,
      roi_percent: optMoney,
      duration_days: z.coerce.number().int().min(1).max(3650),
      is_active: z.boolean().default(true),
    }),
    updateSchema: z.object({
      name: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().max(600).optional().nullable(),
      min_amount: optMoney.optional(),
      max_amount: optMoney.optional(),
      roi_percent: optMoney.optional(),
      duration_days: z.coerce.number().int().min(1).max(3650).optional(),
      is_active: z.boolean().optional(),
    }),
  },

  investments: {
    name: 'investments',
    label: 'Investments',
    selectColumns: ['id', 'user_id', 'package_id', 'package_name', 'initial_deposit', 'roi_percent', 'expected_return', 'start_date', 'end_date', 'status', 'created_at', 'updated_at'],
    searchColumns: ['package_name', 'status'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'user_id', label: 'User ID (UUID)', type: 'uuid', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'package_id', label: 'Package ID (UUID)', type: 'uuid', editable: true, creatable: true },
      { name: 'package_name', label: 'Package Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'initial_deposit', label: 'Initial Deposit', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'roi_percent', label: 'ROI %', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'expected_return', label: 'Expected Return', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'start_date', label: 'Start Date (ISO)', type: 'datetime', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'end_date', label: 'End Date (ISO)', type: 'datetime', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'status', label: 'Status', type: 'select', options: ['pending', 'active', 'completed', 'cancelled'], editable: true, creatable: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      user_id: z.string().uuid(),
      package_id: z.string().uuid().optional().nullable().or(z.literal('')),
      package_name: z.string().trim().min(1).max(80),
      initial_deposit: optMoney,
      roi_percent: optMoney,
      expected_return: optMoney,
      start_date: isoDate,
      end_date: isoDate,
      status: z.enum(['pending', 'active', 'completed', 'cancelled']).default('active'),
    }),
    updateSchema: z.object({
      user_id: z.string().uuid().optional(),
      package_id: z.string().uuid().optional().nullable().or(z.literal('')),
      package_name: z.string().trim().min(1).max(80).optional(),
      initial_deposit: optMoney.optional(),
      roi_percent: optMoney.optional(),
      expected_return: optMoney.optional(),
      start_date: isoDate.optional(),
      end_date: isoDate.optional(),
      status: z.enum(['pending', 'active', 'completed', 'cancelled']).optional(),
    }),
  },

  withdrawal_requests: {
    name: 'withdrawal_requests',
    label: 'Withdrawal Requests',
    selectColumns: ['id', 'user_id', 'investment_id', 'amount', 'bank_name', 'account_name', 'account_number', 'status', 'admin_note', 'processed_by', 'created_at', 'processed_at'],
    searchColumns: ['bank_name', 'account_name', 'account_number', 'status'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'user_id', label: 'User ID (UUID)', type: 'uuid', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'investment_id', label: 'Investment ID (UUID)', type: 'uuid', editable: true, creatable: true },
      { name: 'amount', label: 'Amount', type: 'number', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'bank_name', label: 'Bank Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'account_name', label: 'Account Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'account_number', label: 'Account Number', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'status', label: 'Status', type: 'select', options: ['pending', 'approved', 'rejected', 'paid'], editable: true, creatable: true },
      { name: 'admin_note', label: 'Admin Note', type: 'textarea', editable: true, creatable: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
      { name: 'processed_at', label: 'Processed At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      user_id: z.string().uuid(),
      investment_id: z.string().uuid().optional().nullable().or(z.literal('')),
      amount: optMoney,
      bank_name: z.string().trim().min(2).max(120),
      account_name: z.string().trim().min(2).max(120),
      account_number: z.string().trim().min(4).max(60),
      status: z.enum(['pending', 'approved', 'rejected', 'paid']).default('pending'),
      admin_note: z.string().trim().max(1000).optional().nullable(),
    }),
    updateSchema: z.object({
      user_id: z.string().uuid().optional(),
      investment_id: z.string().uuid().optional().nullable().or(z.literal('')),
      amount: optMoney.optional(),
      bank_name: z.string().trim().min(2).max(120).optional(),
      account_name: z.string().trim().min(2).max(120).optional(),
      account_number: z.string().trim().min(4).max(60).optional(),
      status: z.enum(['pending', 'approved', 'rejected', 'paid']).optional(),
      admin_note: z.string().trim().max(1000).optional().nullable(),
    }),
  },

  support_tickets: {
    name: 'support_tickets',
    label: 'Support Tickets',
    selectColumns: ['id', 'user_id', 'subject', 'message', 'status', 'created_at', 'updated_at'],
    searchColumns: ['subject', 'message', 'status'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'user_id', label: 'User ID (UUID)', type: 'uuid', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'subject', label: 'Subject', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'message', label: 'Message', type: 'textarea', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'status', label: 'Status', type: 'select', options: ['open', 'in_progress', 'resolved', 'closed'], editable: true, creatable: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      user_id: z.string().uuid(),
      subject: z.string().trim().min(3).max(180),
      message: z.string().trim().min(3).max(4000),
      status: z.enum(['open', 'in_progress', 'resolved', 'closed']).default('open'),
    }),
    updateSchema: z.object({
      subject: z.string().trim().min(3).max(180).optional(),
      message: z.string().trim().min(3).max(4000).optional(),
      status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
    }),
  },

  ticket_replies: {
    name: 'ticket_replies',
    label: 'Ticket Replies',
    selectColumns: ['id', 'ticket_id', 'sender_id', 'message', 'created_at'],
    searchColumns: ['message'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'ticket_id', label: 'Ticket ID (UUID)', type: 'uuid', editable: false, creatable: true, requiredOnCreate: true },
      { name: 'sender_id', label: 'Sender ID (UUID)', type: 'uuid', editable: false, creatable: true, requiredOnCreate: true },
      { name: 'message', label: 'Message', type: 'textarea', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      ticket_id: z.string().uuid(),
      sender_id: z.string().uuid(),
      message: z.string().trim().min(1).max(4000),
    }),
    updateSchema: z.object({
      message: z.string().trim().min(1).max(4000).optional(),
    }),
  },

  contact_messages: {
    name: 'contact_messages',
    label: 'Contact Messages',
    selectColumns: ['id', 'name', 'email', 'message', 'created_at'],
    searchColumns: ['name', 'email', 'message'],
    orderBy: 'created_at DESC',
    allowCreate: true,
    allowUpdate: true,
    allowDelete: true,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'name', label: 'Name', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'email', label: 'Email', type: 'text', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'message', label: 'Message', type: 'textarea', editable: true, creatable: true, requiredOnCreate: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
    createSchema: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email().max(255),
      message: z.string().trim().min(3).max(4000),
    }),
    updateSchema: z.object({
      name: z.string().trim().min(2).max(120).optional(),
      email: z.string().trim().toLowerCase().email().max(255).optional(),
      message: z.string().trim().min(3).max(4000).optional(),
    }),
  },

  audit_logs: {
    name: 'audit_logs',
    label: 'Audit Logs',
    selectColumns: ['id', 'actor_id', 'action', 'table_name', 'record_id', 'details', 'created_at'],
    searchColumns: ['action', 'table_name', 'record_id'],
    orderBy: 'created_at DESC',
    allowCreate: false,
    allowUpdate: false,
    allowDelete: false,
    fields: [
      { name: 'id', label: 'ID', type: 'uuid', editable: false, creatable: false },
      { name: 'actor_id', label: 'Actor ID', type: 'uuid', editable: false, creatable: false },
      { name: 'action', label: 'Action', type: 'text', editable: false, creatable: false },
      { name: 'table_name', label: 'Table', type: 'text', editable: false, creatable: false },
      { name: 'record_id', label: 'Record ID', type: 'text', editable: false, creatable: false },
      { name: 'created_at', label: 'Created At', type: 'datetime', editable: false, creatable: false },
    ],
  },
};

export const MANAGED_TABLE_NAMES = Object.keys(ADMIN_TABLE_REGISTRY) as ManagedTableName[];

export function getTableConfig(name: string): TableConfig | undefined {
  if (Object.prototype.hasOwnProperty.call(ADMIN_TABLE_REGISTRY, name)) {
    return ADMIN_TABLE_REGISTRY[name as ManagedTableName];
  }
  return undefined;
}
