import React, { useEffect, useState } from 'react';
import { FileSearch, Search } from 'lucide-react';
import { api } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen } from '../../components/ui';
import type { AuditLog, PaginatedResponse } from '../../types';

export function SuperAdminAuditPage() {
  const [items, setItems] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = async (p = page, q = search) => {
    setLoading(true);
    try {
      const res = await api.get<PaginatedResponse<AuditLog>>(
        `/super-admin/audit-logs?page=${p}&limit=25&search=${encodeURIComponent(q)}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs(page, search);
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadLogs(1, search);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <FileSearch className="h-6 w-6 text-cyan-300" />
            Audit Logs
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Immutable log of administrative and super-admin actions across the platform.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="glass-input pl-9 w-56"
              placeholder="Action, table, actor..."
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
          <LoadingScreen label="Loading audit trail..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.03] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3.5">Timestamp</th>
                    <th className="px-4 py-3.5">Actor</th>
                    <th className="px-4 py-3.5">Action</th>
                    <th className="px-4 py-3.5">Table / Record</th>
                    <th className="px-4 py-3.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{log.actor_name || 'System'}</p>
                        <p className="text-slate-400">{log.actor_email || '—'}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-emerald-300">{log.action}</td>
                      <td className="px-4 py-3 text-slate-300">
                        <span className="font-semibold">{log.table_name}</span>
                        {log.record_id && (
                          <p className="text-[11px] text-slate-500 font-mono truncate max-w-[160px]">
                            {log.record_id}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-400 max-w-xs truncate font-mono">
                        {log.details ? JSON.stringify(log.details) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing {items.length} of {total} events
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary py-1 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 25 >= total}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1 px-3 text-xs"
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
