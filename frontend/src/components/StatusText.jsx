import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle, PauseCircle, Volume2, PlayCircle } from 'lucide-react';

const STATUS_META = {
  WAITING: { label: 'Waiting', color: 'text-[#B45309]', Icon: Clock },
  CALLED: { label: 'Called', color: 'text-[#1D4ED8]', Icon: Volume2 },
  SERVING: { label: 'Serving', color: 'text-[#0F2744]', Icon: PlayCircle },
  SKIPPED: { label: 'Skipped', color: 'text-[#9A3412]', Icon: AlertCircle },
  COMPLETED: { label: 'Completed', color: 'text-[#15803D]', Icon: CheckCircle2 },
  CANCELLED: { label: 'Cancelled', color: 'text-[#B91C1C]', Icon: XCircle },
  CONFIRMED: { label: 'Confirmed', color: 'text-[#1D4ED8]', Icon: CheckCircle2 },
  CHECKED_IN: { label: 'Checked in', color: 'text-[#0F2744]', Icon: PlayCircle },
  NO_SHOW: { label: 'No show', color: 'text-[#9A3412]', Icon: AlertCircle },
  PAUSED: { label: 'Paused', color: 'text-[#B45309]', Icon: PauseCircle },
  OPEN: { label: 'Open', color: 'text-[#15803D]', Icon: CheckCircle2 },
  ACTIVE: { label: 'Active', color: 'text-[#15803D]', Icon: CheckCircle2 },
  INACTIVE: { label: 'Inactive', color: 'text-[#64748B]', Icon: PauseCircle },
};

/**
 * Unboxed semantic status indicator pairing text + icon + color (never hue-only, zero pill boxes).
 */
export function StatusText({ status, className = '' }) {
  const key = String(status || '').toUpperCase();
  const meta = STATUS_META[key] || { label: key || 'Unknown', color: 'text-[#475569]', Icon: Clock };
  const Icon = meta.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap ${meta.color} ${className}`}>
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
