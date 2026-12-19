import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { Investment, InvestmentStatus, PaginatedResponse } from '../../types';

export function AdminInvestmentsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [items, setItems] = useState<Investment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInvestments = async (p = page, q = search, st = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse<Investment>>(
        `/admin/investments?page=${p}&limit=20&search=${encodeURIComponent(q)}&status=${encodeURIComponent(st)}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load investments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInvestments(page, search, statusFilter);
  }, [page, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadInvestments(1, search, statusFilter);
  };

  const handleStatusChange = async (id: string, status: InvestmentStatus) => {
    try {
      await api.patch(`/super-admin/investments/${id}/status`, { status });
      setItems((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status } : inv)));
    } catch (err) {
      setError((err as Error).message || 'Failed to update investment status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Investments</h2>
          <p className="text-sm text-slate-400 mt-1">
            {isSuperAdmin
              ? 'Monitor all investor allocations and update lifecycle statuses.'
              : 'Read-only view of all investor allocations and maturity countdowns.'}
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="glass-input w-36"
          >
            <option value="" className="bg-slate-900">All Statuses</option>
            <option value="pending" className="bg-slate-900">Pending</option>
            <option value="active" className="bg-slate-900">Active</option>
            <option value="completed" className="bg-slate-900">Completed</option>
            <option value="cancelled" className="bg-slate-900">Cancelled</option>
          </select>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input pl-9 w-56"
              placeholder="Investor or package..."
            />
          </div>
          <button type="submit" className="btn-secondary">
            Filter
          </button>
        </form>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <GlassCard className="p-0 overflow-hidden">
        {loading ? (
          <LoadingScreen label="Loading investments..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3.5">Investor</th>
                    <th className="px-5 py-3.5">Package</th>
                    <th className="px-5 py-3.5">Deposit</th>
                    <th className="px-5 py-3.5">Expected Return</th>
                    <th className="px-5 py-3.5">Dates</th>
                    <th className="px-5 py-3.5">Days Left</th>
                    <th className="px-5 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((inv) => (
                    <tr key={inv.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-white">{inv.user_name}</p>
                        <p className="text-xs text-slate-400">{inv.user_email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-white">{inv.package_name}</p>
                        <p className="text-xs text-emerald-300">
                          {Number(inv.roi_percent).toFixed(2)}% ROI
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-200 whitespace-nowrap">
                        {formatCurrency(inv.initial_deposit)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-cyan-300 whitespace-nowrap">
                        {formatCurrency(inv.expected_return)}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                        <p>{formatDate(inv.start_date)}</p>
                        <p>→ {formatDate(inv.end_date)}</p>
                      </td>
                      <td className="px-5 py-4 text-xs whitespace-nowrap">
                        {inv.is_matured ? (
                          <span className="text-emerald-300 font-semibold">Matured</span>
                        ) : (
                          <span className="text-amber-300">{inv.days_left}d</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {isSuperAdmin ? (
                          <select
                            value={inv.status}
                            onChange={(e) =>
                              void handleStatusChange(inv.id, e.target.value as InvestmentStatus)
                            }
                            className="glass-input py-1.5 px-2.5 text-xs w-32"
                          >
                            <option value="pending" className="bg-slate-900">pending</option>
                            <option value="active" className="bg-slate-900">active</option>
                            <option value="completed" className="bg-slate-900">completed</option>
                            <option value="cancelled" className="bg-slate-900">cancelled</option>
                          </select>
                        ) : (
                          <StatusBadge status={inv.status} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing {items.length} of {total} investments
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 20 >= total}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
