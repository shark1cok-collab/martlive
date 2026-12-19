import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getHomeRouteForRole } from '../../utils/format';
import { Alert, BrandLogo, GlassCard } from '../../components/ui';

export function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const selectedPackageId = searchParams.get('package') || '';

  // Login form
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedLegal, setAcceptedLegal] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const stateFrom = (location.state as { from?: string } | null)?.from;

  const getPostAuthDestination = (role: 'super_admin' | 'admin' | 'user') => {
    if (role === 'user' && selectedPackageId) {
      return `/dashboard/invest?package=${encodeURIComponent(selectedPackageId)}`;
    }
    if (stateFrom && stateFrom.startsWith('/')) {
      return stateFrom;
    }
    return getHomeRouteForRole(role);
  };

  useEffect(() => {
    if (user && !user.must_change_password) {
      navigate(getPostAuthDestination(user.role), { replace: true });
    }
  }, [user]);

  const switchTab = (next: 'login' | 'register') => {
    setTab(next);
    setError('');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    setSearchParams(nextParams, { replace: true });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedIn = await login(identifier, loginPassword);
      navigate(getPostAuthDestination(loggedIn.role), { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedLegal) {
      setError('Please accept the Terms of Service and Risk Disclosure to register.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await register({
        name,
        email,
        username,
        phone,
        address,
        password: regPassword,
      });
      navigate(getPostAuthDestination(created.role), { replace: true });
    } catch (err) {
      setError((err as Error).message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:py-16">
      <div className="text-center mb-8">
        <div className="flex justify-center mb-4">
          <BrandLogo />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          {tab === 'login' ? 'Welcome Back' : 'Create Your Investor Account'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {selectedPackageId
            ? 'Sign in or register to continue with your selected investment package.'
            : 'Access your portfolio, live maturity tracker, and withdrawals.'}
        </p>
      </div>

      <GlassCard className="p-6 sm:p-8">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950/60 p-1 border border-white/10 mb-6">
          {(['login', 'register'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => switchTab(t)}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-all ${
                tab === t
                  ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t === 'login' ? 'Log In' : 'Register'}
            </button>
          ))}
        </div>

        {error && (
          <Alert variant="error" className="mb-5">
            {error}
          </Alert>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email or Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="glass-input"
                placeholder="you@example.com or username"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="glass-input"
                placeholder="Enter your password"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
              {submitting ? 'Signing In...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input"
                placeholder="John Doe"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="glass-input"
                  placeholder="john@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="glass-input"
                  placeholder="johndoe"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Phone <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="glass-input"
                  placeholder="+1 555 0100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Address <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="glass-input"
                  placeholder="City, Country"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="glass-input"
                  placeholder="8+ chars, A-z, 0-9"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="glass-input"
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={acceptedLegal}
                onChange={(e) => setAcceptedLegal(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-slate-900 accent-emerald-400"
              />
              <span>
                I confirm I am at least 18 years old and agree to the{' '}
                <Link to="/terms" className="text-emerald-300 hover:underline">
                  Terms of Service
                </Link>
                ,{' '}
                <Link to="/risk-disclosure" className="text-emerald-300 hover:underline">
                  Risk Disclosure
                </Link>
                ,{' '}
                <Link to="/privacy" className="text-emerald-300 hover:underline">
                  Privacy Policy
                </Link>
                , and{' '}
                <Link to="/aml-policy" className="text-emerald-300 hover:underline">
                  AML/KYC Policy
                </Link>
                .
              </span>
            </label>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-2">
              {submitting ? 'Creating Account...' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Protected with httpOnly JWT cookies &amp; bcrypt hashing
        </div>
      </GlassCard>
    </div>
  );
}
