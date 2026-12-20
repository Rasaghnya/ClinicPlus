import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function StaffHistoryPage() {
  const [rows, setRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const data = await api.getQueueHistory(params);
      setRows(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load queue history.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
          Queue history
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Search past and current tokens across all services.
        </p>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search token, visitor, email…"
            className="lq-input pl-9"
          />
        </div>

        <select
          aria-label="Filter by token status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="lq-input w-full md:w-52"
        >
          <option value="">All statuses</option>
          <option value="WAITING">Waiting</option>
          <option value="CALLED">Called</option>
          <option value="SERVING">Serving</option>
          <option value="COMPLETED">Completed</option>
          <option value="SKIPPED">Skipped</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loading ? (
        <LoadingRows count={5} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No token records found"
          description="Try widening your status filter or clearing the search."
        />
      ) : (
        <div className="lq-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Token</th>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Visitor</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Handled By</th>
                <th className="px-5 py-3">Issued</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((tok) => (
                <tr key={tok.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/staff/tokens/${tok.id}`}
                      className="font-mono-data font-semibold text-[#0F2744] hover:text-[#1D4ED8] hover:underline"
                    >
                      {tok.token_number}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-[#334155]">{tok.service_name}</td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-[#0F172A]">{tok.visitor_name}</div>
                    <div className="text-xs text-[#64748B]">{tok.visitor_email}</div>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={tok.status} className="text-xs" />
                  </td>
                  <td className="px-5 py-3.5 text-[#475569]">{tok.handled_by_name || '—'}</td>
                  <td className="px-5 py-3.5 font-mono-data text-xs text-[#64748B] whitespace-nowrap">
                    {formatDateTime(tok.created_at)}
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
