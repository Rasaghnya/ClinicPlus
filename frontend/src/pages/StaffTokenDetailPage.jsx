import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { AlertBanner, LoadingRows } from '../components/Feedback';

export function StaffTokenDetailPage() {
  const { id } = useParams();
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadToken = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getToken(id);
      setToken(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load token.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  const act = async (fn, msg) => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const updated = await fn();
      setToken(updated);
      setFeedback(msg);
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingRows count={4} />;
  if (!token) return <AlertBanner type="error" message={error || 'Token not found.'} />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to={`/staff/queue?queue=${token.queue}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F2744]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Live Queue</span>
      </Link>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}

      <div className="lq-panel p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-[#64748B]">
              {token.service_name} · {token.service_code}
            </div>
            <h1 className="mt-1 font-mono-data text-4xl font-semibold text-[#0F2744]">
              {token.token_number}
            </h1>
          </div>
          <StatusText status={token.status} className="text-base" />
        </div>

        <dl className="grid grid-cols-1 gap-5 border-y border-[#E2E8F0] py-6 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#64748B]">Visitor</dt>
            <dd className="mt-1 font-semibold text-[#0F172A]">{token.visitor_name}</dd>
            <dd className="text-xs text-[#64748B]">{token.visitor_email}</dd>
            {token.visitor_phone ? <dd className="text-xs text-[#64748B]">{token.visitor_phone}</dd> : null}
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Appointment link</dt>
            <dd className="mt-1 font-mono-data text-[#0F172A]">
              {token.appointment_code || 'Walk-in (no appointment)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Issued</dt>
            <dd className="mt-1 font-mono-data text-[#475569]">{formatDateTime(token.created_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Handled by</dt>
            <dd className="mt-1 text-[#0F172A]">{token.handled_by_name || 'Unassigned'}</dd>
          </div>
          {token.called_at ? (
            <div>
              <dt className="text-xs text-[#64748B]">Called at</dt>
              <dd className="mt-1 font-mono-data text-[#475569]">{formatDateTime(token.called_at)}</dd>
            </div>
          ) : null}
          {token.completed_at ? (
            <div>
              <dt className="text-xs text-[#64748B]">Completed at</dt>
              <dd className="mt-1 font-mono-data text-[#15803D]">{formatDateTime(token.completed_at)}</dd>
            </div>
          ) : null}
          {token.notes ? (
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#64748B]">Notes</dt>
              <dd className="mt-1 text-[#0F172A]">{token.notes}</dd>
            </div>
          ) : null}
        </dl>

        <div className="flex flex-wrap gap-3">
          {token.status === 'WAITING' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.callToken(token.id), 'Token called.')}
              className="lq-btn-primary px-4 py-2 text-sm"
            >
              Call Token
            </button>
          ) : null}
          {token.status === 'CALLED' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.startToken(token.id), 'Started serving.')}
              className="lq-btn-accent px-4 py-2 text-sm"
            >
              Start Serving
            </button>
          ) : null}
          {['CALLED', 'SERVING'].includes(token.status) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.completeToken(token.id), 'Token marked completed.')}
              className="bg-[#15803D] hover:bg-[#166534] text-white font-semibold rounded-lg px-4 py-2 text-sm"
            >
              Complete
            </button>
          ) : null}
          {['WAITING', 'CALLED', 'SERVING'].includes(token.status) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.skipToken(token.id), 'Token skipped.')}
              className="lq-btn-secondary px-4 py-2 text-sm"
            >
              Skip
            </button>
          ) : null}
          {token.status === 'SKIPPED' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.requeueToken(token.id), 'Returned token to waiting queue.')}
              className="lq-btn-accent px-4 py-2 text-sm"
            >
              Return to Queue
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
