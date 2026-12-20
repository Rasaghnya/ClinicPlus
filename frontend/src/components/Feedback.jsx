import React from 'react';

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
      {Icon ? (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#475569]">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#64748B]">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadingRows({ count = 4 }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="h-14 animate-pulse rounded-lg bg-[#E2E8F0]/60" />
      ))}
    </div>
  );
}

export function AlertBanner({ type = 'error', message, onDismiss }) {
  if (!message) return null;
  const styles =
    type === 'success'
      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D]'
      : type === 'warning'
      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]'
      : 'border-[#FECACA] bg-[#FEF2F2] text-[#7F1D1D]';

  return (
    <div className={`flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm ${styles}`} role="alert">
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-semibold underline-offset-2 hover:underline whitespace-nowrap shrink-0"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  );
}
