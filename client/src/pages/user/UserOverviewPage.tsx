import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingUp,
  Clock,
  CheckCircle2,
  User as UserIcon,
  ArrowRight,
  Briefcase,
} from 'lucide-react';
import { api } from '../../api/client';
import { formatCurrency, formatDate } from '../../utils/format';
import { Alert, EmptyState, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { UserOverview } from '../../types';

export function UserOverviewPage() {
  const [data, setData] = useState<UserOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<UserOverview>('/user/overview')
      .then(setData)
      .catch((err) => setError((err as Error).message || 'Failed to load dashboard overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingScreen label="Loading your portfolio..." />;
  if (error) return <Alert variant="error">{error}</Alert>;
  if (!data) return null;

  const { user, summary, investments } = data;
  const userCurrency = user.currency || 'USD';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Welcome, {user.name}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Personal profile overview and live investment portfolio tracker.
          </p>
        </div>
        <Link to="/dashboard/invest" className="btn-primary self-start sm:self-auto">
          New Investment <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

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
          <Link to="/dashboard/settings" className="text-xs font-medium text-emerald-300 hover:underline">
            Edit Profile
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          {[
            { label: 'Full Name', value: user.name },
            { label: 'Username', value: `@${user.username}` },
            { label: 'Email Address', value: user.email },
            { label: 'Phone', value: user.phone || 'Not provided' },
            { label: 'Address', value: user.address || 'Not provided' },
            { label: 'Member Since', value: formatDate(user.created_at) },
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
        <div className="px-6 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">Investment Portfolio</h3>
            <p className="text-xs text-slate-400">
              Days left until withdrawal eligibility are calculated dynamically in real time.
            </p>
          </div>
          {summary.matured_ready_count > 0 && (
            <Link to="/dashboard/withdrawals" className="text-xs font-semibold text-emerald-300 hover:underline">
              {summary.matured_ready_count} matured position(s) ready to withdraw →
            </Link>
          )}
        </div>

        {investments.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title="No investments yet"
            description="Choose an investment package to begin tracking returns and maturity countdowns."
            action={
              <Link to="/dashboard/invest" className="btn-primary">
                Browse Packages
              </Link>
            }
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
    </div>
  );
}
