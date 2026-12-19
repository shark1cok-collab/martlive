import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, Modal, StatusBadge } from '../../components/ui';
import type { PaginatedResponse, WithdrawalRequest, WithdrawalStatus } from '../../types';

export function AdminWithdrawalsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [items, setItems] = useState<WithdrawalRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Super Admin process modal
  const [editing, setEditing] = useState<WithdrawalRequest | null>(null);
  const [nextStatus, setNextStatus] = useState<WithdrawalStatus>('approved');
  const [adminNote, setAdminNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadWithdrawals = async (p = page, q = search, st = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse<WithdrawalRequest>>(
        `/admin/withdrawals?page=${p}&limit=20&search=${encodeURIComponent(q)}&status=${encodeURIComponent(st)}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load withdrawal requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWithdrawals(page, search, statusFilter);
  }, [page, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadWithdrawals(1, search, statusFilter);
  };

  const handleSaveProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.patch<{ withdrawal: WithdrawalRequest }>(
        `/super-admin/withdrawals/${editing.id}`,
        { status: nextStatus, admin_note: adminNote }
      );
      setItems((prev) =>
        prev.map((w) =>
          w.id === editing.id
            ? { ...w, status: res.withdrawal.status, admin_note: res.withdrawal.admin_note, processed_at: res.withdrawal.processed_at }
            : w
        )
      );
      setEditing(null);
    } catch (err) {
      setError((err as Error).message || 'Failed to update withdrawal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Withdrawal Requests
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {isSuperAdmin
              ? 'Approve, reject, or mark matured withdrawal requests as paid.'
              : 'Read-only view of investor withdrawal requests and payout statuses.'}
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
            <option value="approved" className="bg-slate-900">Approved</option>
            <option value="paid" className="bg-slate-900">Paid</option>
            <option value="rejected" className="bg-slate-900">Rejected</option>
          </select>
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input pl-9 w-56"
              placeholder="Investor or bank..."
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
          <LoadingScreen label="Loading withdrawal requests..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3.5">Investor</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Bank Destination</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Requested</th>
                    <th className="px-5 py-3.5">Note</th>
                    {isSuperAdmin && <th className="px-5 py-3.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((w) => (
                    <tr key={w.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-white">{w.user_name}</p>
                        <p className="text-xs text-slate-400">{w.user_email}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-emerald-300 whitespace-nowrap">
                        {formatCurrency(w.amount)}
                      </td>
                      <td className="px-5 py-4 text-xs">
                        <p className="font-medium text-white">{w.bank_name}</p>
                        <p className="text-slate-400">
                          {w.account_name} · {w.account_number}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={w.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                        {formatDateTime(w.created_at)}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300 max-w-[180px] truncate">
                        {w.admin_note || '—'}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(w);
                              setNextStatus(w.status);
                              setAdminNote(w.admin_note || '');
                            }}
                            className="btn-secondary py-1.5 px-3 text-xs"
                          >
                            Process
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing {items.length} of {total} requests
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

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Process Withdrawal Request"
      >
        {editing && (
          <form onSubmit={handleSaveProcess} className="space-y-4">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 text-sm space-y-1">
              <p className="text-white font-semibold">
                {editing.user_name} — {formatCurrency(editing.amount)}
              </p>
              <p className="text-xs text-slate-400">
                {editing.bank_name} · {editing.account_name} · {editing.account_number}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as WithdrawalStatus)}
                className="glass-input"
              >
                <option value="pending" className="bg-slate-900">pending</option>
                <option value="approved" className="bg-slate-900">approved</option>
                <option value="paid" className="bg-slate-900">paid</option>
                <option value="rejected" className="bg-slate-900">rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Admin Note (visible to investor)
              </label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="glass-input"
                placeholder="Optional payout reference or rejection reason..."
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Updating...' : 'Save Decision'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
