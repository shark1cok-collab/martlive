import { Link } from 'react-router-dom';
import { BrandLogo } from '../ui';

const LEGAL_LINKS = [
  { to: '/terms', label: 'Terms of Service' },
  { to: '/risk-disclosure', label: 'Risk Disclosure' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/aml-policy', label: 'AML & KYC Policy' },
];

export function Footer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <footer className="border-t border-white/[0.08] bg-obsidian-950/60 backdrop-blur-md mt-auto">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Kess Market Live. All rights reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="hover:text-emerald-300 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-white/[0.08] bg-obsidian-950/80 backdrop-blur-xl mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              Structured digital investment tiers with real-time maturity tracking, bank-grade
              security controls, and dedicated client support.
            </p>
            <p className="mt-4 text-xs text-slate-500 max-w-lg">
              Risk Warning: All investments carry financial risk, including potential loss of
              capital. Please review our{' '}
              <Link to="/risk-disclosure" className="text-emerald-400/90 hover:underline">
                Risk Disclosure Statement
              </Link>{' '}
              before allocating funds.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-4">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/" className="hover:text-emerald-300 transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-emerald-300 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-emerald-300 transition-colors">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link to="/auth?tab=register" className="hover:text-emerald-300 transition-colors">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-4">
              Legal &amp; Compliance
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              {LEGAL_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="hover:text-emerald-300 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            © {new Date().getFullYear()} [COMPANY LEGAL NAME] trading as Kess Market Live.
          </span>
          <span>Reg. No: [REGISTRATION NUMBER] · Jurisdiction: [JURISDICTION]</span>
        </div>
      </div>
    </footer>
  );
}
