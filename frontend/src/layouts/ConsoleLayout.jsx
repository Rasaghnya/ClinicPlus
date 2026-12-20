import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ListOrdered,
  History,
  Settings2,
  Users,
  CalendarClock,
  BarChart3,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ConsoleLayout({ mode = 'staff' }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  const navItems =
    mode === 'admin'
      ? [
          { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
          { to: '/admin/services', label: 'Services', icon: Settings2 },
          { to: '/admin/staff', label: 'Staff & Visitors', icon: Users },
          { to: '/admin/appointments', label: 'Appointments', icon: CalendarClock },
          { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
          { to: '/staff/queue', label: 'Live Queues', icon: ListOrdered },
        ]
      : [
          { to: '/staff', label: 'Overview', icon: LayoutDashboard, end: true },
          { to: '/staff/queue', label: 'Live Queue', icon: ListOrdered },
          { to: '/staff/history', label: 'Queue History', icon: History },
          ...(isAdmin ? [{ to: '/admin', label: 'Admin Console', icon: Settings2 }] : []),
        ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] text-[#0F172A]">
      {/* Mobile backdrop */}
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-30 bg-[#0F172A]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Fixed 256px sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#1E3A5F] bg-[#0F2744] text-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <Link
            to={mode === 'admin' ? '/admin' : '/staff'}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            LiveQueue
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-300 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <Link
            to={mode === 'admin' ? '/admin/profile' : '/staff/profile'}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/10"
          >
            <UserCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{user?.full_name || user?.email}</span>
          </Link>
          <div className="px-3 text-xs text-slate-300">
            {user?.role === 'ADMIN' ? 'Administrator' : 'Staff Member'}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#475569] hover:bg-[#F1F5F9] lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#64748B] truncate">
              {mode === 'admin' ? 'Administration Console' : 'Staff Desk Console'}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="text-sm font-medium text-[#475569] hover:text-[#0F2744] whitespace-nowrap"
            >
              Public Site
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
