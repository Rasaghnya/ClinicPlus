import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

const VISITOR_LINKS = [
  { to: '/dashboard', label: 'Overview', end: true },
  { to: '/services', label: 'Services' },
  { to: '/appointments/book', label: 'Book Visit' },
  { to: '/walk-in', label: 'Walk-in' },
  { to: '/history', label: 'History' },
];

export function VisitorLayout() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
          <div className="flex items-center gap-8 min-w-0">
            <Link
              to="/dashboard"
              className="font-display text-lg font-bold tracking-tight text-[#0F2744] whitespace-nowrap shrink-0"
            >
              LiveQueue
            </Link>

            <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
              {VISITOR_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 py-1 ${
                      isActive
                        ? 'text-[#0F2744] border-b-2 border-[#1D4ED8]'
                        : 'text-[#475569] hover:text-[#0F2744]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden sm:flex items-center gap-4 shrink-0">
            <Link
              to="/notifications"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F2744] whitespace-nowrap shrink-0"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {unreadCount > 0 ? (
                <span className="font-mono-data text-xs font-semibold text-[#1D4ED8]">
                  {unreadCount}
                </span>
              ) : null}
            </Link>

            <Link
              to="/profile"
              className="text-sm font-medium text-[#0F172A] hover:underline underline-offset-4 whitespace-nowrap shrink-0 max-w-[160px] truncate"
            >
              {user?.full_name || user?.email}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="lq-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Sign Out</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex lg:hidden items-center justify-center rounded-lg p-2 text-[#475569] hover:bg-[#F1F5F9]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {VISITOR_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#475569] hover:bg-[#F1F5F9]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/notifications"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9]"
              >
                Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9]"
              >
                Profile
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                Sign Out
              </button>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
