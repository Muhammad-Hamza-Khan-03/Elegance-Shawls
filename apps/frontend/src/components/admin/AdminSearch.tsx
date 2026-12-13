'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

type Hit = { product: { _id: string; name: string; category?: string } };

export const AdminSearch = () => {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd+K jumps to the search box from anywhere in the admin.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState('idle');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState('loading');
      try {
        const response = await fetch('/api/admin/search', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ q, limit: 8 }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        setHits(((await response.json()) as { items: Hit[] }).items);
        setState('done');
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setState('error');
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (id: string) => {
    setOpen(false);
    router.push(`/admin/products?product=${encodeURIComponent(id)}`);
  };

  return (
    <div ref={box} className="relative w-full max-w-xl">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52645f]" aria-hidden="true" />
      <input
        ref={input}
        type="search"
        aria-label="Search products"
        placeholder="Search products, slugs or an enquiry reference like ES-7F3K9Q"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
        className="h-11 w-full rounded-lg border border-line bg-mist py-2.5 pl-11 pr-16 text-sm outline-none placeholder:text-ink-soft focus:border-forest focus:bg-white"
      />
      <kbd aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft sm:block">Ctrl K</kbd>
      {open && state !== 'idle' ? (
        <ul role="listbox" className="absolute z-20 mt-2 max-h-96 w-full overflow-auto rounded-2xl border border-[#dfe3df] bg-white p-2 shadow-lg">
          {state === 'loading' ? <li className="px-3 py-2 text-sm text-[#52645f]">Searching…</li> : null}
          {state === 'error' ? <li className="px-3 py-2 text-sm text-red-700">Search is unavailable right now.</li> : null}
          {state === 'done' && hits.length === 0 ? <li className="px-3 py-2 text-sm text-[#52645f]">No published products match.</li> : null}
          {state === 'done'
            ? hits.map(({ product }) => (
                <li key={product._id} role="option" aria-selected={false}>
                  <button type="button" onClick={() => pick(product._id)} className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-[#f1f2ef]">
                    <span className="font-medium">{product.name}</span>
                    {product.category ? <span className="ml-2 text-xs uppercase tracking-wider text-[#1f6b4a]">{product.category}</span> : null}
                  </button>
                </li>
              ))
            : null}
        </ul>
      ) : null}
    </div>
  );
};
