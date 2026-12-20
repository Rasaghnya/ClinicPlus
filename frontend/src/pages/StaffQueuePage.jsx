import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pause, Play, Search, SkipForward, CheckCircle2, Volume2, ListOrdered } from 'lucide-react';
import { api } from '../services/api';
import { usePolling } from '../hooks/usePolling';
import { formatDateTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function StaffQueuePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueueId = searchParams.get('queue') || '';

  const [queues, setQueues] = useState([]);
  const [selectedQueueId, setSelectedQueueId] = useState(initialQueueId);
  const [queueStatus, setQueueStatus] = useState(null);
  const [search, setSearch] = useState('');
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadQueues = useCallback(async () => {
    const data = await api.listQueues();
    const list = Array.isArray(data) ? data : [];
    setQueues(list);
    setSelectedQueueId((prev) => {
      if (prev && list.some((q) => String(q.id) === String(prev))) return prev;
      return list[0] ? String(list[0].id) : '';
    });
    return list;
  }, []);

  const loadStatus = useCallback(
    async (qId, silent = false) => {
      if (!qId) return;
      if (!silent) setLoading(true);
      try {
        const params = search.trim() ? { search: search.trim() } : {};
        const statusResp = await api.getQueueStatus(qId, params);
        setQueueStatus(statusResp);
        setError('');
      } catch (err) {
        if (!silent) setError(err.message || 'Unable to load queue status.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [search]
  );

  useEffect(() => {
    (async () => {
      try {
        const list = await loadQueues();
        const target =
          (initialQueueId && list.some((q) => String(q.id) === String(initialQueueId))
            ? initialQueueId
            : list[0]?.id) || '';
        if (target) await loadStatus(String(target), false);
      } catch (err) {
        setError(err.message || 'Could not load queues.');
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (selectedQueueId) {
      setSearchParams({ queue: selectedQueueId }, { replace: true });
      loadStatus(selectedQueueId, false);
    }
  }, [selectedQueueId, search]);

  usePolling(() => loadStatus(selectedQueueId, true), 5000, Boolean(selectedQueueId));

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await fn();
      setFeedback(successMsg);
      await loadStatus(selectedQueueId, true);
      await loadQueues();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const currentToken = queueStatus?.current_token || null;
  const waitingTokens = queueStatus?.waiting_tokens || [];

  const handlePauseSubmit = async (e) => {
    e.preventDefault();
    await runAction(
      () => api.pauseQueue(selectedQueueId, pauseReason.trim() || 'Temporarily paused by staff.'),
      'Queue paused.'
    );
    setPauseModalOpen(false);
    setPauseReason('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Service Switcher */}
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Live queue management
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Call, serve, skip, complete, or pause tokens. All transitions are atomically validated on the backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <select
            aria-label="Select service queue"
            value={selectedQueueId}
            onChange={(e) => setSelectedQueueId(e.target.value)}
            className="lq-input w-full sm:w-72"
          >
            {queues.map((q) => (
              <option key={q.id} value={q.id}>
                {q.service_name} ({q.waiting_count} waiting)
              </option>
            ))}
          </select>

          {queueStatus?.is_paused ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(() => api.resumeQueue(selectedQueueId), 'Queue resumed.')}
              className="lq-btn-accent inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>Resume Queue</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || !selectedQueueId}
              onClick={() => setPauseModalOpen(true)}
              className="lq-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap"
            >
              <Pause className="h-4 w-4" />
              <span>Pause Queue</span>
            </button>
          )}
        </div>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}
      {queueStatus?.is_paused ? (
        <AlertBanner
          type="warning"
          message={`Queue is paused: ${queueStatus.pause_reason || 'No reason provided.'}`}
        />
      ) : null}

      {loading && !queueStatus ? (
        <LoadingRows count={5} />
      ) : queueStatus ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Active Desk Panel */}
          <section className="xl:col-span-5 space-y-6">
            <div className="lq-panel p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B]">
                  {queueStatus.service_code} · {queueStatus.location_desk || 'Main desk'}
                </span>
                <StatusText status={queueStatus.is_paused ? 'PAUSED' : 'OPEN'} className="text-xs" />
              </div>

              <div className="mt-5">
                <div className="text-xs text-[#64748B]">Currently active token</div>
                <div className="mt-1 font-mono-data text-5xl font-semibold text-[#0F2744]">
                  {currentToken ? currentToken.token_number : '—'}
                </div>
                {currentToken ? (
                  <div className="mt-3 space-y-1 text-sm text-[#475569]">
                    <StatusText status={currentToken.status} />
                    <div className="font-medium text-[#0F172A] pt-1">{currentToken.visitor_name}</div>
                    <div className="text-xs text-[#64748B]">{currentToken.visitor_email}</div>
                    {currentToken.appointment_code ? (
                      <div className="text-xs font-mono-data text-[#1D4ED8]">
                        Appointment {currentToken.appointment_code}
                      </div>
                    ) : null}
                    {currentToken.notes ? (
                      <p className="mt-2 rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#475569] border border-[#E2E8F0]">
                        {currentToken.notes}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-[#64748B]">
                    No token is currently called or serving.
                  </p>
                )}
              </div>

              <div className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-6">
                {!currentToken ? (
                  <button
                    type="button"
                    disabled={busy || queueStatus.is_paused || queueStatus.waiting_count === 0}
                    onClick={() =>
                      runAction(
                        () => api.callNextToken(selectedQueueId),
                        'Next token called.'
                      )
                    }
                    className="lq-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>
                      Call Next{queueStatus.next_token_number ? ` (${queueStatus.next_token_number})` : ''}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentToken.status === 'CALLED' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(() => api.startToken(currentToken.id), `Now serving ${currentToken.token_number}.`)
                        }
                        className="lq-btn-accent inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm sm:col-span-2"
                      >
                        <Play className="h-4 w-4" />
                        <span>Start Serving</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => api.completeToken(currentToken.id),
                          `Completed ${currentToken.token_number}.`
                        )
                      }
                      className="bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm disabled:opacity-55"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Complete</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(() => api.skipToken(currentToken.id), `Skipped ${currentToken.token_number}.`)
                      }
                      className="lq-btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm"
                    >
                      <SkipForward className="h-4 w-4" />
                      <span>Skip</span>
                    </button>
                  </div>
                )}

                {currentToken ? (
                  <Link
                    to={`/staff/tokens/${currentToken.id}`}
                    className="block text-center text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-4 pt-1"
                  >
                    View full token details
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="lq-panel grid grid-cols-3 divide-x divide-[#E2E8F0]">
              <div className="p-4 text-center">
                <div className="text-xs text-[#64748B]">Waiting</div>
                <div className="mt-1 font-mono-data text-2xl font-semibold text-[#B45309]">
                  {queueStatus.waiting_count}
                </div>
              </div>
              <div className="p-4 text-center">
                <div className="text-xs text-[#64748B]">Completed</div>
                <div className="mt-1 font-mono-data text-2xl font-semibold text-[#15803D]">
                  {queueStatus.completed_count}
                </div>
              </div>
              <div className="p-4 text-center">
                <div className="text-xs text-[#64748B]">Skipped</div>
                <div className="mt-1 font-mono-data text-2xl font-semibold text-[#64748B]">
                  {queueStatus.skipped_count}
                </div>
              </div>
            </div>
          </section>

          {/* Waiting Queue List */}
          <section className="xl:col-span-7 space-y-4">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">
                Waiting visitors ({queueStatus.waiting_count})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search token or visitor…"
                  className="lq-input py-2 pl-9 text-sm"
                />
              </div>
            </div>

            {waitingTokens.length === 0 ? (
              <EmptyState
                icon={ListOrdered}
                title="Queue is clear"
                description={
                  search
                    ? 'No waiting visitors match your search.'
                    : 'New walk-in tokens and checked-in appointments will appear here automatically.'
                }
              />
            ) : (
              <div className="lq-panel overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Pos</th>
                      <th className="px-4 py-3">Token</th>
                      <th className="px-4 py-3">Visitor</th>
                      <th className="px-4 py-3">Issued</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {waitingTokens.map((tok) => (
                      <tr key={tok.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-mono-data text-[#64748B]">#{tok.position}</td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/staff/tokens/${tok.id}`}
                            className="font-mono-data font-semibold text-[#0F2744] hover:text-[#1D4ED8] hover:underline"
                          >
                            {tok.token_number}
                          </Link>
                          {tok.appointment_code ? (
                            <div className="text-[11px] text-[#1D4ED8]">Appointment</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0F172A]">{tok.visitor_name}</div>
                          <div className="text-xs text-[#64748B]">{tok.visitor_email}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-data text-xs text-[#64748B] whitespace-nowrap">
                          {formatDateTime(tok.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={busy || Boolean(currentToken) || queueStatus.is_paused}
                            onClick={() =>
                              runAction(() => api.callToken(tok.id), `Called ${tok.token_number}.`)
                            }
                            className="text-xs font-semibold text-[#1D4ED8] hover:underline disabled:opacity-40"
                          >
                            Call
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(() => api.skipToken(tok.id), `Skipped ${tok.token_number}.`)
                            }
                            className="text-xs font-semibold text-[#9A3412] hover:underline disabled:opacity-40"
                          >
                            Skip
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Pause Reason Modal */}
      {pauseModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handlePauseSubmit} className="lq-panel w-full max-w-md p-6 shadow-xl space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0F2744]">Pause queue</h2>
            <p className="text-sm text-[#475569]">
              Waiting visitors will be notified that service is temporarily paused.
            </p>
            <div>
              <label htmlFor="pause-reason" className="block text-xs font-medium text-[#475569]">
                Reason (shown to visitors)
              </label>
              <input
                id="pause-reason"
                type="text"
                maxLength={255}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="Shift change — resuming in 10 minutes"
                className="lq-input mt-1.5"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPauseModalOpen(false)}
                className="lq-btn-secondary px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className="lq-btn-primary px-4 py-2 text-sm">
                Pause Queue
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
