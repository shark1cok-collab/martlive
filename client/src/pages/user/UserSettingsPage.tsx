import React, { useState } from 'react';
import { User as UserIcon, Lock, Save } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { CURRENCY_OPTIONS } from '../../utils/format';
import { Alert, GlassCard } from '../../components/ui';
import type { User } from '../../types';

export function UserSettingsPage() {
  const { user, setUser } = useAuth();

  // Profile
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [currency, setCurrency] = useState(user?.currency || 'USD');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileSaving(true);
    try {
      const res = await api.patch<{ user: User; message: string }>('/user/profile', {
        name,
        phone,
        address,
        currency,
      });
      setUser(res.user);
      setProfileMsg({ type: 'success', text: res.message });
    } catch (err) {
      setProfileMsg({ type: 'error', text: (err as Error).message || 'Update failed.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await api.post<{ user: User; message: string }>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ type: 'success', text: res.message });
    } catch (err) {
      setPwMsg({ type: 'error', text: (err as Error).message || 'Password change failed.' });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Account Settings</h2>
        <p className="text-sm text-slate-400 mt-1">
          Update your contact information or change your account password.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Profile Form */}
        <GlassCard>
          <h3 className="font-display text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-emerald-400" />
            Profile Details
          </h3>
          {profileMsg && (
            <Alert variant={profileMsg.type} className="mb-4">
              {profileMsg.text}
            </Alert>
          )}
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email Address (read-only)
              </label>
              <input type="email" readOnly disabled value={user?.email || ''} className="glass-input" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input"
                placeholder="+1 555 0100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Address</label>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="glass-input"
                placeholder="Your residential address"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Display Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="glass-input"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code} className="bg-slate-900">
                    {c.symbol} — {c.label}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={profileSaving} className="btn-primary">
              <Save className="h-4 w-4" />
              {profileSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </GlassCard>

        {/* Password Form */}
        <GlassCard>
          <h3 className="font-display text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Lock className="h-5 w-5 text-cyan-400" />
            Change Password
          </h3>
          {pwMsg && (
            <Alert variant={pwMsg.type} className="mb-4">
              {pwMsg.text}
            </Alert>
          )}
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="glass-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="glass-input"
                placeholder="Min 8 chars, upper, lower & number"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="glass-input"
              />
            </div>
            <button type="submit" disabled={pwSaving} className="btn-primary">
              <Lock className="h-4 w-4" />
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
