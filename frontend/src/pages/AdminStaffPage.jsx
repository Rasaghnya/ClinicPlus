import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatusText } from '../components/StatusText';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function AdminStaffPage() {
  const { user: currentUser } = useAuth();
  const [roleFilter, setRoleFilter] = useState('STAFF');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    department: '',
    role: 'STAFF',
    password: '',
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (roleFilter) params.role = roleFilter;
      if (search.trim()) params.search = search.trim();
      const data = await api.listUsers(params);
      setUsers(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await api.createUser({
        ...form,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
      });
      setModalOpen(false);
      setForm({ full_name: '', email: '', phone: '', department: '', role: 'STAFF', password: '' });
      setFeedback('Account created successfully.');
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (target) => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await api.updateUser(target.id, { is_active: !target.is_active });
      setFeedback(`${target.full_name} marked ${!target.is_active ? 'active' : 'inactive'}.`);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Could not update account status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Staff &amp; visitors
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Create staff accounts, inspect visitor activity, and manage access permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="lq-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Staff Account</span>
        </button>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/60 p-1 w-fit">
          {[
            { value: 'STAFF', label: 'Staff' },
            { value: 'VISITOR', label: 'Visitors' },
            { value: 'ADMIN', label: 'Admins' },
            { value: '', label: 'All' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setRoleFilter(item.value)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                roleFilter === item.value ? 'bg-white text-[#0F2744] shadow-sm' : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, department…"
            className="lq-input pl-9"
          />
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : users.length === 0 ? (
        <EmptyState
          title="No accounts found"
          description="Create a staff member or adjust your filter."
        />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3 text-right">Appointments</th>
                <th className="px-5 py-3 text-right">Tokens</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#0F172A]">{u.full_name}</div>
                    <div className="text-xs text-[#64748B]">{u.email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-medium text-[#0F2744]">
                    {u.role === 'ADMIN' ? 'Admin' : u.role === 'STAFF' ? 'Staff' : 'Visitor'}
                  </td>
                  <td className="px-5 py-3.5 text-[#475569]">{u.department || '—'}</td>
                  <td className="px-5 py-3.5 text-right font-mono-data text-[#334155]">
                    {u.appointment_count}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono-data text-[#334155]">
                    {u.token_count}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={u.is_active ? 'ACTIVE' : 'INACTIVE'} className="text-xs" />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    {u.id !== currentUser?.id ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleActive(u)}
                        className={`text-xs font-semibold hover:underline ${
                          u.is_active ? 'text-[#B91C1C]' : 'text-[#15803D]'
                        }`}
                      >
                        {u.is_active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    ) : (
                      <span className="text-xs text-[#94A3B8]">You</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleCreate} className="lq-panel w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F2744]">Add staff / user account</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">Full name</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="lq-input mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="lq-input mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475569]">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="lq-input mt-1"
                >
                  <option value="STAFF">Staff Member</option>
                  <option value="ADMIN">Administrator</option>
                  <option value="VISITOR">Visitor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569]">Department</label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Front Desk"
                  className="lq-input mt-1"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569]">Temporary password (min 8 chars)</label>
              <input
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="lq-input mt-1"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="lq-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className="lq-btn-primary px-5 py-2 text-sm">
                {busy ? 'Creating…' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
