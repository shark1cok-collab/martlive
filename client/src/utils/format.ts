export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'USD', label: 'US Dollar (USD)', symbol: '$' },
  { code: 'GBP', label: 'British Pound (GBP)', symbol: '£' },
  { code: 'ZAR', label: 'South African Rand (ZAR)', symbol: 'R' },
  { code: 'EUR', label: 'Euro (EUR)', symbol: '€' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar (AUD)', symbol: 'A$' },
  { code: 'CHF', label: 'Swiss Franc (CHF)', symbol: 'CHF' },
  { code: 'JPY', label: 'Japanese Yen (JPY)', symbol: '¥' },
  { code: 'NGN', label: 'Nigerian Naira (NGN)', symbol: '₦' },
  { code: 'GHS', label: 'Ghanaian Cedi (GHS)', symbol: '₵' },
  { code: 'KES', label: 'Kenyan Shilling (KES)', symbol: 'KSh' },
  { code: 'INR', label: 'Indian Rupee (INR)', symbol: '₹' },
  { code: 'AED', label: 'UAE Dirham (AED)', symbol: 'AED' },
  { code: 'CNY', label: 'Chinese Yuan (CNY)', symbol: '¥' },
  { code: 'BRL', label: 'Brazilian Real (BRL)', symbol: 'R$' },
  { code: 'MXN', label: 'Mexican Peso (MXN)', symbol: 'MX$' },
  { code: 'SGD', label: 'Singapore Dollar (SGD)', symbol: 'S$' },
  { code: 'NZD', label: 'New Zealand Dollar (NZD)', symbol: 'NZ$' },
  { code: 'SEK', label: 'Swedish Krona (SEK)', symbol: 'kr' },
  { code: 'NOK', label: 'Norwegian Krone (NOK)', symbol: 'kr' },
  { code: 'DKK', label: 'Danish Krone (DKK)', symbol: 'kr' },
  { code: 'HKD', label: 'Hong Kong Dollar (HKD)', symbol: 'HK$' },
  { code: 'PLN', label: 'Polish Zloty (PLN)', symbol: 'zł' },
  { code: 'TRY', label: 'Turkish Lira (TRY)', symbol: '₺' },
];

export function formatCurrency(
  value: string | number | null | undefined,
  currency: string = 'USD'
): string {
  const num = Number(value ?? 0);
  const code = currency && /^[A-Z]{3}$/.test(currency) ? currency : 'USD';
  if (Number.isNaN(num)) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(0);
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${code} ${num.toFixed(2)}`;
  }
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

export function calculatePreviewReturn(
  amountStr: string,
  roiPercentStr: string,
  currency: string = 'USD'
): string {
  const amt = Number(amountStr);
  const roi = Number(roiPercentStr);
  if (!amt || amt <= 0 || !roi || roi <= 0) return formatCurrency(0, currency);
  const total = amt + (amt * roi) / 100;
  return formatCurrency(total, currency);
}

export function getHomeRouteForRole(role: 'super_admin' | 'admin' | 'user'): string {
  if (role === 'super_admin' || role === 'admin') return '/admin';
  return '/dashboard';
}
