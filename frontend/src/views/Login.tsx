import React, { FC, FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

import { login, isAuthenticated } from '../utils/auth';
import { ThemeToggle } from '../components/ThemeToggle';

export const Login: FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await login(email, password);
      if (data) {
        navigate('/teams', { replace: true });
      }
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(String(err));
      }
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated()) {
    return <Navigate to="/teams" replace />;
  }

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-border bg-card p-8 shadow-2xl shadow-black/5">
        <div className="space-y-1 text-center">
          <p className="text-sm font-semibold tracking-wide text-primary">Welcome back</p>
          <h1 className="text-2xl font-semibold">Sign in to your account</h1>
          <p className="text-muted-foreground text-sm">
            Access the same dashboard experience as the DevMetrics preview.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <label className="space-y-2 text-sm font-medium">
            <span>Email</span>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-base outline-none transition focus:border-primary"
              autoComplete="email"
              autoFocus
            />
          </label>

          <label className="space-y-2 text-sm font-medium">
            <span>Password</span>
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              required
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-base outline-none transition focus:border-primary"
              autoComplete="current-password"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-primary px-4 py-3 text-base font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Login'}
          </button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          Need an account?{' '}
          <button
            type="button"
            className="font-semibold text-primary"
            onClick={() => navigate('/signup')}
          >
            Sign Up
          </button>
        </div>
      </div>
    </div>
  );
};
