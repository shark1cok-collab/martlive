import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  ArrowUpRightFromCircle,
  MessageSquare,
  Settings,
  Users,
  Briefcase,
  Database,
  Upload,
  ShieldCheck,
  FileSearch,
  Package,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  Home,
} from 'lucide-react';
import { BrandLogo, StatusBadge } from '../ui';
import { Footer } from './Footer';
import { useAuth } from '../../context/AuthContext';

interface SidebarItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const USER_NAV: SidebarItem[] = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/invest', label: 'Invest', icon: TrendingUp },
  { to: '/dashboard/withdrawals', label: 'Withdrawals', icon: ArrowUpRightFromCircle },
  { to: '/dashboard/support', label: 'Support', icon: MessageSquare },
  { to: '/dashboard/settings', label: 'Account Settings', icon: Settings },
];

const ADMIN_NAV: SidebarItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/investments', label: 'Investments', icon: Briefcase },
  { to: '/admin/withdrawals', label: 'Withdrawals', icon: ArrowUpRightFromCircle },
  { to: '/admin/tickets', label: 'Support Tickets', icon: MessageSquare },
];

const SUPER_ADMIN_NAV: SidebarItem[] = [
  { to: '/admin/packages', label: 'Packages & ROI', icon: Package },
  { to: '/admin/admins', label: 'Admin Accounts', icon: ShieldCheck },
  { to: '/admin/data-manager', label: 'Data Manager', icon: Database },
  { to: '/admin/import-users', label: 'Bulk Import', icon: Upload },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileSearch },
];

export function DashboardLayout({ mode }: { mode: 'user' | 'admin' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navItems = mode === 'user' ? USER_NAV : ADMIN_NAV;
  const showSuperAdmin = mode === 'admin' && user?.role === 'super_admin';

  const renderLinks = (items: SidebarItem[]) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setSidebarOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
              isActive
                ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/10 text-emerald-300 border border-emerald-400/25'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white border border-transparent'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span>{item.label}</span>
        </NavLink>
      );
    });

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 border-b border-white/[0.08]">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandLogo />
        </Link>
        <button
          type="button"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
          onClick={() => setSidebarOpen(false)}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {mode === 'user' ? 'Investor Portal' : 'Admin Operations'}
          </p>
          <nav className="space-y-1">{renderLinks(navItems)}</nav>
        </div>

        {showSuperAdmin && (
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-violet-300/80">
              Super Admin
            </p>
            <nav className="space-y-1">{renderLinks(SUPER_ADMIN_NAV)}</nav>
          </div>
        )}
      </div>

      <div className="border-t border-white/[0.08] p-4 space-y-3">
        <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
          <p className="text-sm font-medium text-white truncate">{user?.name}</p>
          <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          <div className="mt-2">
            <StatusBadge status={user?.role || 'user'} />
          </div>
        </div>
        <div className="flex gap-2">
          <Link to="/" className="btn-secondary flex-1 py-2 text-xs">
            <Home className="h-3.5 w-3.5" />
            Site
          </Link>
          <button type="button" onClick={handleLogout} className="btn-danger flex-1 py-2 text-xs">
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-obsidian-950/60">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-white/[0.08] bg-obsidian-950/80 backdrop-blur-xl sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-obsidian-950 border-r border-white/10 h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.08] bg-obsidian-950/70 backdrop-blur-xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-300 hover:bg-white/10"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-sm sm:text-base font-semibold text-white">
              {mode === 'admin'
                ? user?.role === 'super_admin'
                  ? 'Super Admin Console'
                  : 'Admin Console (Read-Only)'
                : 'Investor Dashboard'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {user?.role !== 'user' && mode === 'user' && (
              <Link to="/admin" className="btn-secondary py-1.5 px-3 text-xs">
                Admin Console
              </Link>
            )}
            <span className="hidden sm:inline text-xs text-slate-400">
              @{user?.username}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {/* Prominent suspension banner shown whenever user is suspended */}
          {user?.is_suspended && (
            <div className="mb-6 rounded-2xl border border-rose-400/40 bg-rose-500/15 backdrop-blur-xl p-4 sm:p-5 flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-rose-300 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display font-semibold text-rose-200 text-base">
                  Your Account Is Suspended
                </h2>
                <p className="text-sm text-rose-100/90 mt-1">
                  <strong>Reason:</strong>{' '}
                  {user.suspension_reason || 'Account restricted pending compliance review.'}
                </p>
                <p className="text-xs text-rose-200/80 mt-2">
                  New investments and withdrawal requests are blocked until your account is
                  reinstated. You may still contact our team through Support.
                </p>
              </div>
            </div>
          )}

          <Outlet />
        </main>

        <Footer compact />
      </div>
    </div>
  );
}
