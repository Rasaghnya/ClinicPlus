import React, { useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../services/media';
import { AlertBanner } from '../components/Feedback';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        department: department.trim(),
      });
      await refreshProfile();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
          Account profile
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Manage your contact details stored on your LiveQueue account.
        </p>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {success ? <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} /> : null}

      <div className="lq-panel p-6 sm:p-8">
        <dl className="mb-6 grid grid-cols-1 gap-4 border-b border-[#E2E8F0] pb-6 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-[#64748B]">Email</dt>
            <dd className="mt-1 font-medium text-[#0F172A] break-all">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Role</dt>
            <dd className="mt-1 font-medium text-[#0F2744]">
              {user?.role === 'ADMIN' ? 'Administrator' : user?.role === 'STAFF' ? 'Staff Member' : 'Visitor'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Joined</dt>
            <dd className="mt-1 font-mono-data text-xs text-[#475569]">{formatDateTime(user?.created_at)}</dd>
          </div>
        </dl>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-[#0F172A]">
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="lq-input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-[#0F172A]">
              Phone number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 0194"
              className="lq-input mt-1.5"
            />
          </div>
          {user?.role !== 'VISITOR' ? (
            <div>
              <label htmlFor="prof-dept" className="block text-sm font-medium text-[#0F172A]">
                Department
              </label>
              <input
                id="prof-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Front Desk / Academic Office"
                className="lq-input mt-1.5"
              />
            </div>
          ) : null}

          <div className="pt-2">
            <button type="submit" disabled={busy} className="lq-btn-primary px-5 py-2.5 text-sm">
              {busy ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
