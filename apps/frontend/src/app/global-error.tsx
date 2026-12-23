'use client';
import { useEffect } from 'react';
import { reportError } from '@/lib/error-reporter';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, { route: 'global', release: process.env.NEXT_PUBLIC_RELEASE_SHA || 'unknown' }); }, [error]);
  return <html lang="en"><body><main><h1>Something went wrong</h1><button onClick={reset}>Try again</button></main></body></html>;
}