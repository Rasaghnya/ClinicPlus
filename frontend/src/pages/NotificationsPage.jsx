import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { formatDateTime } from '../services/media';
import { AlertBanner, EmptyState, LoadingRows } from '../components/Feedback';

export function NotificationsPage() {
  const { notifications, unreadCount, loading, markRead, markAllRead } = useNotifications();
  const [browserState, setBrowserState] = useState(
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const [feedback, setFeedback] = useState('');

  const enableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await window.Notification.requestPermission();
    setBrowserState(perm);
    if (perm === 'granted') {
      setFeedback('Browser notifications enabled for incoming turn alerts.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2744] sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            In-app updates for bookings, tokens, approaching turns, and desk calls. {unreadCount} unread.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {browserState === 'default' ? (
            <button
              type="button"
              onClick={enableBrowserAlerts}
              className="lq-btn-secondary px-3.5 py-2 text-xs whitespace-nowrap"
            >
              Enable Browser Alerts
            </button>
          ) : null}
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="lq-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
          ) : null}
        </div>
      </div>

      {feedback ? <AlertBanner type="success" message={feedback} onDismiss={() => setFeedback('')} /> : null}

      {loading ? (
        <LoadingRows count={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You are all caught up"
          description="Notifications appear automatically when you book an appointment, generate a token, or approach your turn."
        />
      ) : (
        <div className="lq-panel divide-y divide-[#E2E8F0]">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-start ${
                item.is_read ? 'bg-white' : 'bg-[#EFF6FF]/40'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-sm ${item.is_read ? 'font-medium text-[#334155]' : 'font-semibold text-[#0F2744]'}`}>
                    {item.title}
                  </span>
                  {!item.is_read ? (
                    <span className="text-xs font-semibold text-[#1D4ED8]">Unread</span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-[#475569]">{item.message}</p>
                <div className="mt-2 text-xs font-mono-data text-[#94A3B8]">
                  {formatDateTime(item.created_at)}
                </div>
              </div>
              {!item.is_read ? (
                <button
                  type="button"
                  onClick={() => markRead(item.id)}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline underline-offset-4 shrink-0"
                >
                  Mark read
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
