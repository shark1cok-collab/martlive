import React, { useState } from 'react';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../api/client';
import { Alert, GlassCard, StatusBadge } from '../../components/ui';
import type { ImportPreviewResponse } from '../../types';

export function SuperAdminImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    setFile(picked);
    setPreview(null);
    setError('');
    setResultMsg('');
  };

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setLoadingPreview(true);
    setError('');
    setResultMsg('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<ImportPreviewResponse>(
        '/super-admin/import-users/preview',
        formData
      );
      setPreview(res);
    } catch (err) {
      setError((err as Error).message || 'Failed to parse import file.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!file || !preview || preview.validCount === 0) return;
    setCommitting(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post<{
        message: string;
        importedCount: number;
        skippedCount: number;
      }>('/super-admin/import-users/commit', formData);
      setResultMsg(
        `${res.message} (${res.skippedCount} invalid/duplicate row(s) skipped inside transaction.)`
      );
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError((err as Error).message || 'Bulk import failed and was rolled back.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
          <Upload className="h-6 w-6 text-emerald-400" />
          Bulk User Import
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Upload a <code className="text-emerald-300">.csv</code> or{' '}
          <code className="text-emerald-300">.sql</code> (<code className="text-xs">INSERT INTO users ...</code>)
          file, inspect per-row validation and duplicates, and commit inside a single transaction.
        </p>
      </div>

      {resultMsg && <Alert variant="success">{resultMsg}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <GlassCard>
        <form onSubmit={handlePreview} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="flex-1 flex items-center gap-3 rounded-xl border border-dashed border-white/20 bg-white/[0.03] px-4 py-4 cursor-pointer hover:border-emerald-400/50 transition">
              <FileSpreadsheet className="h-6 w-6 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {file ? file.name : 'Choose a .csv or .sql file (max 5 MB)'}
                </p>
                <p className="text-xs text-slate-400">
                  Columns: name, email, username, phone, address, role, password or password_hash
                </p>
              </div>
              <input
                type="file"
                accept=".csv,.sql"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={!file || loadingPreview}
              className="btn-primary py-3 px-6 shrink-0"
            >
              {loadingPreview ? 'Validating...' : 'Preview & Validate'}
            </button>
          </div>

          <p className="text-xs text-slate-400">
            Plaintext passwords are automatically bcrypt-hashed. Legacy non-bcrypt hashes are
            flagged with <code className="text-amber-300">must_change_password = true</code> so
            affected users must reset their password.
          </p>
        </form>
      </GlassCard>

      {preview && (
        <GlassCard className="p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-white">Preview: {preview.filename}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 text-xs">
                <CheckCircle2 className="h-4 w-4" /> {preview.validCount} Valid
              </span>
              <span className="inline-flex items-center gap-1 text-rose-300 text-xs">
                <AlertCircle className="h-4 w-4" /> {preview.errorCount} Errors / Duplicates
              </span>
            </div>

            <button
              type="button"
              disabled={preview.validCount === 0 || committing}
              onClick={handleConfirmImport}
              className="btn-primary"
            >
              {committing
                ? 'Importing...'
                : `Confirm Import (${preview.validCount} Valid User${preview.validCount === 1 ? '' : 's'})`}
            </button>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] uppercase tracking-wider text-slate-400 border-b border-white/10 sticky top-0">
                <tr>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Name / Username</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Password Handling</th>
                  <th className="px-4 py-3">Errors &amp; Warnings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {preview.rows.map((row) => (
                  <tr key={row.rowNumber} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-slate-400">#{row.rowNumber}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={row.valid ? 'active' : 'rejected'}
                        label={row.valid ? 'Valid' : 'Error'}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{row.data.name || '—'}</p>
                      <p className="text-slate-400">@{row.data.username || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-200">{row.data.email || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">
                      {row.data.passwordMode.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 space-y-1 max-w-xs">
                      {row.errors.map((errMsg, idx) => (
                        <p key={idx} className="text-rose-300">
                          • {errMsg}
                        </p>
                      ))}
                      {row.warnings.map((wMsg, idx) => (
                        <p key={idx} className="text-amber-300">
                          • {wMsg}
                        </p>
                      ))}
                      {row.errors.length === 0 && row.warnings.length === 0 && (
                        <span className="text-slate-500">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </div>
  );
}
