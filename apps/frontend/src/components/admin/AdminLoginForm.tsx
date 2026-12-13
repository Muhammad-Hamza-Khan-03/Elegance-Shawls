'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';

export const AdminLoginForm = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = useMemo(() => searchParams.get('next') || '/admin/dashboard', [searchParams]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.detail || 'Unable to sign in.');
      }

      router.replace(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="admin-email" className="mb-2 block text-sm font-bold">
          Email
        </label>
        <input
          id="admin-email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-12 w-full rounded-lg border border-input bg-white px-4 text-sm outline-none transition placeholder:text-ink-soft focus:border-forest focus:ring-2 focus:ring-gold/60"
          required
        />
      </div>

      <div>
        <label htmlFor="admin-password" className="mb-2 block text-sm font-bold">
          Password
        </label>
        <div className="relative">
          <input
            id="admin-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 w-full rounded-lg border border-input bg-white pl-4 pr-20 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-gold/60"
            required
          />
          <button type="button" aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 min-h-9 -translate-y-1/2 rounded-md bg-mist px-3 text-sm font-semibold hover:bg-line">{showPassword ? 'Hide' : 'Show'}</button>
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-ruby/40 bg-white px-4 py-3 text-sm font-medium text-ruby" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="h-12 w-full rounded-lg bg-gold text-sm font-bold text-forest hover:bg-gold hover:brightness-95" disabled={loading}>
        {loading ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
};
