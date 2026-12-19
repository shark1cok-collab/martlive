import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus, Send } from 'lucide-react';
import { api } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import { Alert, EmptyState, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { SupportTicket } from '../../types';

export function UserSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create form
  const [showNew, setShowNew] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);

  // Reply form
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const loadTickets = async () => {
    try {
      const res = await api.get<{ tickets: SupportTicket[] }>('/user/tickets');
      setTickets(res.tickets);
      if (!selectedId && res.tickets.length > 0) {
        setSelectedId(res.tickets[0].id);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not load tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets();
  }, []);

  const selectedTicket = tickets.find((t) => t.id === selectedId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await api.post<{ ticket: SupportTicket }>('/user/tickets', { subject, message });
      setTickets((prev) => [res.ticket, ...prev]);
      setSelectedId(res.ticket.id);
      setSubject('');
      setMessage('');
      setShowNew(false);
    } catch (err) {
      setError((err as Error).message || 'Failed to create ticket.');
    } finally {
      setCreating(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setError('');
    setReplying(true);
    try {
      const res = await api.post<{ reply: SupportTicket['replies'][number] }>(
        `/user/tickets/${selectedTicket.id}/replies`,
        { message: replyText }
      );
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id ? { ...t, replies: [...t.replies, res.reply] } : t
        )
      );
      setReplyText('');
    } catch (err) {
      setError((err as Error).message || 'Failed to send reply.');
    } finally {
      setReplying(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading support tickets..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Support Desk</h2>
          <p className="text-sm text-slate-400 mt-1">
            Open tickets and communicate directly with our operations team.
          </p>
        </div>
        <button type="button" onClick={() => setShowNew((v) => !v)} className="btn-primary self-start">
          <Plus className="h-4 w-4" />
          New Ticket
        </button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {showNew && (
        <GlassCard>
          <h3 className="font-display text-lg font-semibold text-white mb-4">
            Create Support Ticket
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <input
              type="text"
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="glass-input"
              placeholder="Subject (e.g. Question about withdrawal review)"
            />
            <textarea
              required
              minLength={5}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="glass-input"
              placeholder="Describe your request in detail..."
            />
            <div className="flex gap-3">
              <button type="submit" disabled={creating} className="btn-primary">
                {creating ? 'Creating...' : 'Submit Ticket'}
              </button>
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {tickets.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No support tickets yet"
            description="Click 'New Ticket' anytime you need help with your account, investments, or payouts."
          />
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ticket list */}
          <div className="lg:col-span-4 space-y-2.5">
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
                <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{t.message}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  {t.replies.length} reply(ies) · {formatDateTime(t.updated_at)}
                </p>
              </button>
            ))}
          </div>

          {/* Conversation thread */}
          <GlassCard className="lg:col-span-8">
            {selectedTicket ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {selectedTicket.subject}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Opened {formatDateTime(selectedTicket.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={selectedTicket.status} />
                </div>

                {/* Original message */}
                <div className="rounded-xl bg-white/[0.05] border border-white/10 p-4">
                  <p className="text-xs font-semibold text-emerald-300 mb-1">You</p>
                  <p className="text-sm text-slate-200 whitespace-pre-wrap">{selectedTicket.message}</p>
                </div>

                {/* Replies */}
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {selectedTicket.replies.map((r) => {
                    const isStaff = r.sender_role === 'admin' || r.sender_role === 'super_admin';
                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-4 ${
                          isStaff
                            ? 'bg-cyan-500/10 border-cyan-400/25 ml-0 sm:mr-10'
                            : 'bg-white/[0.04] border-white/10 sm:ml-10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-white">
                            {isStaff ? `${r.sender_name} (Support)` : 'You'}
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

                {selectedTicket.status !== 'closed' ? (
                  <form onSubmit={handleReply} className="pt-2 border-t border-white/10 flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="glass-input flex-1"
                      placeholder="Write a reply..."
                    />
                    <button type="submit" disabled={replying} className="btn-primary shrink-0">
                      <Send className="h-4 w-4" />
                      {replying ? 'Sending...' : 'Reply'}
                    </button>
                  </form>
                ) : (
                  <Alert variant="info">This ticket is closed and no longer accepts replies.</Alert>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">Select a ticket to view messages.</p>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
