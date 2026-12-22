import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Loader2, Pencil, Plus, Search, X } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { CURRENCY_OPTIONS, formatCurrency, formatDate } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, Modal, StatusBadge } from '../../components/ui';
import type {
  Investment,
  InvestmentPackage,
  InvestmentStatus,
  PaginatedResponse,
} from '../../types';

interface AvailableUserOption {
  id: string;
  name: string;
  email: string;
  username: string;
  role: string;
  currency: string;
}

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function addDaysToDateInput(dateStr: string, days: number): string {
  const base = dateStr ? new Date(`${dateStr}T00:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

function computeExpectedReturn(depositStr: string, roiStr: string): string {
  const dep = Number(depositStr);
  const roi = Number(roiStr);
  if (!Number.isFinite(dep) || dep <= 0 || !Number.isFinite(roi) || roi <= 0) return '';
  return (dep + (dep * roi) / 100).toFixed(2);
}

interface PortfolioFormState {
  user_id: string;
  package_id: string;
  package_name: string;
  initial_deposit: string;
  roi_percent: string;
  expected_return: string;
  start_date: string;
  end_date: string;
  status: InvestmentStatus;
  currency: string;
}

const emptyForm = (): PortfolioFormState => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    user_id: '',
    package_id: '',
    package_name: '',
    initial_deposit: '',
    roi_percent: '',
    expected_return: '',
    start_date: today,
    end_date: addDaysToDateInput(today, 30),
    status: 'active',
    currency: 'USD',
  };
};

export function AdminInvestmentsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [items, setItems] = useState<Investment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Packages reference list for super admin modal
  const [packagesList, setPackagesList] = useState<InvestmentPackage[]>([]);
  const [packagesLoaded, setPackagesLoaded] = useState(false);

  // Searchable available users (users WITHOUT any investment portfolio)
  const [userQuery, setUserQuery] = useState('');
  const [availableUsers, setAvailableUsers] = useState<AvailableUserOption[]>([]);
  const [availableTotal, setAvailableTotal] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUserOption, setSelectedUserOption] = useState<AvailableUserOption | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userPickerRef = useRef<HTMLDivElement>(null);

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [form, setForm] = useState<PortfolioFormState>(emptyForm());
  const [manualExpectedReturn, setManualExpectedReturn] = useState(false);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadInvestments = async (p = page, q = search, st = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse<Investment>>(
        `/admin/investments?page=${p}&limit=20&search=${encodeURIComponent(q)}&status=${encodeURIComponent(st)}`
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load investments.');
    } finally {
      setLoading(false);
    }
  };

  const ensurePackages = async () => {
    if (!isSuperAdmin || packagesLoaded) return;
    try {
      const pkgRes = await api.get<{ items: InvestmentPackage[] }>('/super-admin/packages');
      setPackagesList(pkgRes.items);
      setPackagesLoaded(true);
    } catch (err) {
      setModalError((err as Error).message || 'Failed to load packages.');
    }
  };

  const fetchAvailableUsers = async (q: string) => {
    if (!isSuperAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await api.get<{ items: AvailableUserOption[]; total: number }>(
        `/super-admin/users/available-for-portfolio?limit=50&search=${encodeURIComponent(q)}`
      );
      setAvailableUsers(res.items);
      setAvailableTotal(res.total);
    } catch (err) {
      setModalError((err as Error).message || 'Failed to search available users.');
    } finally {
      setLoadingUsers(false);
    }
  };

  // Debounced search for available users while the Create modal is open
  useEffect(() => {
    if (!modalOpen || editingInvestment) return;
    const timer = window.setTimeout(() => {
      void fetchAvailableUsers(userQuery);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [modalOpen, editingInvestment, userQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!userDropdownOpen) return;
    const onClick = (e: MouseEvent) => {
      if (userPickerRef.current && !userPickerRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [userDropdownOpen]);

  useEffect(() => {
    void loadInvestments(page, search, statusFilter);
  }, [page, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadInvestments(1, search, statusFilter);
  };

  const handleStatusChange = async (id: string, status: InvestmentStatus) => {
    setError('');
    setSuccess('');
    try {
      await api.patch(`/super-admin/investments/${id}/status`, { status });
      setItems((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status } : inv)));
    } catch (err) {
      setError((err as Error).message || 'Failed to update investment status.');
    }
  };

  const openCreateModal = async () => {
    setEditingInvestment(null);
    setForm(emptyForm());
    setSelectedUserOption(null);
    setUserQuery('');
    setUserDropdownOpen(false);
    setManualExpectedReturn(false);
    setModalError('');
    setModalOpen(true);
    await ensurePackages();
  };

  const openEditModal = async (inv: Investment) => {
    setEditingInvestment(inv);
    setSelectedUserOption(null);
    setUserQuery('');
    setUserDropdownOpen(false);
    const depositStr = Number(inv.initial_deposit).toFixed(2);
    const roiStr = Number(inv.roi_percent).toFixed(2);
    const expectedStr = Number(inv.expected_return).toFixed(2);
    const calc = computeExpectedReturn(depositStr, roiStr);
    setForm({
      user_id: inv.user_id || '',
      package_id: inv.package_id || '',
      package_name: inv.package_name,
      initial_deposit: depositStr,
      roi_percent: roiStr,
      expected_return: expectedStr,
      start_date: toDateInputValue(inv.start_date),
      end_date: toDateInputValue(inv.end_date),
      status: inv.status,
      currency: inv.user_currency || 'USD',
    });
    setManualExpectedReturn(calc !== '' && expectedStr !== calc);
    setModalError('');
    setModalOpen(true);
    await ensurePackages();
  };

  const handleSelectAvailableUser = (opt: AvailableUserOption) => {
    setSelectedUserOption(opt);
    setForm((prev) => ({
      ...prev,
      user_id: opt.id,
      currency: opt.currency || 'USD',
    }));
    setUserQuery('');
    setUserDropdownOpen(false);
  };

  const handlePackageSelect = (packageId: string) => {
    if (!packageId) {
      setForm((prev) => ({ ...prev, package_id: '' }));
      return;
    }
    const pkg = packagesList.find((p) => p.id === packageId);
    if (!pkg) return;
    setForm((prev) => {
      const nextRoi = Number(pkg.roi_percent).toFixed(2);
      const nextEnd = addDaysToDateInput(prev.start_date, pkg.duration_days);
      const nextExpected = manualExpectedReturn
        ? prev.expected_return
        : computeExpectedReturn(prev.initial_deposit, nextRoi);
      return {
        ...prev,
        package_id: pkg.id,
        package_name: pkg.name,
        roi_percent: nextRoi,
        expected_return: nextExpected,
        end_date: nextEnd || prev.end_date,
      };
    });
  };

  const handleDepositChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      initial_deposit: value,
      expected_return: manualExpectedReturn
        ? prev.expected_return
        : computeExpectedReturn(value, prev.roi_percent),
    }));
  };

  const handleRoiChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      roi_percent: value,
      expected_return: manualExpectedReturn
        ? prev.expected_return
        : computeExpectedReturn(prev.initial_deposit, value),
    }));
  };

  const handleAutoCalcExpectedReturn = () => {
    const calc = computeExpectedReturn(form.initial_deposit, form.roi_percent);
    if (calc) {
      setManualExpectedReturn(false);
      setForm((prev) => ({ ...prev, expected_return: calc }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    setSuccess('');

    if (!form.user_id) {
      setModalError('Please select a user for this investment portfolio.');
      return;
    }
    if (!form.start_date || !form.end_date) {
      setModalError('Start date and end date are required.');
      return;
    }
    if (form.end_date < form.start_date) {
      setModalError('End date must be on or after the start date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        user_id: form.user_id,
        package_id: form.package_id || null,
        package_name: form.package_name.trim(),
        initial_deposit: form.initial_deposit.trim(),
        roi_percent: form.roi_percent.trim(),
        expected_return: form.expected_return.trim() || undefined,
        start_date: `${form.start_date}T00:00:00.000Z`,
        end_date: `${form.end_date}T23:59:59.000Z`,
        status: form.status,
        currency: form.currency,
      };

      if (editingInvestment) {
        const res = await api.patch<{ investment: Investment }>(
          `/super-admin/investments/${editingInvestment.id}`,
          payload
        );
        // Sync updated user_currency across any rows belonging to the same user
        setItems((prev) =>
          prev.map((inv) => {
            if (inv.id === editingInvestment.id) return res.investment;
            if (inv.user_id === res.investment.user_id) {
              return { ...inv, user_currency: res.investment.user_currency };
            }
            return inv;
          })
        );
        setSuccess(
          `Updated investment portfolio for ${res.investment.user_name || 'investor'} (User currency: ${res.investment.user_currency || 'USD'}).`
        );
      } else {
        const res = await api.post<{ investment: Investment }>(
          '/super-admin/investments',
          payload
        );
        setItems((prev) => [res.investment, ...prev]);
        setTotal((prev) => prev + 1);
        setSuccess(
          `Added investment portfolio for ${res.investment.user_name || 'investor'} (User currency: ${res.investment.user_currency || 'USD'}).`
        );
      }

      setModalOpen(false);
    } catch (err) {
      setModalError((err as Error).message || 'Failed to save investment portfolio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Investments</h2>
          <p className="text-sm text-slate-400 mt-1">
            {isSuperAdmin
              ? 'Admin figures are displayed in USD ($). Assign portfolios, edit deposits/terms, and set each user’s display currency.'
              : 'Read-only view of all investor allocations and maturity countdowns (USD).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="glass-input w-36"
            >
              <option value="" className="bg-slate-900">All Statuses</option>
              <option value="pending" className="bg-slate-900">Pending</option>
              <option value="active" className="bg-slate-900">Active</option>
              <option value="completed" className="bg-slate-900">Completed</option>
              <option value="cancelled" className="bg-slate-900">Cancelled</option>
            </select>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="glass-input pl-9 w-56"
                placeholder="Investor or package..."
              />
            </div>
            <button type="submit" className="btn-secondary">
              Filter
            </button>
          </form>

          {isSuperAdmin && (
            <button type="button" onClick={() => void openCreateModal()} className="btn-primary">
              <Plus className="h-4 w-4" />
              Add Portfolio
            </button>
          )}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <GlassCard className="p-0 overflow-hidden">
        {loading ? (
          <LoadingScreen label="Loading investments..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3.5">Investor</th>
                    <th className="px-5 py-3.5">Package</th>
                    <th className="px-5 py-3.5">Deposit (USD)</th>
                    <th className="px-5 py-3.5">Expected Return (USD)</th>
                    <th className="px-5 py-3.5">Dates</th>
                    <th className="px-5 py-3.5">Days Left</th>
                    <th className="px-5 py-3.5">Status</th>
                    {isSuperAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {items.map((inv) => (
                    <tr key={inv.id} className="hover:bg-white/[0.03]">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-white">{inv.user_name}</p>
                          {inv.user_currency && inv.user_currency !== 'USD' && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                              {inv.user_currency}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{inv.user_email}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-white">{inv.package_name}</p>
                        <p className="text-xs text-emerald-300">
                          {Number(inv.roi_percent).toFixed(2)}% ROI
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-200 whitespace-nowrap">
                        {formatCurrency(inv.initial_deposit)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-cyan-300 whitespace-nowrap">
                        {formatCurrency(inv.expected_return)}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                        <p>{formatDate(inv.start_date)}</p>
                        <p>→ {formatDate(inv.end_date)}</p>
                      </td>
                      <td className="px-5 py-4 text-xs whitespace-nowrap">
                        {inv.is_matured ? (
                          <span className="text-emerald-300 font-semibold">Matured</span>
                        ) : (
                          <span className="text-amber-300">{inv.days_left}d</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {isSuperAdmin ? (
                          <select
                            value={inv.status}
                            onChange={(e) =>
                              void handleStatusChange(inv.id, e.target.value as InvestmentStatus)
                            }
                            className="glass-input py-1.5 px-2.5 text-xs w-32"
                          >
                            <option value="pending" className="bg-slate-900">pending</option>
                            <option value="active" className="bg-slate-900">active</option>
                            <option value="completed" className="bg-slate-900">completed</option>
                            <option value="cancelled" className="bg-slate-900">cancelled</option>
                          </select>
                        ) : (
                          <StatusBadge status={inv.status} />
                        )}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void openEditModal(inv)}
                            className="btn-secondary py-1.5 px-2.5 text-xs"
                            title="Edit investment entry"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing {items.length} of {total} investments
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 20 >= total}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>

      {/* Add / Edit Investment Portfolio Modal (Super Admin Only) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingInvestment ? 'Edit Investment Portfolio' : 'Add Investment Portfolio to User'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}

          {/* Investor Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Investor (User) <span className="text-rose-400">*</span>
            </label>

            {editingInvestment ? (
              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5">
                <p className="text-sm font-semibold text-white">{editingInvestment.user_name}</p>
                <p className="text-xs text-slate-400">{editingInvestment.user_email}</p>
              </div>
            ) : (
              <div ref={userPickerRef} className="relative">
                {selectedUserOption ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500/10 border border-emerald-400/35 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {selectedUserOption.name}
                      </p>
                      <p className="text-xs text-slate-300 truncate">
                        {selectedUserOption.email} · @{selectedUserOption.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUserOption(null);
                        setForm((prev) => ({ ...prev, user_id: '', currency: 'USD' }));
                        setUserDropdownOpen(true);
                      }}
                      className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                      title="Change selected user"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={userQuery}
                        onFocus={() => setUserDropdownOpen(true)}
                        onChange={(e) => {
                          setUserQuery(e.target.value);
                          setUserDropdownOpen(true);
                        }}
                        className="glass-input pl-9 pr-9"
                        placeholder="Search users without portfolio (name, email, username)..."
                      />
                      {loadingUsers && (
                        <Loader2 className="h-4 w-4 text-emerald-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>

                    {userDropdownOpen && (
                      <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-white/15 bg-slate-950/95 backdrop-blur-xl shadow-2xl overflow-hidden">
                        <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Users without an investment portfolio</span>
                          <span>
                            {availableUsers.length}
                            {availableTotal > availableUsers.length
                              ? ` of ${availableTotal}`
                              : ''}
                          </span>
                        </div>
                        <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06]">
                          {loadingUsers && availableUsers.length === 0 ? (
                            <div className="px-3.5 py-4 text-xs text-slate-400 text-center">
                              Searching users...
                            </div>
                          ) : availableUsers.length === 0 ? (
                            <div className="px-3.5 py-4 text-xs text-slate-400 text-center">
                              No matching users without a portfolio found.
                            </div>
                          ) : (
                            availableUsers.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => handleSelectAvailableUser(u)}
                                className="w-full text-left px-3.5 py-2.5 hover:bg-white/[0.08] transition flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-white truncate">
                                    {u.name}
                                  </p>
                                  <p className="text-xs text-slate-400 truncate">
                                    {u.email} · @{u.username}
                                  </p>
                                </div>
                                <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300 border border-white/10">
                                  {u.currency || 'USD'}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
                <p className="text-[11px] text-slate-400 mt-1">
                  Only users who do not currently have an investment portfolio are shown.
                </p>
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Package Template (optional)
              </label>
              <select
                value={form.package_id}
                onChange={(e) => handlePackageSelect(e.target.value)}
                className="glass-input"
              >
                <option value="" className="bg-slate-900">
                  Custom / Manual
                </option>
                {packagesList.map((pkg) => (
                  <option key={pkg.id} value={pkg.id} className="bg-slate-900">
                    {pkg.name} ({Number(pkg.roi_percent).toFixed(2)}% / {pkg.duration_days}d)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Package Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                required
                value={form.package_name}
                onChange={(e) => setForm((prev) => ({ ...prev, package_name: e.target.value }))}
                className="glass-input"
                placeholder="e.g. Gold Plan"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Deposit (USD $) <span className="text-rose-400">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.initial_deposit}
                onChange={(e) => handleDepositChange(e.target.value)}
                className="glass-input"
                placeholder="1000.00"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                ROI (%) <span className="text-rose-400">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="1000"
                required
                value={form.roi_percent}
                onChange={(e) => handleRoiChange(e.target.value)}
                className="glass-input"
                placeholder="15.00"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Expected Return ($)
                </label>
                <button
                  type="button"
                  onClick={handleAutoCalcExpectedReturn}
                  className="text-[11px] text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
                  title="Auto-calculate from deposit and ROI"
                >
                  <Calculator className="h-3 w-3" />
                  Auto
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={form.expected_return}
                onChange={(e) => {
                  setManualExpectedReturn(true);
                  setForm((prev) => ({ ...prev, expected_return: e.target.value }));
                }}
                className="glass-input"
                placeholder="Auto-calculated"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Start Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
                className="glass-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                End Date <span className="text-rose-400">*</span>
              </label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
                className="glass-input"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as InvestmentStatus }))
                }
                className="glass-input"
              >
                <option value="pending" className="bg-slate-900">pending</option>
                <option value="active" className="bg-slate-900">active</option>
                <option value="completed" className="bg-slate-900">completed</option>
                <option value="cancelled" className="bg-slate-900">cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                User Display Currency
              </label>
              <select
                value={form.currency}
                onChange={(e) => setForm((prev) => ({ ...prev, currency: e.target.value }))}
                className="glass-input"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code} className="bg-slate-900">
                    {c.symbol} — {c.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">
                Admin dashboard stays in USD ($); the investor sees their dashboard in this currency.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving
                ? 'Saving...'
                : editingInvestment
                  ? 'Save Changes'
                  : 'Create Portfolio'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
