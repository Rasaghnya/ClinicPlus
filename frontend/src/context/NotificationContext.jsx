import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { usePolling } from '../hooks/usePolling';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const lastSeenIdRef = useRef(null);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      lastSeenIdRef.current = null;
      return;
    }
    if (!silent) setLoading(true);
    try {
      const data = await api.listNotifications(false);
      const list = data.results || [];
      setNotifications(list);
      setUnreadCount(data.unread_count || 0);

      // Optional browser notification when new unread item arrives
      if (
        list.length > 0 &&
        lastSeenIdRef.current !== null &&
        list[0].id > lastSeenIdRef.current &&
        !list[0].is_read &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(list[0].title, { body: list[0].message });
        } catch {
          // Ignore browser notification restrictions inside iframes
        }
      }
      if (list.length > 0) {
        lastSeenIdRef.current = list[0].id;
      }
    } catch {
      // Keep previous list on transient network failure
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  usePolling(() => fetchNotifications(true), 10000, Boolean(user));

  const markRead = useCallback(async (id) => {
    await api.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n))
    );
    setUnreadCount((prev) => Math.max(prev - 1, 0));
  }, []);

  const markAllRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }, []);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refresh: () => fetchNotifications(false),
        markRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside NotificationProvider');
  return ctx;
}
