'use client';
import { useEffect } from 'react';
import { reportError } from '@/lib/error-reporter';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, { route: window.location.pathname, release: process.env.NEXT_PUBLIC_RELEASE_SHA || 'unknown' }); }, [error]);
  return <main className="mx-auto max-w-2xl p-8"><h1>Something went wrong</h1><button onClick={reset}>Try again</button></main>;
}