import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarCheck, Ticket } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { usePolling } from '../hooks/usePolling';
import { formatDateTime, formatShortDate, formatTime, todayIsoDate } from '../services/media';
import { StatusText } from '../components/StatusText';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function VisitorDashboardPage() {
  const { user } = useAuth();
  const { notifications, unreadCount } = useNotifications();
  const [activeTokens, setActiveTokens] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [tokensResp, apptsResp] = await Promise.all([
        api.listMyTokens('active'),
        api.listAppointments(),
      ]);
      setActiveTokens(Array.isArray(tokensResp) ? tokensResp : []);
      setAppointments(Array.isArray(apptsResp) ? apptsResp : []);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load your dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  usePolling(() => loadData(true), 5000, true);

  const handleCheckIn = async (apptId) => {
    setBusyId(apptId);
    setError('');
    setActionMessage('');
    try {
      const res = await api.checkInAppointment(apptId);
      setActionMessage(`Checked in. Your queue token is ${res.token.token_number}.`);
      await loadData(true);
    } catch (err) {
      setError(err.message || 'Could not check in appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const today = todayIsoDate();
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'CONFIRMED' && a.appointment_date >= today
  );
  const primaryToken = activeTokens[0] || null;
  const recentNotifications = notifications.slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Welcome back, {user?.full_name?.split(' ')[0] || 'Visitor'}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Live queue status updates every 5 seconds. Waiting times are estimates, not guarantees.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/walk-in" className="lq-btn-secondary px-4 py-2 text-sm whitespace-nowrap">
            New Walk-in Token
          </Link>
          <Link to="/appointments/book" className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap">
            Book Appointment
          </Link>
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {actionMessage ? (
        <AlertBanner type="success" message={actionMessage} onDismiss={() => setActionMessage('')} />
      ) : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <>
          {/* Active Token Hero Panel */}
          <section className="lq-panel p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                  Active queue token
                </h2>
                <p className="mt-0.5 text-sm text-[#64748B]">
                  {primaryToken ? `${primaryToken.service_name} · ${primaryToken.location_desk || 'Main desk'}` : 'You have no active tokens in queue.'}
                </p>
              </div>
              {primaryToken ? (
                <Link
                  to={`/tokens/${primaryToken.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>Open live tracker</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}
            </div>

            {primaryToken ? (
              <div className="mt-6 grid grid-cols-2 gap-6 border-t border-[#E2E8F0] pt-6 sm:grid-cols-4">
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Token number</div>
                  <div className="mt-1 font-mono-data text-3xl font-semibold text-[#0F2744]">
                    {primaryToken.token_number}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Status</div>
                  <div className="mt-2">
                    <StatusText status={primaryToken.status} />
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Queue position</div>
                  <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                    {primaryToken.status === 'WAITING' ? `#${primaryToken.position}` : 'Now'}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-[#64748B]">Est. wait time</div>
                  <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                    {primaryToken.status === 'WAITING' ? `${primaryToken.estimated_wait_minutes} min` : '0 min'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6">
                <p className="text-sm text-[#475569]">
                  Need assistance today? Generate a digital walk-in token to reserve your spot in line.
                </p>
                <Link to="/walk-in" className="lq-btn-accent px-4 py-2 text-sm whitespace-nowrap">
                  Generate Token
                </Link>
              </div>
            )}

            {activeTokens.length > 1 ? (
              <div className="mt-6 border-t border-[#E2E8F0] pt-4">
                <div className="text-xs font-medium text-[#64748B] mb-2">Other active tokens</div>
                <div className="flex flex-wrap gap-4">
                  {activeTokens.slice(1).map((tok) => (
                    <Link
                      key={tok.id}
                      to={`/tokens/${tok.id}`}
                      className="text-sm text-[#0F2744] hover:underline underline-offset-4"
                    >
                      <span className="font-mono-data font-semibold">{tok.token_number}</span>
                      {' · '}
                      <span className="text-[#475569]">{tok.service_name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* 2-Column Overview: Upcoming Appointments & Notifications */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                  Upcoming appointments
                </h2>
                <Link
                  to="/history"
                  className="text-sm font-medium text-[#1D4ED8] hover:underline underline-offset-4"
                >
                  View history
                </Link>
              </div>

              {upcomingAppointments.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="No upcoming appointments"
                  description="Schedule a visit in advance to lock in a time slot within operating hours."
                  action={
                    <Link to="/appointments/book" className="lq-btn-primary px-4 py-2 text-sm">
                      Book an Appointment
                    </Link>
                  }
                />
              ) : (
                <div className="lq-panel divide-y divide-[#E2E8F0]">
                  {upcomingAppointments.slice(0, 5).map((appt) => (
                    <div key={appt.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono-data font-medium text-[#0F2744]">{appt.appointment_code}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortDate(appt.appointment_date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatTime(appt.start_time)} – {formatTime(appt.end_time)}</span>
                        </div>
                        <div className="mt-1 font-medium text-[#0F172A]">{appt.service_name}</div>
                        <div className="mt-1">
                          <StatusText status={appt.status} className="text-xs" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {appt.appointment_date === today ? (
                          <button
                            type="button"
                            disabled={busyId === appt.id}
                            onClick={() => handleCheckIn(appt.id)}
                            className="lq-btn-accent px-3.5 py-2 text-xs whitespace-nowrap"
                          >
                            {busyId === appt.id ? 'Checking in…' : 'Check In'}
                          </button>
                        ) : (
                          <Link
                            to="/history"
                            className="lq-btn-secondary px-3.5 py-2 text-xs whitespace-nowrap"
                          >
                            Manage
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                  Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
                </h2>
                <Link
                  to="/notifications"
                  className="text-sm font-medium text-[#1D4ED8] hover:underline underline-offset-4"
                >
                  See all
                </Link>
              </div>

              {recentNotifications.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="No notifications yet"
                  description="Confirmations, token alerts, and turn updates will appear here."
                />
              ) : (
                <div className="lq-panel divide-y divide-[#E2E8F0]">
                  {recentNotifications.map((item) => (
                    <div key={item.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className={`text-sm ${item.is_read ? 'font-medium text-[#334155]' : 'font-semibold text-[#0F2744]'}`}>
                          {item.title}
                        </div>
                        {!item.is_read ? (
                          <span className="text-[11px] font-semibold text-[#1D4ED8] shrink-0">Unread</span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{item.message}</p>
                      <div className="mt-1.5 text-[11px] text-[#94A3B8] font-mono-data">
                        {formatDateTime(item.created_at)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
