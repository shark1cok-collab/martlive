import React, { useEffect, useState } from 'react';
import { Database, Plus, Pencil, Trash2, Search } from 'lucide-react';
import { api } from '../../api/client';
import { Alert, GlassCard, LoadingScreen, Modal } from '../../components/ui';
import type { ManagedTableMeta, PaginatedResponse, TableFieldMeta } from '../../types';

export function SuperAdminDataPage() {
  const [tables, setTables] = useState<ManagedTableMeta[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{ tables: ManagedTableMeta[] }>('/super-admin/data/tables')
      .then((res) => {
        setTables(res.tables);
        if (res.tables.length > 0) setSelectedTable(res.tables[0].name);
      })
      .catch((err) => setError((err as Error).message || 'Failed to load table metadata.'))
      .finally(() => setLoadingTables(false));
  }, []);

  const currentMeta = tables.find((t) => t.name === selectedTable);

  const loadRows = async (tbl = selectedTable, p = page, q = search) => {
    if (!tbl) return;
    setLoadingRows(true);
    setError('');
    try {
      const res = await api.get<PaginatedResponse<Record<string, unknown>> & { table: string }>(
        `/super-admin/data/${tbl}?page=${p}&limit=15&search=${encodeURIComponent(q)}`
      );
      setRows(res.items);
      setTotal(res.total);
    } catch (err) {
      setError((err as Error).message || 'Failed to load records.');
    } finally {
      setLoadingRows(false);
    }
  };

  useEffect(() => {
    if (selectedTable) {
      void loadRows(selectedTable, page, search);
    }
  }, [selectedTable, page]);

  const handleTableChange = (tbl: string) => {
    setSelectedTable(tbl);
    setPage(1);
    setSearch('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadRows(selectedTable, 1, search);
  };

  const openCreate = () => {
    if (!currentMeta) return;
    const init: Record<string, unknown> = {};
    for (const f of currentMeta.fields) {
      if (!f.creatable) continue;
      if (f.type === 'boolean') init[f.name] = false;
      else if (f.type === 'select' && f.options?.length) init[f.name] = f.options[0];
      else init[f.name] = '';
    }
    setEditingId(null);
    setFormValues(init);
    setModalOpen(true);
  };

  const openEdit = (row: Record<string, unknown>) => {
    if (!currentMeta) return;
    const init: Record<string, unknown> = {};
    for (const f of currentMeta.fields) {
      if (!f.editable) continue;
      if (f.type === 'password') init[f.name] = '';
      else init[f.name] = row[f.name] ?? '';
    }
    setEditingId(String(row.id));
    setFormValues(init);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMeta) return;
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {};
      const activeFields = currentMeta.fields.filter((f) =>
        editingId ? f.editable : f.creatable
      );
      for (const f of activeFields) {
        const val = formValues[f.name];
        if (f.type === 'password' && editingId && !val) continue;
        if (f.type === 'boolean') payload[f.name] = Boolean(val);
        else if (val === '' && !f.requiredOnCreate) payload[f.name] = null;
        else payload[f.name] = val;
      }

      if (editingId) {
        await api.patch(`/super-admin/data/${currentMeta.name}/${editingId}`, payload);
      } else {
        await api.post(`/super-admin/data/${currentMeta.name}`, payload);
      }
      setModalOpen(false);
      await loadRows(currentMeta.name, page, search);
    } catch (err) {
      setError((err as Error).message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rowId: string) => {
    if (!currentMeta || !window.confirm(`Delete record ${rowId} from ${currentMeta.label}?`)) {
      return;
    }
    setError('');
    try {
      await api.delete(`/super-admin/data/${currentMeta.name}/${rowId}`);
      await loadRows(currentMeta.name, page, search);
    } catch (err) {
      setError((err as Error).message || 'Delete failed.');
    }
  };

  const renderFieldInput = (field: TableFieldMeta) => {
    const val = formValues[field.name];
    if (field.type === 'boolean') {
      return (
        <label className="flex items-center gap-2 text-sm text-slate-200 cursor-pointer py-1">
          <input
            type="checkbox"
            checked={Boolean(val)}
            onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.checked })}
            className="h-4 w-4 accent-emerald-400"
          />
          {field.label}
        </label>
      );
    }
    if (field.type === 'select' && field.options) {
      return (
        <select
          value={String(val ?? '')}
          onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
          className="glass-input"
        >
          {field.options.map((opt) => (
            <option key={opt} value={opt} className="bg-slate-900">
              {opt}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === 'textarea') {
      return (
        <textarea
          rows={2}
          required={!editingId && field.requiredOnCreate}
          value={String(val ?? '')}
          onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
          className="glass-input"
        />
      );
    }
    return (
      <input
        type={field.type === 'password' ? 'password' : field.type === 'number' ? 'number' : 'text'}
        step={field.type === 'number' ? 'any' : undefined}
        required={!editingId && field.requiredOnCreate}
        value={String(val ?? '')}
        onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
        className="glass-input"
        placeholder={field.type === 'datetime' ? 'YYYY-MM-DDTHH:mm:ssZ' : ''}
      />
    );
  };

  if (loadingTables) return <LoadingScreen label="Loading whitelisted tables..." />;

  const modalFields =
    currentMeta?.fields.filter((f) => (editingId ? f.editable : f.creatable)) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Database className="h-6 w-6 text-violet-300" />
            Generic Data Manager
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Whitelisted, schema-validated CRUD across platform tables (no raw SQL).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedTable}
            onChange={(e) => handleTableChange(e.target.value)}
            className="glass-input w-52"
          >
            {tables.map((t) => (
              <option key={t.name} value={t.name} className="bg-slate-900">
                {t.label} ({t.name})
              </option>
            ))}
          </select>

          {currentMeta?.allowCreate && (
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Create Record
            </button>
          )}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <GlassCard className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm font-semibold text-white">
            {currentMeta?.label} <span className="text-xs text-slate-400">({total} total)</span>
          </span>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="glass-input pl-9 w-56 py-2 text-xs"
                placeholder="Search table..."
              />
            </div>
            <button type="submit" className="btn-secondary py-2 px-3 text-xs">
              Search
            </button>
          </form>
        </div>

        {loadingRows ? (
          <LoadingScreen label="Querying table..." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.03] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <tr>
                    {currentMeta?.columns.slice(0, 7).map((col) => (
                      <th key={col} className="px-4 py-3 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    {(currentMeta?.allowUpdate || currentMeta?.allowDelete) && (
                      <th className="px-4 py-3 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {rows.map((row) => {
                    const rowId = String(row.id);
                    return (
                      <tr key={rowId} className="hover:bg-white/[0.03]">
                        {currentMeta?.columns.slice(0, 7).map((col) => {
                          const v = row[col];
                          const display =
                            v === null || v === undefined
                              ? '—'
                              : typeof v === 'object'
                                ? JSON.stringify(v)
                                : String(v);
                          return (
                            <td
                              key={col}
                              className="px-4 py-3 text-slate-200 max-w-[200px] truncate"
                              title={display}
                            >
                              {display}
                            </td>
                          );
                        })}
                        {(currentMeta?.allowUpdate || currentMeta?.allowDelete) && (
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex gap-1.5">
                              {currentMeta.allowUpdate && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(row)}
                                  className="btn-secondary py-1 px-2 text-xs"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                              {currentMeta.allowDelete && (
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(rowId)}
                                  className="btn-danger py-1 px-2 text-xs"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>
                Page {page} · {rows.length} of {total} records
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-secondary py-1 px-3 text-xs"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 15 >= total}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-secondary py-1 px-3 text-xs"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId
            ? `Edit ${currentMeta?.label} Record`
            : `Create ${currentMeta?.label} Record`
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {modalFields.map((field) => (
            <div key={field.name}>
              {field.type !== 'boolean' && (
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {field.label}
                  {!editingId && field.requiredOnCreate && (
                    <span className="text-rose-400"> *</span>
                  )}
                </label>
              )}
              {renderFieldInput(field)}
            </div>
          ))}
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
