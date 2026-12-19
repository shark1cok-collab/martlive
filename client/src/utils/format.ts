export function formatCurrency(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function calculatePreviewReturn(amountStr: string, roiPercentStr: string): string {
  const amt = Number(amountStr);
  const roi = Number(roiPercentStr);
  if (!amt || amt <= 0 || !roi || roi <= 0) return '$0.00';
  const total = amt + (amt * roi) / 100;
  return formatCurrency(total);
}

export function getHomeRouteForRole(role: 'super_admin' | 'admin' | 'user'): string {
  if (role === 'super_admin' || role === 'admin') return '/admin';
  return '/dashboard';
}
