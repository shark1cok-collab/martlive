import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Clock,
  CheckCircle2,
  Sparkles,
  Wallet,
  BarChart3,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen } from '../../components/ui';
import type { InvestmentPackage } from '../../types';

const STEPS = [
  {
    step: '01',
    title: 'Create Your Account',
    description:
      'Register in minutes with encrypted credentials and complete your investor profile.',
    icon: ShieldCheck,
  },
  {
    step: '02',
    title: 'Choose a Yield Tier',
    description:
      'Select from Starter, Silver, Gold, or Platinum packages fetched live from our platform.',
    icon: BarChart3,
  },
  {
    step: '03',
    title: 'Track Maturity & Withdraw',
    description:
      'Monitor your expected return and dynamic days-left countdown, then request bank payout at maturity.',
    icon: Wallet,
  },
];

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [packages, setPackages] = useState<InvestmentPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get<{ packages: InvestmentPackage[] }>('/public/packages')
      .then((res) => {
        if (active) setPackages(res.packages);
      })
      .catch((err) => {
        if (active) setError((err as Error).message || 'Unable to load investment packages.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleInvestClick = (pkgId: string) => {
    const target = `/dashboard/invest?package=${encodeURIComponent(pkgId)}`;
    if (user) {
      navigate(target);
    } else {
      navigate(`/auth?tab=register&package=${encodeURIComponent(pkgId)}`, {
        state: { from: target },
      });
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="pointer-events-none absolute top-0 left-1/4 h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 h-80 w-80 rounded-full bg-cyan-500/15 blur-[120px]" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Structured Digital Investment Platform
            </span>
            <h1 className="mt-6 font-display text-4xl sm:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Grow Capital With <span className="text-gradient">Precision &amp; Transparency</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
              Kess Market Live delivers structured investment packages, live maturity countdowns,
              immutable audit trails, and streamlined bank withdrawal workflows inside a secure
              glass-grade fintech experience.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
              <a href="#packages" className="btn-primary px-7 py-3 text-sm sm:text-base w-full sm:w-auto">
                Explore Packages
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                to={user ? '/dashboard' : '/auth?tab=login'}
                className="btn-secondary px-7 py-3 text-sm sm:text-base w-full sm:w-auto"
              >
                {user ? 'Go to Dashboard' : 'Sign In to Portfolio'}
              </Link>
            </div>
          </div>

          {/* Highlight Metrics */}
          <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto">
            {[
              { label: 'Tiered Packages', value: `${packages.length || 4} Active`, sub: 'Live database-backed rates' },
              { label: 'Security Architecture', value: 'RBAC + Audit', sub: 'Bcrypt, httpOnly JWT & locking' },
              { label: 'Precision Ledger', value: 'NUMERIC(14,2)', sub: 'Transactional payout integrity' },
            ].map((stat) => (
              <GlassCard key={stat.label} className="text-center py-5">
                <p className="text-xs uppercase tracking-wider text-slate-400">{stat.label}</p>
                <p className="mt-1.5 font-display text-2xl font-bold text-white">{stat.value}</p>
                <p className="mt-1 text-xs text-emerald-300/80">{stat.sub}</p>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              How It Works
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              Start building your structured portfolio in three clear, transparent steps.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <GlassCard key={item.step} hover className="relative overflow-hidden">
                  <span className="absolute top-4 right-5 font-display text-4xl font-bold text-white/[0.06]">
                    {item.step}
                  </span>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-400/30 text-emerald-300 mb-5">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{item.description}</p>
                </GlassCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Investment Packages Section (loaded from PostgreSQL API) */}
      <section id="packages" className="py-16 sm:py-20 scroll-mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Live Investment Tiers
            </span>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
              Choose Your Investment Package
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              Target ROI rates, minimums, maximums, and maturity cycles are managed in real time
              from our secure database.
            </p>
          </div>

          {loading ? (
            <LoadingScreen label="Loading live investment packages..." />
          ) : error ? (
            <Alert variant="error" className="max-w-xl mx-auto">
              {error}
            </Alert>
          ) : packages.length === 0 ? (
            <GlassCard className="text-center py-10 max-w-xl mx-auto">
              <p className="text-slate-300 text-sm">
                No active investment packages are currently available. Please check back shortly.
              </p>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {packages.map((pkg, idx) => {
                const featured = pkg.name.toLowerCase() === 'gold' || idx === 2;
                return (
                  <GlassCard
                    key={pkg.id}
                    hover
                    className={`flex flex-col relative overflow-hidden ${
                      featured ? 'border-emerald-400/50 shadow-glow-emerald' : ''
                    }`}
                  >
                    {featured && (
                      <span className="absolute top-4 right-4 rounded-full bg-emerald-400/20 border border-emerald-400/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        Popular
                      </span>
                    )}

                    <h3 className="font-display text-xl font-bold text-white">{pkg.name}</h3>
                    <p className="mt-2 text-xs text-slate-400 min-h-[36px] leading-relaxed">
                      {pkg.description || 'Structured fixed-duration investment cycle.'}
                    </p>

                    <div className="my-5 rounded-xl bg-white/[0.04] border border-white/[0.08] p-4">
                      <p className="text-xs uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                        Target ROI
                      </p>
                      <p className="mt-1 font-display text-3xl font-bold text-gradient">
                        {Number(pkg.roi_percent).toFixed(2)}%
                      </p>
                    </div>

                    <ul className="space-y-3 text-sm text-slate-300 mb-6 flex-1">
                      <li className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <span className="text-slate-400">Minimum</span>
                        <span className="font-semibold text-white">
                          {formatCurrency(pkg.min_amount)}
                        </span>
                      </li>
                      <li className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <span className="text-slate-400">Maximum</span>
                        <span className="font-semibold text-white">
                          {formatCurrency(pkg.max_amount)}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-slate-400 inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-cyan-400" />
                          Duration
                        </span>
                        <span className="font-semibold text-white">{pkg.duration_days} Days</span>
                      </li>
                    </ul>

                    <button
                      type="button"
                      onClick={() => handleInvestClick(pkg.id)}
                      className={`${featured ? 'btn-primary' : 'btn-secondary hover:border-emerald-400/40'} w-full`}
                    >
                      Invest Now
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </GlassCard>
                );
              })}
            </div>
          )}

          {/* Compliance disclaimer strip */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ROI percentages are target projections
            </span>
            <Link to="/risk-disclosure" className="text-emerald-300 hover:underline">
              Read Risk Disclosure
            </Link>
            <Link to="/terms" className="text-emerald-300 hover:underline">
              Terms of Service
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
