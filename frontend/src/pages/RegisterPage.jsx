import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AlertBanner } from '../components/Feedback';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col justify-center px-6 py-12">
      <div className="lq-panel p-8">
        <h1 className="font-display text-2xl font-bold text-[#0F2744]">Create visitor account</h1>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Book appointments, issue walk-in tokens, and receive turn alerts.
        </p>

        {error ? (
          <div className="mt-5">
            <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-[#0F172A]">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Maya Patel"
              className="lq-input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-[#0F172A]">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@example.com"
              className="lq-input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="reg-phone" className="block text-sm font-medium text-[#0F172A]">
              Phone number (optional)
            </label>
            <input
              id="reg-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 0194"
              className="lq-input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#0F172A]">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="lq-input mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#0F172A]">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="lq-input mt-1.5"
            />
          </div>
          <button type="submit" disabled={busy} className="lq-btn-primary w-full py-2.5 text-sm mt-2">
            {busy ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#E2E8F0] pt-5 text-sm text-[#475569]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#1D4ED8] hover:underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
