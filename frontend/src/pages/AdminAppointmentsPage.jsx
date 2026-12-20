import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import { formatShortDate, formatTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const params = { scope: 'all' };
      if (statusFilter) params.status = statusFilter;
      if (dateFilter) params.date = dateFilter;
      if (search.trim()) params.search = search.trim();
      const data = await api.listAppointments(params);
      setAppointments(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter, search]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.cancelAppointment(cancelTarget.id);
      setFeedback(`Cancelled ${cancelTarget.appointment_code}.`);
      setCancelTarget(null);
      await loadAppointments();
    } catch (err) {
      setError(err.message || 'Could not cancel appointment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
          All appointments
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Monitor every scheduled visit across services, filter by date or status, and cancel when needed.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, visitor, email, service…"
            className="lq-input pl-9"
          />
        </div>
        <div className="md:col-span-3">
          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="lq-input"
          />
        </div>
        <div className="md:col-span-3">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="lq-input"
          >
            <option value="">All statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CHECKED_IN">Checked in</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}

      {loading ? (
        <LoadingRows count={5} />
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No appointments found"
          description="Try clearing your filters or wait for visitors to schedule appointments."
        />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Visitor</th>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Date &amp; Slot</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {appointments.map((appt) => (
                <tr key={appt.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5 font-mono-data font-semibold text-[#0F2744] whitespace-nowrap">
                    {appt.appointment_code}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#0F172A]">{appt.visitor_name}</div>
                    <div className="text-xs text-[#64748B]">{appt.visitor_email}</div>
                  </td>
                  <td className="px-5 py-3.5 text-[#334155]">{appt.service_name}</td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="text-[#0F172A]">{formatShortDate(appt.appointment_date)}</div>
                    <div className="text-xs font-mono-data text-[#64748B]">
                      {formatTime(appt.start_time)} – {formatTime(appt.end_time)}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={appt.status} className="text-xs" />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    {appt.status === 'CONFIRMED' ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(appt)}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline"
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="text-xs text-[#94A3B8]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel appointment?"
        message={`Cancel appointment ${cancelTarget?.appointment_code} for ${cancelTarget?.visitor_name}? They will receive an in-app cancellation notice.`}
        confirmLabel="Confirm cancel"
        variant="danger"
        busy={busy}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
