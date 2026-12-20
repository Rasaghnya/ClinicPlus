import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePolling } from '../hooks/usePolling';
import { StatusText } from '../components/StatusText';
import { AlertBanner, LoadingRows } from '../components/Feedback';

export function WalkInTokenPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialServiceId = searchParams.get('service') || '';

  const [queues, setQueues] = useState([]);
  const [selectedQueueId, setSelectedQueueId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadQueues = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.listQueues();
      const active = (Array.isArray(data) ? data : []).filter((q) => q.is_service_active);
      setQueues(active);
      setSelectedQueueId((prev) => {
        if (prev && active.some((q) => String(q.id) === String(prev))) return prev;
        if (initialServiceId) {
          const match = active.find((q) => String(q.service_id) === String(initialServiceId));
          if (match) return String(match.id);
        }
        return active[0] ? String(active[0].id) : '';
      });
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load queues.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [initialServiceId]);

  useEffect(() => {
    loadQueues(false);
  }, [loadQueues]);

  usePolling(() => loadQueues(true), 5000, true);

  const selectedQueue = queues.find((q) => String(q.id) === String(selectedQueueId));

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', {
        state: { from: selectedQueue ? `/walk-in?service=${selectedQueue.service_id}` : '/walk-in' },
      });
      return;
    }
    if (!selectedQueueId) return;
    setBusy(true);
    setError('');
    try {
      const token = await api.generateToken(selectedQueueId, { notes: notes.trim() });
      navigate(`/tokens/${token.id}`);
    } catch (err) {
      setError(err.message || 'Unable to generate token.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
          Generate walk-in token
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Join a service queue immediately without a prior appointment. Token numbers are issued uniquely and sequentially by the backend.
        </p>
      </div>

      {!user ? (
        <AlertBanner
          type="warning"
          message="Live queues are visible below. Sign in or register to receive your personal digital token."
        />
      ) : null}

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F2744]">Select a service queue</h2>
            <div className="space-y-3">
              {queues.map((q) => {
                const isSelected = String(q.id) === String(selectedQueueId);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setSelectedQueueId(String(q.id))}
                    className={`w-full rounded-xl border p-5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                        : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-xs text-[#64748B]">
                          {q.category} · {q.service_code} · {q.location_desk || 'Main desk'}
                        </div>
                        <div className="mt-1 font-display text-base font-semibold text-[#0F2744]">
                          {q.service_name}
                        </div>
                      </div>
                      <StatusText status={q.is_paused ? 'PAUSED' : 'OPEN'} className="text-xs" />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-[#475569]">
                      <span>
                        Now serving:{' '}
                        <strong className="font-mono-data text-[#0F172A]">
                          {q.current_token_number || '—'}
                        </strong>
                      </span>
                      <span>
                        Waiting: <strong className="font-mono-data text-[#0F172A]">{q.waiting_count}</strong>
                      </span>
                      <span>
                        Est. wait:{' '}
                        <strong className="font-mono-data text-[#0F172A]">
                          {q.estimated_wait_minutes} min
                        </strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleGenerate} className="lq-panel p-6 space-y-5 sticky top-24">
              <h2 className="font-display text-lg font-semibold text-[#0F2744]">Token summary</h2>
              {selectedQueue ? (
                <>
                  <dl className="space-y-3 border-y border-[#E2E8F0] py-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Service</dt>
                      <dd className="font-medium text-right text-[#0F172A]">{selectedQueue.service_name}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Ahead of you</dt>
                      <dd className="font-mono-data font-semibold text-[#0F172A]">
                        {selectedQueue.waiting_count + (selectedQueue.current_token_number ? 1 : 0)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Avg. service time</dt>
                      <dd className="font-mono-data text-[#0F172A]">{selectedQueue.avg_duration_minutes} min</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Estimated wait</dt>
                      <dd className="font-mono-data font-semibold text-[#0F2744]">
                        ~{selectedQueue.estimated_wait_minutes} min
                      </dd>
                    </div>
                  </dl>

                  {selectedQueue.is_paused ? (
                    <AlertBanner
                      type="warning"
                      message={selectedQueue.pause_reason || 'This queue is temporarily paused. You can still take a token and wait for service to resume.'}
                    />
                  ) : null}

                  <div>
                    <label htmlFor="walkin-notes" className="block text-xs font-medium text-[#475569]">
                      Optional note for desk staff
                    </label>
                    <textarea
                      id="walkin-notes"
                      rows={3}
                      maxLength={500}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Purpose of visit…"
                      className="lq-input mt-1.5"
                    />
                  </div>

                  <p className="text-xs leading-relaxed text-[#64748B]">
                    Estimated wait times are calculated from current queue length and average service duration. They are approximate.
                  </p>

                  <button type="submit" disabled={busy} className="lq-btn-primary w-full py-2.5 text-sm">
                    {!user ? 'Sign In to Generate Token' : busy ? 'Issuing token…' : 'Issue My Token'}
                  </button>

                  {!user ? (
                    <p className="text-center text-xs text-[#64748B]">
                      Need an account?{' '}
                      <Link to="/register" className="font-semibold text-[#1D4ED8] hover:underline">
                        Register free
                      </Link>
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-[#64748B]">No active queues available right now.</p>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
