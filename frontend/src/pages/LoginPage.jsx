import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, getHomePathForRole } from '../context/AuthContext';
import { AlertBanner } from '../components/Feedback';

export function LoginPage() {
  const { login, setupAdmin, setupAvailable } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from;

  const [mode, setMode] = useState('login'); // 'login' | 'admin_setup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      const target = fromPath && fromPath !== '/login' ? fromPath : getHomePathForRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSetup = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await setupAdmin({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not initialize administrator account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col justify-center px-6 py-12">
      <div className="lq-panel p-8">
        <h1 className="font-display text-2xl font-bold text-[#0F2744]">
          {mode === 'admin_setup' ? 'Initial administrator setup' : 'Sign in to LiveQueue'}
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          {mode === 'admin_setup'
            ? 'No administrator exists yet. Create your secure administrator account to unlock service and staff management.'
            : 'Use your visitor, staff, or administrator credentials.'}
        </p>

        {error ? (
          <div className="mt-5">
            <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
          </div>
        ) : null}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#0F172A]">
                Email or username
              </label>
              <input
                id="login-email"
                type="text"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="lq-input mt-1.5"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A]">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="lq-input mt-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="lq-btn-primary w-full py-2.5 text-sm mt-2"
            >
              {busy ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleAdminSetup} className="mt-6 space-y-4">
            <div>
              <label htmlFor="setup-name" className="block text-sm font-medium text-[#0F172A]">
                Full name
              </label>
              <input
                id="setup-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Administrator name"
                className="lq-input mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="setup-email" className="block text-sm font-medium text-[#0F172A]">
                Work email
              </label>
              <input
                id="setup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@organization.org"
                className="lq-input mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="setup-phone" className="block text-sm font-medium text-[#0F172A]">
                Phone (optional)
              </label>
              <input
                id="setup-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 0100"
                className="lq-input mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="setup-password" className="block text-sm font-medium text-[#0F172A]">
                Password (min. 8 characters)
              </label>
              <input
                id="setup-password"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="lq-input mt-1.5"
              />
            </div>
            <button type="submit" disabled={busy} className="lq-btn-primary w-full py-2.5 text-sm mt-2">
              {busy ? 'Creating administrator…' : 'Create Administrator Account'}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-[#E2E8F0] pt-5 space-y-3 text-sm text-[#475569]">
          {mode === 'login' ? (
            <p>
              New visitor?{' '}
              <Link to="/register" className="font-semibold text-[#1D4ED8] hover:underline underline-offset-4">
                Create an account
              </Link>
            </p>
          ) : (
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className="font-semibold text-[#1D4ED8] hover:underline underline-offset-4"
            >
              Back to standard sign in
            </button>
          )}

          {setupAvailable && mode === 'login' ? (
            <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A8A]">
              <p className="font-semibold">First-time setup available</p>
              <p className="mt-1 leading-relaxed">
                This database does not have an administrator account yet.
              </p>
              <button
                type="button"
                onClick={() => { setMode('admin_setup'); setError(''); }}
                className="mt-2 font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF]"
              >
                Claim initial administrator account
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
