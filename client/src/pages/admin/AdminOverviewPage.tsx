import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Briefcase,
  ArrowUpRightFromCircle,
  MessageSquare,
  Mail,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen } from '../../components/ui';
import type { AdminStats, ContactMessage, PaginatedResponse } from '../../types';

export function AdminOverviewPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get<{ stats: AdminStats }>('/admin/overview'),
      api.get<PaginatedResponse<ContactMessage>>('/admin/contact-messages?limit=5'),
    ])
      .then(([overviewRes, msgRes]) => {
        setStats(overviewRes.stats);
        setMessages(msgRes.items);
      })
      .catch((err) => setError((err as Error).message || 'Failed to load admin overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingScreen label="Loading operations overview..." />;
  if (error) return <Alert variant="error">{error}</Alert>;
  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Operations Overview
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {user?.role === 'super_admin'
              ? 'Full administrative visibility and platform control.'
              : 'Read-only monitoring across users, investments, withdrawals, and active support tickets.'}
          </p>
        </div>
        {user?.role === 'admin' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 px-3 py-1 text-xs font-medium text-cyan-300 self-start">
            Read-Only Admin + Support Replies
          </span>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Investors',
            value: String(stats.total_users),
            sub: `${stats.suspended_users} suspended`,
            icon: Users,
            to: '/admin/users',
          },
          {
            label: 'Invested Volume',
            value: formatCurrency(stats.total_invested_volume),
            sub: `${stats.active_investments} active / ${stats.total_investments} total`,
            icon: TrendingUp,
            to: '/admin/investments',
          },
          {
            label: 'Pending Withdrawals',
            value: String(stats.pending_withdrawals),
            sub: `Paid: ${formatCurrency(stats.paid_withdrawals_total)}`,
            icon: ArrowUpRightFromCircle,
            to: '/admin/withdrawals',
          },
          {
            label: 'Open Support Tickets',
            value: String(stats.open_tickets),
            sub: `${stats.contact_messages} contact inquiries`,
            icon: MessageSquare,
            to: '/admin/tickets',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} to={item.to} className="block">
              <GlassCard hover className="p-5 h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-slate-400">
                    {item.label}
                  </span>
                  <Icon className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 font-display text-2xl font-bold text-white">{item.value}</p>
                <p className="mt-1 text-xs text-slate-400">{item.sub}</p>
              </GlassCard>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/admin/tickets" className="glass-panel-hover p-5 flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">Support Tickets</p>
            <p className="text-xs text-slate-400">Reply to users &amp; update ticket status</p>
          </div>
        </Link>

        <Link to="/admin/investments" className="glass-panel-hover p-5 flex items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">Investments Ledger</p>
            <p className="text-xs text-slate-400">Inspect deposits, ROI &amp; maturity dates</p>
          </div>
        </Link>

        {user?.role === 'super_admin' ? (
          <Link to="/admin/data-manager" className="glass-panel-hover p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-white text-sm">Super Admin Data Manager</p>
              <p className="text-xs text-slate-400">Whitelisted CRUD across all tables</p>
            </div>
          </Link>
        ) : (
          <Link to="/admin/withdrawals" className="glass-panel-hover p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
              <ArrowUpRightFromCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-white text-sm">Withdrawal Queue</p>
              <p className="text-xs text-slate-400">View payout requests and statuses</p>
            </div>
          </Link>
        )}
      </div>

      {/* Recent Contact Messages */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
          <Mail className="h-4 w-4 text-emerald-400" />
          <h3 className="font-display text-lg font-semibold text-white">Recent Contact Messages</h3>
        </div>
        {messages.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">No contact messages received yet.</p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {messages.map((m) => (
              <div key={m.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-white">
                    {m.name} <span className="text-slate-400 font-normal">({m.email})</span>
                  </p>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">{m.message}</p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  {formatDateTime(m.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
