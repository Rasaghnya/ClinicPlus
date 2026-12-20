import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { usePolling } from '../hooks/usePolling';
import { formatDateTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { AlertBanner, LoadingRows } from '../components/Feedback';

export function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const resp = await api.getAnalytics();
      setData(resp);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load analytics.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(false);
  }, [loadAnalytics]);

  usePolling(() => loadAnalytics(true), 10000, true);

  const summary = data?.summary || {};
  const serviceStats = data?.service_stats || [];
  const daily = data?.daily_activity || [];
  const maxDaily = Math.max(
    1,
    ...daily.map((d) => Math.max(d.tokens_issued || 0, d.appointments_booked || 0))
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            System overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Live operational figures aggregated directly from the SQLite database.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/admin/services" className="lq-btn-secondary px-4 py-2 text-sm whitespace-nowrap">
            Manage Services
          </Link>
          <Link to="/admin/staff" className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap">
            Manage Staff
          </Link>
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loading && !data ? (
        <LoadingRows count={5} />
      ) : (
        <>
          <div className="lq-panel grid grid-cols-2 divide-y divide-[#E2E8F0] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-6">
              <div className="text-xs font-medium text-[#64748B]">Total visitors</div>
              <div className="mt-1 font-mono-data text-3xl font-semibold text-[#0F2744]">
                {summary.total_visitors ?? 0}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs font-medium text-[#64748B]">Total appointments</div>
              <div className="mt-1 font-mono-data text-3xl font-semibold text-[#0F2744]">
                {summary.total_appointments ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {summary.upcoming_appointments ?? 0} upcoming
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs font-medium text-[#64748B]">Active queues</div>
              <div className="mt-1 font-mono-data text-3xl font-semibold text-[#1D4ED8]">
                {summary.active_queues ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {summary.paused_queues ?? 0} paused · {summary.waiting_now ?? 0} waiting
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs font-medium text-[#64748B]">Completed tokens</div>
              <div className="mt-1 font-mono-data text-3xl font-semibold text-[#15803D]">
                {summary.total_completed ?? 0}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {summary.completed_today ?? 0} today
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
            {/* Daily activity chart (simple accessible CSS bars) */}
            <section className="lq-panel p-6 xl:col-span-5">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                7-day activity
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Tokens issued vs. appointments scheduled
              </p>
              <div className="mt-6 space-y-4">
                {daily.map((day) => (
                  <div key={day.date} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[#334155]">{day.label}</span>
                      <span className="font-mono-data text-[#64748B]">
                        {day.tokens_issued} tokens · {day.appointments_booked} appts
                      </span>
                    </div>
                    <div className="flex gap-1.5 h-2.5">
                      <div
                        className="rounded-sm bg-[#0F2744]"
                        style={{ width: `${Math.max((day.tokens_issued / maxDaily) * 100, day.tokens_issued > 0 ? 4 : 0)}%` }}
                        title={`${day.tokens_issued} tokens`}
                      />
                      <div
                        className="rounded-sm bg-[#1D4ED8]/70"
                        style={{ width: `${Math.max((day.appointments_booked / maxDaily) * 100, day.appointments_booked > 0 ? 4 : 0)}%` }}
                        title={`${day.appointments_booked} appointments`}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex items-center gap-5 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2744]" /> Tokens
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#1D4ED8]/70" /> Appointments
                </span>
              </div>
            </section>

            {/* Service-wise statistics */}
            <section className="lq-panel overflow-x-auto xl:col-span-7">
              <div className="border-b border-[#E2E8F0] px-6 py-4">
                <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                  Service-wise statistics
                </h2>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">State</th>
                    <th className="px-5 py-3 text-right">Waiting</th>
                    <th className="px-5 py-3 text-right">Completed</th>
                    <th className="px-5 py-3 text-right">Appointments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {serviceStats.map((s) => (
                    <tr key={s.service_id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#0F172A]">{s.service_name}</div>
                        <div className="text-xs text-[#64748B]">
                          {s.service_code} · {s.avg_duration_minutes} min avg
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusText
                          status={!s.is_active ? 'INACTIVE' : s.is_paused ? 'PAUSED' : 'OPEN'}
                          className="text-xs"
                        />
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-data text-[#0F172A]">
                        {s.waiting_today}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-data text-[#15803D]">
                        {s.total_completed}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono-data text-[#0F172A]">
                        {s.total_appointments}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          {/* Recent system activity */}
          <section className="lq-panel overflow-x-auto">
            <div className="border-b border-[#E2E8F0] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                Recent queue activity
              </h2>
            </div>
            {(data?.recent_activity || []).length === 0 ? (
              <div className="px-6 py-8 text-sm text-[#64748B]">
                No queue activity has been recorded yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Time</th>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Details</th>
                    <th className="px-5 py-3">Actor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.recent_activity.slice(0, 12).map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono-data text-xs text-[#64748B] whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-5 py-3 font-mono-data text-xs font-medium text-[#0F2744] whitespace-nowrap">
                        {log.action.replaceAll('_', ' ')}
                      </td>
                      <td className="px-5 py-3 text-[#334155] whitespace-nowrap">{log.service_name}</td>
                      <td className="px-5 py-3 text-[#475569]">{log.details}</td>
                      <td className="px-5 py-3 text-[#475569] whitespace-nowrap">{log.actor_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
