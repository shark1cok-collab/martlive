import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TrendingUp, Clock, CheckCircle2, Lock } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { calculatePreviewReturn, formatCurrency } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen } from '../../components/ui';
import type { InvestmentPackage } from '../../types';

export function UserInvestPage() {
  const { user } = useAuth();
  const userCurrency = user?.currency || 'USD';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedId = searchParams.get('package') || '';

  const [packages, setPackages] = useState<InvestmentPackage[]>([]);
  const [selectedId, setSelectedId] = useState(preselectedId);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    api
      .get<{ packages: InvestmentPackage[] }>('/public/packages')
      .then((res) => {
        setPackages(res.packages);
        if (preselectedId && res.packages.some((p) => p.id === preselectedId)) {
          setSelectedId(preselectedId);
        } else if (res.packages.length > 0 && !selectedId) {
          setSelectedId(res.packages[0].id);
        }
      })
      .catch((err) => setError((err as Error).message || 'Could not load packages.'))
      .finally(() => setLoading(false));
  }, [preselectedId]);

  const selectedPkg = packages.find((p) => p.id === selectedId);
  const amountNum = Number(amount);
  const minNum = selectedPkg ? Number(selectedPkg.min_amount) : 0;
  const maxNum = selectedPkg ? Number(selectedPkg.max_amount) : 0;
  const isAmountValid = Boolean(
    selectedPkg && amount && !Number.isNaN(amountNum) && amountNum >= minNum && amountNum <= maxNum
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg || user?.is_suspended) return;
    setError('');
    setSuccess('');

    if (!isAmountValid) {
      setError(
        `Please enter an amount between ${formatCurrency(minNum, userCurrency)} and ${formatCurrency(maxNum, userCurrency)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ message: string }>('/user/investments', {
        package_id: selectedPkg.id,
        amount,
      });
      setSuccess(res.message);
      setAmount('');
      setTimeout(() => navigate('/dashboard'), 1200);
    } catch (err) {
      setError((err as Error).message || 'Investment creation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading investment packages..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
          Invest in a Package
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Select a tier, enter your capital allocation, and review your projected maturity return.
        </p>
      </div>

      {success && <Alert variant="success">{success}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Package selector cards */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {packages.map((pkg) => {
            const isSelected = pkg.id === selectedId;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => {
                  setSelectedId(pkg.id);
                  setError('');
                }}
                className={`text-left glass-panel p-5 transition-all ${
                  isSelected
                    ? 'border-emerald-400/60 bg-emerald-500/10 shadow-glow-emerald'
                    : 'hover:bg-white/[0.07] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-white">{pkg.name}</h3>
                  {isSelected && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                </div>
                <p className="mt-1 text-xs text-slate-400 line-clamp-2">{pkg.description}</p>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-display text-2xl font-bold text-gradient">
                    {Number(pkg.roi_percent).toFixed(2)}%
                  </span>
                  <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    {pkg.duration_days}d
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {formatCurrency(pkg.min_amount, userCurrency)} – {formatCurrency(pkg.max_amount, userCurrency)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Allocation form */}
        <GlassCard className="lg:col-span-5">
          <h3 className="font-display text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-emerald-400" />
            Configure Allocation
          </h3>

          {!selectedPkg ? (
            <p className="text-sm text-slate-400">Select a package to continue.</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Selected Tier</span>
                  <span className="font-semibold text-white">{selectedPkg.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Target ROI</span>
                  <span className="font-semibold text-emerald-300">
                    {Number(selectedPkg.roi_percent).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Duration</span>
                  <span className="text-white">{selectedPkg.duration_days} Days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Allowed Range</span>
                  <span className="text-slate-200">
                    {formatCurrency(selectedPkg.min_amount, userCurrency)} – {formatCurrency(selectedPkg.max_amount, userCurrency)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Investment Amount ({userCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={selectedPkg.min_amount}
                  max={selectedPkg.max_amount}
                  required
                  disabled={user?.is_suspended}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="glass-input"
                  placeholder={`e.g. ${selectedPkg.min_amount}`}
                />
              </div>

              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-4 flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-emerald-200/80">
                  Projected Return
                </span>
                <span className="font-display text-xl font-bold text-emerald-300">
                  {calculatePreviewReturn(amount, selectedPkg.roi_percent, userCurrency)}
                </span>
              </div>

              {user?.is_suspended ? (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 p-3 text-xs text-rose-200 flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" />
                  Investing is disabled while your account is suspended.
                </div>
              ) : (
                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  {submitting ? 'Creating Investment...' : `Invest in ${selectedPkg.name}`}
                </button>
              )}
            </form>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
