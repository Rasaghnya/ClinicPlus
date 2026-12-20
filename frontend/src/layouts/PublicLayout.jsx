import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth, getHomePathForRole } from '../context/AuthContext';

export function PublicLayout() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract: Brand wordmark — 4 concise links — 1 primary action */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#0F2744] whitespace-nowrap shrink-0"
          >
            LiveQueue
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <Link to="/services" className="hover:text-[#0F2744] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Services
            </Link>
            <a href="/#how-it-works" className="hover:text-[#0F2744] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              How It Works
            </a>
            <Link to="/appointments/book" className="hover:text-[#0F2744] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Book Visit
            </Link>
            <Link to="/walk-in" className="hover:text-[#0F2744] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Walk-in Token
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <Link
                to={getHomePathForRole(user.role)}
                className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="lq-btn-primary px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 text-sm text-[#64748B] sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-[#0F2744]">LiveQueue</span>
            <span aria-hidden="true">·</span>
            <span>Digital queue &amp; appointment platform for service centres</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/services" className="hover:text-[#0F2744] whitespace-nowrap">Services</Link>
            <Link to="/register" className="hover:text-[#0F2744] whitespace-nowrap">Create Account</Link>
            <Link to="/login" className="hover:text-[#0F2744] whitespace-nowrap">Staff Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
