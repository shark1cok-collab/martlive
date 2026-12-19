import React, { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { api } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import { Alert, EmptyState, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { SupportTicket, TicketStatus } from '../../types';

export function AdminTicketsPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const loadTickets = async (st = statusFilter) => {
    setLoading(true);
    try {
      const res = await api.get<{ items: SupportTicket[] }>(
        `/admin/tickets?status=${encodeURIComponent(st)}`
      );
      setTickets(res.items);
      if (res.items.length > 0 && !res.items.some((t) => t.id === selectedId)) {
        setSelectedId(res.items[0].id);
      }
    } catch (err) {
      setError((err as Error).message || 'Failed to load tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets(statusFilter);
  }, [statusFilter]);

  const selectedTicket = tickets.find((t) => t.id === selectedId) || null;

  const handleStatusChange = async (ticketId: string, status: TicketStatus) => {
    setError('');
    try {
      await api.patch(`/admin/tickets/${ticketId}/status`, { status });
      setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)));
    } catch (err) {
      setError((err as Error).message || 'Failed to update ticket status.');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setReplying(true);
    setError('');
    try {
      const res = await api.post<{ reply: SupportTicket['replies'][number] }>(
        `/admin/tickets/${selectedTicket.id}/replies`,
        { message: replyText }
      );
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id
            ? {
                ...t,
                status: t.status === 'open' ? 'in_progress' : t.status,
                replies: [...t.replies, res.reply],
              }
            : t
        )
      );
      setReplyText('');
    } catch (err) {
      setError((err as Error).message || 'Failed to send reply.');
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Support Tickets
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Respond to investor inquiries and update ticket resolution statuses.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="glass-input w-44"
        >
          <option value="" className="bg-slate-900">All Statuses</option>
          <option value="open" className="bg-slate-900">Open</option>
          <option value="in_progress" className="bg-slate-900">In Progress</option>
          <option value="resolved" className="bg-slate-900">Resolved</option>
          <option value="closed" className="bg-slate-900">Closed</option>
        </select>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingScreen label="Loading support tickets..." />
      ) : tickets.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No tickets found"
            description="No support tickets match the current filter."
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5 max-h-[70vh] overflow-y-auto pr-1">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left glass-panel p-4 transition-all ${
                  selectedId === t.id
                    ? 'border-emerald-400/50 bg-emerald-500/10'
                    : 'hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-white line-clamp-1">{t.subject}</p>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-xs text-emerald-300/80 mt-1">
                  {t.user_name} ({t.user_email})
                </p>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {t.replies.length} reply(ies) · {formatDateTime(t.updated_at)}
                </p>
              </button>
            ))}
          </div>

          <GlassCard className="lg:col-span-8">
            {selectedTicket ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {selectedTicket.subject}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      From {selectedTicket.user_name} ({selectedTicket.user_email}) ·{' '}
                      {formatDateTime(selectedTicket.created_at)}
                    </p>
                  </div>

                  <select
                    value={selectedTicket.status}
                    onChange={(e) =>
                      void handleStatusChange(selectedTicket.id, e.target.value as TicketStatus)
                    }
                    className="glass-input py-1.5 px-3 text-xs w-36"
                  >
                    <option value="open" className="bg-slate-900">open</option>
                    <option value="in_progress" className="bg-slate-900">in_progress</option>
                    <option value="resolved" className="bg-slate-900">resolved</option>
                    <option value="closed" className="bg-slate-900">closed</option>
                  </select>
                </div>

                <div className="rounded-xl bg-white/[0.05] border border-white/10 p-4">
                  <p className="text-xs font-semibold text-emerald-300 mb-1">
                    {selectedTicket.user_name}
                  </p>
                  <p className="text-sm text-slate-200 whitespace-pre-wrap">
                    {selectedTicket.message}
                  </p>
                </div>

                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {selectedTicket.replies.map((r) => {
                    const isStaff = r.sender_role === 'admin' || r.sender_role === 'super_admin';
                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-4 ${
                          isStaff
                            ? 'bg-cyan-500/10 border-cyan-400/25 sm:ml-8'
                            : 'bg-white/[0.04] border-white/10 sm:mr-8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-white">
                            {r.sender_name} {isStaff ? `(${r.sender_role})` : ''}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(r.created_at)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-200 whitespace-pre-wrap">{r.message}</p>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleReply} className="pt-2 border-t border-white/10 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="glass-input flex-1"
                    placeholder="Write an official support reply..."
                  />
                  <button type="submit" disabled={replying} className="btn-primary shrink-0">
                    <Send className="h-4 w-4" />
                    {replying ? 'Sending...' : 'Send Reply'}
                  </button>
                </form>
              </div>
            ) : null}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
