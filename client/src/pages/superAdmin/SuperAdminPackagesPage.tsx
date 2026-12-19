import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { formatCurrency } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, Modal, StatusBadge } from '../../components/ui';
import type { InvestmentPackage } from '../../types';

const EMPTY_FORM = {
  name: '',
  description: '',
  min_amount: '100.00',
  max_amount: '999.99',
  roi_percent: '10.00',
  duration_days: '30',
  is_active: true,
};

export function SuperAdminPackagesPage() {
  const [items, setItems] = useState<InvestmentPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ items: InvestmentPackage[] }>('/super-admin/packages');
      setItems(res.items);
    } catch (err) {
      setError((err as Error).message || 'Failed to load packages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (pkg: InvestmentPackage) => {
    setEditingId(pkg.id);
    setForm({
      name: pkg.name,
      description: pkg.description || '',
      min_amount: pkg.min_amount,
      max_amount: pkg.max_amount,
      roi_percent: pkg.roi_percent,
      duration_days: String(pkg.duration_days),
      is_active: pkg.is_active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        duration_days: Number(form.duration_days),
      };
      if (editingId) {
        const res = await api.patch<{ item: InvestmentPackage }>(
          `/super-admin/packages/${editingId}`,
          payload
        );
        setItems((prev) => prev.map((p) => (p.id === editingId ? res.item : p)));
      } else {
        const res = await api.post<{ item: InvestmentPackage }>('/super-admin/packages', payload);
        setItems((prev) => [...prev, res.item]);
      }
      setModalOpen(false);
    } catch (err) {
      setError((err as Error).message || 'Failed to save package.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pkg: InvestmentPackage) => {
    if (!window.confirm(`Delete package "${pkg.name}"? Existing investments keep their snapshot.`)) {
      return;
    }
    try {
      await api.delete(`/super-admin/packages/${pkg.id}`);
      setItems((prev) => prev.filter((p) => p.id !== pkg.id));
    } catch (err) {
      setError((err as Error).message || 'Failed to delete package.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Packages &amp; ROI Tiers
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Create, edit, activate, or remove investment packages displayed on the platform.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start">
          <Plus className="h-4 w-4" /> New Package
        </button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingScreen label="Loading packages..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((pkg) => (
            <GlassCard key={pkg.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-white">{pkg.name}</h3>
                  <StatusBadge
                    status={pkg.is_active ? 'active' : 'closed'}
                    label={pkg.is_active ? 'Active' : 'Inactive'}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-400 min-h-[34px]">
                  {pkg.description || 'No description'}
                </p>

                <div className="mt-4 space-y-2 text-sm border-t border-white/10 pt-4">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Range</span>
                    <span className="text-white font-medium">
                      {formatCurrency(pkg.min_amount)} – {formatCurrency(pkg.max_amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">ROI</span>
                    <span className="text-emerald-300 font-semibold">
                      {Number(pkg.roi_percent).toFixed(2)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Duration</span>
                    <span className="text-white">{pkg.duration_days} Days</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 flex gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(pkg)}
                  className="btn-secondary flex-1 py-2 text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(pkg)}
                  className="btn-danger py-2 px-3 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Package' : 'Create Investment Package'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Package Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="glass-input"
              placeholder="e.g. Diamond"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="glass-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Min Amount ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.min_amount}
                onChange={(e) => setForm({ ...form, min_amount: e.target.value })}
                className="glass-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Max Amount ($)</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.max_amount}
                onChange={(e) => setForm({ ...form, max_amount: e.target.value })}
                className="glass-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">ROI (%)</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.roi_percent}
                onChange={(e) => setForm({ ...form, roi_percent: e.target.value })}
                className="glass-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Duration (days)</label>
              <input
                type="number"
                min={1}
                required
                value={form.duration_days}
                onChange={(e) => setForm({ ...form, duration_days: e.target.value })}
                className="glass-input"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4 accent-emerald-400"
            />
            Package is active and visible to investors
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Package'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
