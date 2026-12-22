export type UserRole = 'super_admin' | 'admin' | 'user';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  username: string;
  role: UserRole;
  is_suspended: boolean;
  suspension_reason: string | null;
  must_change_password: boolean;
  currency?: string;
  failed_login_attempts?: number;
  locked_until?: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvestmentPackage {
  id: string;
  name: string;
  description: string | null;
  min_amount: string;
  max_amount: string;
  roi_percent: string;
  duration_days: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export type InvestmentStatus = 'pending' | 'active' | 'completed' | 'cancelled';

export interface Investment {
  id: string;
  user_id?: string;
  user_name?: string;
  user_email?: string;
  user_currency?: string;
  package_id: string | null;
  package_name: string;
  initial_deposit: string;
  roi_percent: string;
  expected_return: string;
  start_date: string;
  end_date: string;
  days_left: number;
  is_matured: boolean;
  has_active_withdrawal?: boolean;
  status: InvestmentStatus;
  created_at: string;
}

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected' | 'paid';

export interface WithdrawalRequest {
  id: string;
  user_id?: string;
  user_name?: string;
  user_email?: string;
  investment_id: string | null;
  package_name?: string | null;
  amount: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  status: WithdrawalStatus;
  admin_note: string | null;
  created_at: string;
  processed_at: string | null;
}

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface TicketReply {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  message: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  user_id?: string;
  user_name?: string;
  user_email?: string;
  subject: string;
  message: string;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  replies: TicketReply[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  action: string;
  table_name: string;
  record_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface UserOverview {
  user: User;
  summary: {
    total_deposited: string;
    total_expected_return: string;
    total_paid_withdrawals: string;
    active_investments: number;
    matured_ready_count: number;
    open_tickets: number;
  };
  investments: Investment[];
  withdrawals: WithdrawalRequest[];
}

export interface AdminStats {
  total_users: number;
  suspended_users: number;
  total_investments: number;
  active_investments: number;
  total_invested_volume: string;
  pending_withdrawals: number;
  paid_withdrawals_total: string;
  open_tickets: number;
  contact_messages: number;
}

export interface TableFieldMeta {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'datetime' | 'uuid' | 'password';
  editable: boolean;
  creatable: boolean;
  options?: string[];
  requiredOnCreate?: boolean;
}

export interface ManagedTableMeta {
  name: string;
  label: string;
  allowCreate: boolean;
  allowUpdate: boolean;
  allowDelete: boolean;
  columns: string[];
  fields: TableFieldMeta[];
}

export interface ImportPreviewRow {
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
    role: UserRole;
    is_suspended: boolean;
    suspension_reason: string | null;
    must_change_password: boolean;
    passwordMode: 'plaintext_will_hash' | 'bcrypt_kept' | 'non_bcrypt_needs_reset' | 'missing_will_lock';
  };
}

export interface ImportPreviewResponse {
  filename: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: ImportPreviewRow[];
}
