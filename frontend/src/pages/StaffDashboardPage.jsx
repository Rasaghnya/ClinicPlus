import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../services/api';
import { usePolling } from '../hooks/usePolling';
import { StatusText } from '../components/StatusText';
import { AlertBanner, LoadingRows } from '../components/Feedback';

export function StaffDashboardPage() {
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQueues = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listQueues();
      setQueues(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load queues.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueues(false);
  }, [loadQueues]);

  usePolling(() => loadQueues(true), 5000, true);

  const totalWaiting = queues.reduce((s, q) => s + (q.waiting_count || 0), 0);
  const totalCompleted = queues.reduce((s, q) => s + (q.completed_count || 0), 0);
  const pausedCount = queues.filter((q) => q.is_paused).length;
  const servingCount = queues.filter((q) => Boolean(q.current_token_number)).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Staff desk overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Live status across every service queue. Refreshes every 5 seconds.
          </p>
        </div>
        <Link to="/staff/queue" className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap">
          Open Live Queue Control
        </Link>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {/* Flat KPI row */}
      <div className="lq-panel grid grid-cols-2 divide-y divide-[#E2E8F0] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">Waiting now</div>
          <div className="mt-1 font-mono-data text-3xl font-semibold text-[#0F2744]">
            {loading ? '—' : totalWaiting}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">Currently serving</div>
          <div className="mt-1 font-mono-data text-3xl font-semibold text-[#0F2744]">
            {loading ? '—' : servingCount}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">Completed today</div>
          <div className="mt-1 font-mono-data text-3xl font-semibold text-[#15803D]">
            {loading ? '—' : totalCompleted}
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#64748B]">Paused queues</div>
          <div className="mt-1 font-mono-data text-3xl font-semibold text-[#B45309]">
            {loading ? '—' : pausedCount}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Serving</th>
                <th className="px-5 py-3">Next</th>
                <th className="px-5 py-3 text-right">Waiting</th>
                <th className="px-5 py-3 text-right">Completed</th>
                <th className="px-5 py-3 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {queues.map((q) => (
                <tr key={q.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-[#0F172A]">{q.service_name}</div>
                    <div className="text-xs text-[#64748B]">
                      {q.service_code} · {q.location_desk || 'Main desk'}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <StatusText status={q.is_paused ? 'PAUSED' : 'OPEN'} className="text-xs" />
                  </td>
                  <td className="px-5 py-4 font-mono-data font-semibold text-[#0F2744]">
                    {q.current_token_number || '—'}
                  </td>
                  <td className="px-5 py-4 font-mono-data text-[#475569]">
                    {q.next_token_number || '—'}
                  </td>
                  <td className="px-5 py-4 text-right font-mono-data font-medium text-[#0F172A]">
                    {q.waiting_count}
                  </td>
                  <td className="px-5 py-4 text-right font-mono-data text-[#15803D]">
                    {q.completed_count}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/staff/queue?queue=${q.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      <span>Manage</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
