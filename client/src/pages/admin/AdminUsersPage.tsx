import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Search, ShieldBan, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, Modal, StatusBadge } from '../../components/ui';
import type { PaginatedResponse, User } from '../../types';

export function AdminUsersPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'super_admin';

  const [items, setItems] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Suspension modal (super_admin only)
  const [targetUser, setTargetUser] = useState<User | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = async (p = page, q = search) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse<User>>(
        `/admin/users?page=${p}&limit=20&search=${encodeURIComponent(q)}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers(page, search);
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadUsers(1, search);
  };

  const handleToggleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUser) return;
    setSaving(true);
    setError('');
    try {
      const nextSuspended = !targetUser.is_suspended;
      const res = await api.patch<{ user: User }>(`/super-admin/users/${targetUser.id}/suspend`, {
        is_suspended: nextSuspended,
        suspension_reason: nextSuspended ? reason : null,
      });
      setItems((prev) => prev.map((u) => (u.id === targetUser.id ? res.user : u)));
      setTargetUser(null);
      setReason('');
    } catch (err) {
      setError((err as Error).message || 'Failed to update suspension status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Users Directory</h2>
          <p className="text-sm text-slate-400 mt-1">
            {isSuperAdmin
              ? 'Click any user to view their full dashboard in their currency, or manage suspensions.'
              : 'Read-only directory of registered platform users.'}
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input pl-9 w-64"
              placeholder="Search name, email, phone..."
            />
          </div>
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <GlassCard className="p-0 overflow-hidden">
        {loading ? (
          <LoadingScreen label="Loading users..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Phone / Address</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Joined</th>
                    {isSuperAdmin && <th className="px-5 py-3.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((u) => (
                    <tr
                      key={u.id}
                      onClick={() => {
                        if (isSuperAdmin) navigate(`/admin/users/${u.id}`);
                      }}
                      className={
                        isSuperAdmin
                          ? 'hover:bg-white/[0.06] cursor-pointer transition-colors'
                          : 'hover:bg-white/[0.03]'
                      }
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-white">{u.name}</p>
                        <p className="text-xs text-slate-400">
                          {u.email} · @{u.username}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300 max-w-[240px]">
                        <p>{u.phone || '—'}</p>
                        <p className="text-slate-400 truncate">{u.address || '—'}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={u.role} />
                      </td>
                      <td className="px-5 py-4">
                        {u.is_suspended ? (
                          <div>
                            <StatusBadge status="suspended" />
                            {u.suspension_reason && (
                              <p className="text-[11px] text-rose-300/80 mt-1 max-w-[200px] truncate">
                                {u.suspension_reason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <StatusBadge status="active" />
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                        {formatDate(u.created_at)}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/admin/users/${u.id}`);
                              }}
                              className="btn-secondary py-1.5 px-3 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" /> View
                            </button>
                            {u.id !== currentUser?.id && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTargetUser(u);
                                  setReason(u.suspension_reason || '');
                                }}
                                className={u.is_suspended ? 'btn-secondary py-1.5 px-3 text-xs' : 'btn-danger py-1.5 px-3 text-xs'}
                              >
                                {u.is_suspended ? (
                                  <>
                                    <ShieldCheck className="h-3.5 w-3.5" /> Unsuspend
                                  </>
                                ) : (
                                  <>
                                    <ShieldBan className="h-3.5 w-3.5" /> Suspend
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing {items.length} of {total} users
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

      {/* Suspend / Unsuspend Modal */}
      <Modal
        open={Boolean(targetUser)}
        onClose={() => setTargetUser(null)}
        title={targetUser?.is_suspended ? 'Unsuspend User Account' : 'Suspend User Account'}
      >
        {targetUser && (
          <form onSubmit={handleToggleSuspend} className="space-y-4">
            <p className="text-sm text-slate-300">
              Target user: <strong className="text-white">{targetUser.name}</strong> ({targetUser.email})
            </p>
            {!targetUser.is_suspended ? (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Suspension Reason (displayed prominently to the user)
                </label>
                <textarea
                  required
                  minLength={3}
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="glass-input"
                  placeholder="Explain why this account is being suspended..."
                />
              </div>
            ) : (
              <Alert variant="info">
                Reinstating this account will restore investing and withdrawal access immediately.
              </Alert>
            )}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setTargetUser(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={targetUser.is_suspended ? 'btn-primary' : 'btn-danger'}
              >
                {saving
                  ? 'Saving...'
                  : targetUser.is_suspended
                    ? 'Confirm Unsuspend'
                    : 'Confirm Suspension'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
