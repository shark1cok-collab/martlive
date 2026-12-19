import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import { BrandLogo } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { getHomeRouteForRole } from '../../utils/format';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate('/');
  };

  const dashboardPath = user ? getHomeRouteForRole(user.role) : '/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-obsidian-950/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" onClick={() => setOpen(false)}>
          <BrandLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-emerald-300 bg-emerald-500/10'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link to={dashboardPath} className="btn-primary py-2 px-4 text-sm">
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
              <button type="button" onClick={handleLogout} className="btn-secondary py-2 px-3">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/auth?tab=login" className="btn-secondary py-2 px-4">
                Log In
              </Link>
              <Link to="/auth?tab=register" className="btn-primary py-2 px-4">
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden rounded-xl p-2 text-slate-300 hover:bg-white/10"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-white/[0.08] bg-obsidian-950/95 px-4 pb-5 pt-3 space-y-2">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block rounded-xl px-4 py-2.5 text-sm font-medium ${
                  isActive ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-200 hover:bg-white/5'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 border-t border-white/10 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <button type="button" onClick={handleLogout} className="btn-secondary w-full">
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/auth?tab=login"
                  onClick={() => setOpen(false)}
                  className="btn-secondary w-full"
                >
                  Log In
                </Link>
                <Link
                  to="/auth?tab=register"
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
