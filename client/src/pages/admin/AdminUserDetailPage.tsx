import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRightFromCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  ShieldAlert,
  TrendingUp,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { api } from '../../api/client';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/format';
import { Alert, EmptyState, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { UserOverview } from '../../types';

export function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<UserOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError('');
    api
      .get<UserOverview>(`/super-admin/users/${id}/overview`)
      .then(setData)
      .catch((err) => setError((err as Error).message || 'Failed to load user dashboard.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingScreen label="Loading user dashboard..." />;

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/admin/users" className="btn-secondary inline-flex items-center gap-2 text-xs">
          <ArrowLeft className="h-4 w-4" /> Back to Users Directory
        </Link>
        <Alert variant="error">{error}</Alert>
      </div>
    );
  }

  if (!data) return null;

  const { user, summary, investments, withdrawals } = data;
  const userCurrency = user.currency || 'USD';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Users Directory
          </Link>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {user.name}
          </h2>
          <p className="text-sm text-slate-400">
            Super Admin view of this user&apos;s dashboard · Display currency:{' '}
            <span className="font-semibold text-emerald-300">{userCurrency}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <StatusBadge status={user.role} />
          <StatusBadge status={user.is_suspended ? 'suspended' : 'active'} />
        </div>
      </div>

      {/* Suspension Banner (mirrors user view) */}
      {user.is_suspended && (
        <Alert variant="error">
          <div className="flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">This account is currently suspended</p>
              {user.suspension_reason && (
                <p className="text-xs opacity-90 mt-0.5">Reason: {user.suspension_reason}</p>
              )}
            </div>
          </div>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Deposited',
            value: formatCurrency(summary.total_deposited, userCurrency),
            icon: Wallet,
            color: 'text-emerald-300',
          },
          {
            label: 'Expected Return',
            value: formatCurrency(summary.total_expected_return, userCurrency),
            icon: TrendingUp,
            color: 'text-cyan-300',
          },
          {
            label: 'Active Positions',
            value: String(summary.active_investments),
            icon: Clock,
            color: 'text-amber-300',
          },
          {
            label: 'Paid Withdrawals',
            value: formatCurrency(summary.total_paid_withdrawals, userCurrency),
            icon: CheckCircle2,
            color: 'text-emerald-300',
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <GlassCard key={kpi.label} className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400">{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <p className="mt-2.5 font-display text-2xl font-bold text-white">{kpi.value}</p>
            </GlassCard>
          );
        })}
      </div>

      {/* Personal Info Card */}
      <GlassCard>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-emerald-400" />
            Personal Information
          </h3>
          <span className="text-xs text-slate-400">Open tickets: {summary.open_tickets}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          {[
            { label: 'Full Name', value: user.name },
            { label: 'Username', value: `@${user.username}` },
            { label: 'Email Address', value: user.email },
            { label: 'Phone', value: user.phone || 'Not provided' },
            { label: 'Address', value: user.address || 'Not provided' },
            { label: 'Currency', value: userCurrency },
            { label: 'Member Since', value: formatDate(user.created_at) },
            { label: 'Password Reset Required', value: user.must_change_password ? 'Yes' : 'No' },
          ].map((field) => (
            <div key={field.label} className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">{field.label}</p>
              <p className="mt-1 text-slate-100 font-medium break-words">{field.value}</p>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Portfolio Table */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h3 className="font-display text-lg font-semibold text-white">Investment Portfolio</h3>
          <p className="text-xs text-slate-400">
            Days left until maturity are calculated dynamically in real time. Amounts shown in {userCurrency}.
          </p>
        </div>

        {investments.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title="No investments yet"
            description="This user has not created any investment positions."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Package</th>
                  <th className="px-5 py-3.5">Initial Deposit</th>
                  <th className="px-5 py-3.5">ROI %</th>
                  <th className="px-5 py-3.5">Expected Return</th>
                  <th className="px-5 py-3.5">Start Date</th>
                  <th className="px-5 py-3.5">End Date</th>
                  <th className="px-5 py-3.5">Days Left</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {investments.map((inv) => (
                  <tr key={inv.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-4 font-semibold text-white">{inv.package_name}</td>
                    <td className="px-5 py-4 text-slate-200">
                      {formatCurrency(inv.initial_deposit, userCurrency)}
                    </td>
                    <td className="px-5 py-4 text-emerald-300 font-medium">
                      {Number(inv.roi_percent).toFixed(2)}%
                    </td>
                    <td className="px-5 py-4 font-semibold text-cyan-300">
                      {formatCurrency(inv.expected_return, userCurrency)}
                    </td>
                    <td className="px-5 py-4 text-slate-400 whitespace-nowrap">
                      {formatDate(inv.start_date)}
                    </td>
                    <td className="px-5 py-4 text-slate-400 whitespace-nowrap">
                      {formatDate(inv.end_date)}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {inv.is_matured ? (
                        <span className="text-emerald-300 font-semibold">Matured</span>
                      ) : (
                        <span className="text-amber-300 font-medium">{inv.days_left} day(s)</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={inv.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Withdrawal History Table */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10">
          <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
            <ArrowUpRightFromCircle className="h-4 w-4 text-emerald-400" />
            Withdrawal History
          </h3>
        </div>
        {withdrawals.length === 0 ? (
          <EmptyState
            title="No withdrawal requests"
            description="This user has not submitted any withdrawal requests yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Bank Details</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Admin Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {withdrawals.map((wd) => (
                  <tr key={wd.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-4 font-semibold text-white whitespace-nowrap">
                      {formatCurrency(wd.amount, userCurrency)}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      <p className="font-medium text-white">{wd.bank_name}</p>
                      <p className="text-slate-400">
                        {wd.account_name} · {wd.account_number}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={wd.status} />
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(wd.created_at)}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300 max-w-[220px]">
                      {wd.admin_note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
