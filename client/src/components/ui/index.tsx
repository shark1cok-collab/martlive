import React from 'react';
import { Loader2, AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-lg shadow-lg shadow-emerald-500/25">
        K
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display font-bold tracking-tight text-white text-base">
            Kess Market <span className="text-emerald-400">Live</span>
          </span>
          <span className="text-[10px] tracking-[0.18em] uppercase text-slate-400 mt-0.5">
            Investment Platform
          </span>
        </span>
      )}
    </span>
  );
}

export function GlassCard({
  children,
  className = '',
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div className={`${hover ? 'glass-panel-hover' : 'glass-panel'} p-6 ${className}`}>
      {children}
    </div>
  );
}

const BADGE_STYLES: Record<string, string> = {
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  completed: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
  paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  approved: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  open: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  in_progress: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  suspended: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
  closed: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  super_admin: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
  admin: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
  user: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const style = BADGE_STYLES[status.toLowerCase()] || BADGE_STYLES.closed;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize whitespace-nowrap ${style}`}
    >
      {label || status.replace(/_/g, ' ')}
    </span>
  );
}

export function Alert({
  variant = 'info',
  children,
  className = '',
}: {
  variant?: 'error' | 'success' | 'info' | 'warning';
  children: React.ReactNode;
  className?: string;
}) {
  const map = {
    error: 'bg-rose-500/10 border-rose-400/30 text-rose-200',
    success: 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200',
    info: 'bg-cyan-500/10 border-cyan-400/30 text-cyan-200',
    warning: 'bg-amber-500/10 border-amber-400/30 text-amber-200',
  };
  const Icon = variant === 'success' ? CheckCircle2 : variant === 'info' ? Info : AlertCircle;

  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${map[variant]} ${className}`}
      role="alert"
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function LoadingScreen({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3">
      <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.05] border border-white/10 text-emerald-400">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`glass-panel w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden bg-obsidian-900/95`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-display font-semibold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
