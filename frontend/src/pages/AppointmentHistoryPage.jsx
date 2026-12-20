import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Ticket } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime, formatShortDate, formatTime, todayIsoDate } from '../services/media';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function AppointmentHistoryPage() {
  const [tab, setTab] = useState('appointments'); // 'appointments' | 'tokens'
  const [appointments, setAppointments] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null); // { type: 'appointment'|'token', item }
  const [busy, setBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const [apptsResp, tokResp] = await Promise.all([
        api.listAppointments(),
        api.listMyTokens('all'),
      ]);
      setAppointments(Array.isArray(apptsResp) ? apptsResp : []);
      setTokens(Array.isArray(tokResp) ? tokResp : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (cancelTarget.type === 'appointment') {
        await api.cancelAppointment(cancelTarget.item.id);
        setMessage(`Appointment ${cancelTarget.item.appointment_code} cancelled.`);
      } else {
        await api.cancelToken(cancelTarget.item.id);
        setMessage(`Token ${cancelTarget.item.token_number} cancelled.`);
      }
      setCancelTarget(null);
      await loadHistory();
    } catch (err) {
      setError(err.message || 'Cancellation failed.');
    } finally {
      setBusy(false);
    }
  };

  const today = todayIsoDate();

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Appointments &amp; token history
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Review past visits, check upcoming bookings, and cancel eligible appointments or waiting tokens.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0]/60 p-1">
          <button
            type="button"
            onClick={() => setTab('appointments')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'appointments' ? 'bg-white text-[#0F2744] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Appointments ({appointments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tokens')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'tokens' ? 'bg-white text-[#0F2744] shadow-sm' : 'text-[#475569]'
            }`}
          >
            Tokens ({tokens.length})
          </button>
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {message ? <AlertBanner type="success" message={message} onDismiss={() => setMessage('')} /> : null}

      {loading ? (
        <LoadingRows count={5} />
      ) : tab === 'appointments' ? (
        appointments.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No appointments on record"
            description="Your confirmed, completed, and cancelled appointments will appear here."
            action={
              <Link to="/appointments/book" className="lq-btn-primary px-4 py-2 text-sm">
                Book an Appointment
              </Link>
            }
          />
        ) : (
          <div className="lq-panel overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3">Date &amp; Slot</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {appointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-[#F8FAFC]/80">
                    <td className="px-5 py-3.5 font-mono-data font-semibold text-[#0F2744] whitespace-nowrap">
                      {appt.appointment_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#0F172A]">{appt.service_name}</div>
                      {appt.token_number ? (
                        <Link
                          to={`/tokens/${appt.token_id}`}
                          className="text-xs font-mono-data text-[#1D4ED8] hover:underline"
                        >
                          Token {appt.token_number}
                        </Link>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-[#475569]">
                      <div>{formatShortDate(appt.appointment_date)}</div>
                      <div className="text-xs font-mono-data text-[#64748B]">
                        {formatTime(appt.start_time)} – {formatTime(appt.end_time)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusText status={appt.status} className="text-xs" />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {appt.status === 'CONFIRMED' && appt.appointment_date >= today ? (
                        <button
                          type="button"
                          onClick={() => setCancelTarget({ type: 'appointment', item: appt })}
                          className="text-xs font-semibold text-[#B91C1C] hover:underline underline-offset-4"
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
        )
      ) : tokens.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No tokens generated yet"
          description="Generate a walk-in token to track your position in a live service queue."
          action={
            <Link to="/walk-in" className="lq-btn-primary px-4 py-2 text-sm">
              Generate Token
            </Link>
          }
        />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Token</th>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Issued</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {tokens.map((tok) => (
                <tr key={tok.id} className="hover:bg-[#F8FAFC]/80">
                  <td className="px-5 py-3.5 font-mono-data font-semibold text-[#0F2744] whitespace-nowrap">
                    {tok.token_number}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-[#0F172A]">{tok.service_name}</td>
                  <td className="px-5 py-3.5 font-mono-data text-xs text-[#64748B] whitespace-nowrap">
                    {formatDateTime(tok.created_at)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={tok.status} className="text-xs" />
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-4 whitespace-nowrap">
                    <Link
                      to={`/tokens/${tok.id}`}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-4"
                    >
                      Track
                    </Link>
                    {tok.status === 'WAITING' ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget({ type: 'token', item: tok })}
                        className="text-xs font-semibold text-[#B91C1C] hover:underline underline-offset-4"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={cancelTarget?.type === 'appointment' ? 'Cancel appointment?' : 'Cancel token?'}
        message={
          cancelTarget?.type === 'appointment'
            ? `Cancel appointment ${cancelTarget.item.appointment_code} for ${cancelTarget.item.service_name}? This will reopen the slot for other visitors.`
            : `Cancel queue token ${cancelTarget?.item?.token_number}?`
        }
        confirmLabel="Confirm cancellation"
        variant="danger"
        busy={busy}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
