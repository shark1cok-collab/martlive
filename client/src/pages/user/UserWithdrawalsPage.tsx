import React, { useEffect, useState } from 'react';
import { ArrowUpRightFromCircle, Lock, Clock } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { Alert, EmptyState, GlassCard, LoadingScreen, StatusBadge } from '../../components/ui';
import type { Investment, WithdrawalRequest } from '../../types';

export function UserWithdrawalsPage() {
  const { user } = useAuth();
  const userCurrency = user?.currency || 'USD';
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [investmentId, setInvestmentId] = useState('');
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState(user?.name || '');
  const [accountNumber, setAccountNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invRes, wdRes] = await Promise.all([
        api.get<{ investments: Investment[] }>('/user/investments'),
        api.get<{ withdrawals: WithdrawalRequest[] }>('/user/withdrawals'),
      ]);
      setInvestments(invRes.investments);
      setWithdrawals(wdRes.withdrawals);
    } catch (err) {
      setError((err as Error).message || 'Failed to load withdrawal data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const eligibleInvestments = investments.filter(
    (inv) => inv.status !== 'cancelled' && !inv.has_active_withdrawal
  );
  const selectedInv = eligibleInvestments.find((i) => i.id === investmentId);

  const handleSelectInvestment = (id: string) => {
    setInvestmentId(id);
    const found = eligibleInvestments.find((i) => i.id === id);
    if (found) setAmount(found.expected_return);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.is_suspended) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.post<{ message: string }>('/user/withdrawals', {
        investment_id: investmentId,
        amount,
        bank_name: bankName,
        account_name: accountName,
        account_number: accountNumber,
      });
      setSuccess(res.message);
      setInvestmentId('');
      setAmount('');
      setBankName('');
      setAccountNumber('');
      await loadData();
    } catch (err) {
      setError((err as Error).message || 'Withdrawal request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading withdrawal records..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Withdrawals</h2>
        <p className="text-sm text-slate-400 mt-1">
          Request bank payouts from your investment portfolio and monitor review statuses.
        </p>
      </div>

      {success && <Alert variant="success">{success}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Request Form */}
        <GlassCard className="lg:col-span-5">
          <h3 className="font-display text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <ArrowUpRightFromCircle className="h-5 w-5 text-emerald-400" />
            Request Withdrawal
          </h3>

          {user?.is_suspended ? (
            <Alert variant="error">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Lock className="h-4 w-4" /> Withdrawals are blocked while your account is suspended.
              </span>
            </Alert>
          ) : eligibleInvestments.length === 0 ? (
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-5 text-center space-y-2">
              <Clock className="h-6 w-6 text-amber-300 mx-auto" />
              <p className="text-sm font-medium text-white">No Eligible Investments Available</p>
              <p className="text-xs text-slate-400">
                You need an active or matured investment without an existing pending, approved, or
                paid withdrawal request to submit a new payout request.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Investment Portfolio
                </label>
                <select
                  required
                  value={investmentId}
                  onChange={(e) => handleSelectInvestment(e.target.value)}
                  className="glass-input"
                >
                  <option value="">Select an investment position...</option>
                  {eligibleInvestments.map((inv) => (
                    <option key={inv.id} value={inv.id} className="bg-slate-900">
                      {inv.package_name} ({inv.is_matured ? 'Matured' : `${inv.days_left}d left`}) — {formatCurrency(inv.expected_return, userCurrency)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Withdrawal Amount ({userCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  max={selectedInv?.expected_return}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="glass-input"
                  placeholder="0.00"
                />
                {selectedInv && (
                  <p className="text-[11px] text-emerald-300 mt-1">
                    Max available return: {formatCurrency(selectedInv.expected_return, userCurrency)}
                    {!selectedInv.is_matured && (
                      <span className="text-amber-300"> · Early withdrawal ({selectedInv.days_left} day(s) before maturity)</span>
                    )}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Bank Name</label>
                <input
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="glass-input"
                  placeholder="e.g. Chase Bank"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="glass-input"
                  placeholder="Must match registered legal name"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Account Number / IBAN
                </label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="glass-input"
                  placeholder="Account number"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? 'Submitting Request...' : 'Submit Withdrawal Request'}
              </button>
            </form>
          )}
        </GlassCard>

        {/* History Table */}
        <GlassCard className="lg:col-span-7 p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10">
            <h3 className="font-display text-lg font-semibold text-white">Withdrawal History</h3>
          </div>
          {withdrawals.length === 0 ? (
            <EmptyState
              title="No withdrawal requests"
              description="Your submitted withdrawal requests and payout notes will appear here."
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
                        <p className="text-slate-400">{wd.account_name} · {wd.account_number}</p>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={wd.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                        {formatDateTime(wd.created_at)}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300 max-w-[200px]">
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
    </div>
  );
}
