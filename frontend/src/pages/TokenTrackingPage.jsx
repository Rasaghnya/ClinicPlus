import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { usePolling } from '../hooks/usePolling';
import { formatDateTime } from '../services/media';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AlertBanner, LoadingRows } from '../components/Feedback';

const STEPS = ['WAITING', 'CALLED', 'SERVING', 'COMPLETED'];

export function TokenTrackingPage() {
  const { id } = useParams();
  const [token, setToken] = useState(null);
  const [queueStatus, setQueueStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadToken = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const tok = await api.getToken(id);
      setToken(tok);
      const qStatus = await api.getQueueStatus(tok.queue);
      setQueueStatus(qStatus);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Unable to load token details.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadToken(false);
  }, [loadToken]);

  const isActive = token && ['WAITING', 'CALLED', 'SERVING'].includes(token.status);
  usePolling(() => loadToken(true), 5000, Boolean(isActive));

  const handleCancel = async () => {
    setCancelling(true);
    setError('');
    try {
      const updated = await api.cancelToken(id);
      setToken(updated);
      setCancelOpen(false);
    } catch (err) {
      setError(err.message || 'Could not cancel token.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <LoadingRows count={4} />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <AlertBanner type="error" message={error || 'Token not found.'} />
        <Link to="/dashboard" className="lq-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </Link>
      </div>
    );
  }

  const currentStepIndex = STEPS.indexOf(token.status);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F2744]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </Link>
        <button
          type="button"
          onClick={() => loadToken(false)}
          className="lq-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh now</span>
        </button>
      </div>

      {error ? <AlertBanner type="error" message={error} onDismiss={() => setError('')} /> : null}
      {token.queue_is_paused ? (
        <AlertBanner
          type="warning"
          message={`Queue paused: ${token.queue_pause_reason || 'Service is temporarily paused by staff.'}`}
        />
      ) : null}
      {token.status === 'CALLED' ? (
        <AlertBanner
          type="success"
          message={`Your token ${token.token_number} has been called! Please proceed to ${token.location_desk || 'the service desk'}.`}
        />
      ) : null}

      <div className="lq-panel p-6 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs text-[#64748B]">
              {token.service_name} · {token.location_desk || 'Main desk'}
            </div>
            <h1 className="mt-1 font-mono-data text-4xl font-semibold text-[#0F2744] sm:text-5xl">
              {token.token_number}
            </h1>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <StatusText status={token.status} className="text-base" />
            <span className="text-xs text-[#64748B] font-mono-data">
              Issued {formatDateTime(token.created_at)}
            </span>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-6 border-y border-[#E2E8F0] py-6 sm:grid-cols-4">
          <div>
            <div className="text-xs text-[#64748B]">Now serving</div>
            <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
              {queueStatus?.current_token?.token_number || '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Your position</div>
            <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
              {token.status === 'WAITING' ? `#${token.position}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">People ahead</div>
            <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
              {token.status === 'WAITING' ? token.people_ahead : 0}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">Estimated wait</div>
            <div className="mt-1 font-mono-data text-2xl font-semibold text-[#0F2744]">
              {token.status === 'WAITING' ? `~${token.estimated_wait_minutes} min` : '0 min'}
            </div>
          </div>
        </div>

        {/* Clean Progress Stepper */}
        {currentStepIndex >= 0 ? (
          <div className="mt-6">
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((step, idx) => {
                const reached = idx <= currentStepIndex;
                return (
                  <div key={step} className="space-y-2">
                    <div className={`h-1.5 rounded-full ${reached ? 'bg-[#1D4ED8]' : 'bg-[#E2E8F0]'}`} />
                    <div className={`text-xs font-medium ${reached ? 'text-[#0F2744]' : 'text-[#94A3B8]'}`}>
                      {step.charAt(0) + step.slice(1).toLowerCase()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[#E2E8F0] pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-[#64748B]">
            Updates automatically every 5 seconds while your token is active. Waiting times are estimates, not guaranteed arrival times.
          </p>
          {token.status === 'WAITING' ? (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="lq-btn-danger px-4 py-2 text-sm whitespace-nowrap"
            >
              Cancel Token
            </button>
          ) : null}
        </div>
      </div>

      {/* Upcoming queue preview */}
      {queueStatus?.waiting_tokens?.length > 0 ? (
        <div className="lq-panel p-6">
          <h2 className="font-display text-base font-semibold text-[#0F2744]">
            Waiting line snapshot ({queueStatus.waiting_count} waiting)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                <tr>
                  <th className="py-2 pr-4">Position</th>
                  <th className="py-2 pr-4">Token</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {queueStatus.waiting_tokens.slice(0, 10).map((row) => {
                  const isMine = row.token_number === token.token_number;
                  return (
                    <tr key={row.id} className={isMine ? 'bg-[#EFF6FF]/60' : ''}>
                      <td className="py-2.5 pr-4 font-mono-data text-[#475569]">
                        #{row.position || '—'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono-data font-semibold text-[#0F2744]">
                        {row.token_number}
                        {isMine ? <span className="ml-2 text-xs font-normal text-[#1D4ED8]">(You)</span> : null}
                      </td>
                      <td className="py-2.5">
                        <StatusText status={row.status} className="text-xs" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel queue token?"
        message={`Are you sure you want to cancel token ${token.token_number}? Your place in line will be released immediately.`}
        confirmLabel="Yes, cancel token"
        variant="danger"
        busy={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
