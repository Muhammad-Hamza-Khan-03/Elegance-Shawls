'use client';

import { startTransition } from 'react';
import { useRouter } from 'next/navigation';

export default function ProductError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // Refresh re-runs the server fetch; reset alone would only re-render the failed tree.
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return <div role="alert" className="mx-auto my-20 max-w-xl px-5 text-center">
    <h1 className="font-heading text-4xl text-ink">This product could not be loaded</h1>
    <p className="mt-4 text-[17px] leading-7 text-muted-ink">The collection is not responding right now. Try again in a moment.</p>
    <button type="button" onClick={retry} className="btn-primary mt-7">Try again</button>
  </div>;
}
