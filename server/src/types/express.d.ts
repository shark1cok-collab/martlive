export type UserRole = 'super_admin' | 'admin' | 'user';

export interface AuthUser {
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
  currency: string;
  created_at: string;
  updated_at: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
