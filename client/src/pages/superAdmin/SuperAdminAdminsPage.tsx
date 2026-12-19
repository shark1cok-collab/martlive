import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { formatDate } from '../../utils/format';
import { Alert, GlassCard, LoadingScreen, Modal, StatusBadge } from '../../components/ui';
import type { User } from '../../types';

const EMPTY_ADMIN = {
  name: '',
  email: '',
  username: '',
  phone: '',
  address: '',
  password: '',
  must_change_password: true,
};

export function SuperAdminAdminsPage() {
  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ADMIN);
  const [saving, setSaving] = useState(false);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ items: User[] }>('/super-admin/admins');
      setItems(res.items);
    } catch (err) {
      setError((err as Error).message || 'Failed to load admin accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_ADMIN);
    setModalOpen(true);
  };

  const openEdit = (adm: User) => {
    setEditingId(adm.id);
    setForm({
      name: adm.name,
      email: adm.email,
      username: adm.username,
      phone: adm.phone || '',
      address: adm.address || '',
      password: '',
      must_change_password: adm.must_change_password,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        const payload: Record<string, unknown> = {
          name: form.name,
          email: form.email,
          username: form.username,
          phone: form.phone || null,
          address: form.address || null,
          must_change_password: form.must_change_password,
        };
        if (form.password) payload.password = form.password;
        const res = await api.patch<{ item: User }>(`/super-admin/admins/${editingId}`, payload);
        setItems((prev) => prev.map((a) => (a.id === editingId ? res.item : a)));
      } else {
        const res = await api.post<{ item: User }>('/super-admin/admins', form);
        setItems((prev) => [res.item, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setError((err as Error).message || 'Failed to save admin account.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (adm: User) => {
    if (!window.confirm(`Remove admin account "${adm.username}"?`)) return;
    try {
      await api.delete(`/super-admin/admins/${adm.id}`);
      setItems((prev) => prev.filter((a) => a.id !== adm.id));
    } catch (err) {
      setError((err as Error).message || 'Failed to remove admin.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Admin Accounts
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Create, edit, or remove read-only Admin accounts.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start">
          <Plus className="h-4 w-4" /> Create Admin
        </button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <GlassCard className="p-0 overflow-hidden">
        {loading ? (
          <LoadingScreen label="Loading admin accounts..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Password Flag</th>
                  <th className="px-5 py-3.5">Created</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {items.map((adm) => (
                  <tr key={adm.id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-white">{adm.name}</p>
                      <p className="text-xs text-slate-400">
                        {adm.email} · @{adm.username}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={adm.role} />
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {adm.must_change_password ? 'Reset on next login' : 'Active'}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                      {formatDate(adm.created_at)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {adm.role === 'admin' ? (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(adm)}
                            className="btn-secondary py-1.5 px-2.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(adm)}
                            className="btn-danger py-1.5 px-2.5 text-xs"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Admin Account' : 'Create Admin Account'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="glass-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="glass-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Username</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="glass-input"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              {editingId ? 'New Password (leave blank to keep current)' : 'Initial Password'}
            </label>
            <input
              type="password"
              required={!editingId}
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="glass-input"
              placeholder="Min 8 chars, upper, lower & number"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.must_change_password}
              onChange={(e) => setForm({ ...form, must_change_password: e.target.checked })}
              className="h-4 w-4 accent-emerald-400"
            />
            Require password change on next login
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Admin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
