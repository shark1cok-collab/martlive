import { Link } from 'react-router-dom';
import { Target, Eye, ShieldCheck, Layers, Users, ArrowRight } from 'lucide-react';
import { GlassCard } from '../../components/ui';

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Security First',
    description:
      'Every account, session, and financial operation is safeguarded with bcrypt hashing, httpOnly cookies, parameterized SQL, and audit logging.',
  },
  {
    icon: Eye,
    title: 'Radical Transparency',
    description:
      'Clear maturity dates, live days-left tracking, disclosed terms, and full access to our Risk Disclosure, Privacy, and AML/KYC policies.',
  },
  {
    icon: Layers,
    title: 'Disciplined Precision',
    description:
      'All monetary balances are calculated and persisted as exact fixed-point decimals (NUMERIC 14,2) inside atomic database transactions.',
  },
  {
    icon: Users,
    title: 'Client-Centered Support',
    description:
      'Integrated ticket messaging lets investors communicate directly with operations staff and track resolution status end to end.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-16">
      {/* Intro Hero */}
      <div className="glass-panel p-8 sm:p-12 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
            About Kess Market Live
          </span>
          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
            Built for Structured Growth &amp; <span className="text-gradient">Accountability</span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed">
            Kess Market Live was founded with a straightforward objective: give modern investors a
            clear, secure, and disciplined platform to allocate capital across tiered market
            cycles—without opaque dashboards or guesswork.
          </p>
        </div>
      </div>

      {/* Story & Mission */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 mb-4">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Our Story</h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-7">
            Recognizing how fragmented and opaque retail investment portals had become, our team of
            financial technologists and compliance specialists set out to build a platform grounded
            in verifiable engineering: exact decimal accounting, immutable administrative audit
            trails, strict role separation, and real-time maturity visibility for every participant.
          </p>
        </GlassCard>

        <GlassCard className="p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 mb-4">
            <Target className="h-5 w-5" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Our Mission</h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-7">
            To make structured capital management intuitive, transparent, and security-led—combining
            flexible investment tiers with clear risk disclosures, responsive human support, and
            rigorous compliance controls across every deposit and withdrawal cycle.
          </p>
        </GlassCard>
      </div>

      {/* Core Values */}
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-center mb-10">
          Our Core Values
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {VALUES.map((v) => {
            const Icon = v.icon;
            return (
              <GlassCard key={v.title} hover className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/10 text-emerald-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">{v.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">{v.description}</p>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>

      {/* CTA */}
      <div className="glass-panel p-8 text-center">
        <h2 className="font-display text-2xl font-bold text-white">Ready to explore our tiers?</h2>
        <p className="mt-2 text-sm text-slate-400 max-w-xl mx-auto">
          Review our active investment packages or read our compliance policies to learn more about
          how Kess Market Live operates.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/#packages" className="btn-primary">
            View Packages <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/contact" className="btn-secondary">
            Contact Our Team
          </Link>
        </div>
      </div>
    </div>
  );
}
