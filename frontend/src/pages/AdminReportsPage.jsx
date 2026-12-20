import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime } from '../services/media';
import { AlertBanner, LoadingRows } from '../components/Feedback';

function exportServiceCsv(rows) {
  const header = ['Service', 'Code', 'Category', 'Active', 'Waiting Today', 'Completed Today', 'Total Tokens', 'Total Completed', 'Total Appointments'];
  const lines = rows.map((r) => [
    `"${String(r.service_name).replaceAll('"', '""')}"`,
    r.service_code,
    `"${String(r.category).replaceAll('"', '""')}"`,
    r.is_active ? 'Yes' : 'No',
    r.waiting_today,
    r.completed_today,
    r.total_tokens,
    r.total_completed,
    r.total_appointments,
  ].join(','));
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'livequeue-service-report.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminReportsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const resp = await api.getAnalytics();
        setData(resp);
      } catch (err) {
        setError(err.message || 'Unable to load reports.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const summary = data?.summary || {};
  const serviceStats = data?.service_stats || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Reports &amp; analytics
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Export real service performance metrics and audit system activity.
          </p>
        </div>
        <button
          type="button"
          disabled={!serviceStats.length}
          onClick={() => exportServiceCsv(serviceStats)}
          className="lq-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loading ? (
        <LoadingRows count={5} />
      ) : (
        <>
          <div className="lq-panel grid grid-cols-2 divide-y divide-[#E2E8F0] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-6">
              <div className="text-xs text-[#64748B]">Completed tokens</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#15803D]">
                {summary.total_completed ?? 0}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-[#64748B]">Skipped tokens</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#B45309]">
                {summary.total_skipped ?? 0}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-[#64748B]">Cancelled tokens</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#B91C1C]">
                {summary.total_cancelled ?? 0}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-[#64748B]">Staff accounts</div>
              <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
                {summary.total_staff ?? 0}
              </div>
            </div>
          </div>

          <section className="lq-panel overflow-x-auto">
            <div className="border-b border-[#E2E8F0] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                Service performance breakdown
              </h2>
            </div>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Service</th>
                  <th className="px-5 py-3 text-right">Avg. Duration</th>
                  <th className="px-5 py-3 text-right">Total Tokens</th>
                  <th className="px-5 py-3 text-right">Completed</th>
                  <th className="px-5 py-3 text-right">Total Appts</th>
                  <th className="px-5 py-3 text-right">Upcoming Appts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {serviceStats.map((s) => (
                  <tr key={s.service_id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#0F172A]">{s.service_name}</div>
                      <div className="text-xs text-[#64748B]">{s.code || s.service_code} · {s.category}</div>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono-data text-[#475569]">
                      {s.avg_duration_minutes} min
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono-data text-[#0F172A]">{s.total_tokens}</td>
                    <td className="px-5 py-3.5 text-right font-mono-data text-[#15803D]">{s.total_completed}</td>
                    <td className="px-5 py-3.5 text-right font-mono-data text-[#0F172A]">{s.total_appointments}</td>
                    <td className="px-5 py-3.5 text-right font-mono-data text-[#1D4ED8]">{s.upcoming_appointments}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="lq-panel overflow-x-auto">
            <div className="border-b border-[#E2E8F0] px-6 py-4">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                Audit log
              </h2>
            </div>
            {(data?.recent_activity || []).length === 0 ? (
              <div className="px-6 py-8 text-sm text-[#64748B]">No recorded events yet.</div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-5 py-3">Event</th>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Details</th>
                    <th className="px-5 py-3">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.recent_activity.map((log) => (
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
