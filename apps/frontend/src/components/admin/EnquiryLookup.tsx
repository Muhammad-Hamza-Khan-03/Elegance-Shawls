'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/whatsapp';
import { adminFetch, DISABLED_NOTICE, type TimelineMessage } from '@/lib/whatsapp-admin';

export type Enquiry = {
  reference: string;
  currency: string;
  total: number;
  created_at: string;
  status?: string;
  items: Array<{ product: string; color?: string | null; size?: string | null; quantity: number; unit_price: number }>;
};

const Timeline = ({ reference }: { reference: string }) => {
  const [messages, setMessages] = useState<TimelineMessage[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    const result = await adminFetch<{ items: TimelineMessage[] }>(`/api/admin/enquiries/${encodeURIComponent(reference)}/whatsapp`);
    if (result.ok) { setMessages(result.data.items); setNotice(null); }
    else setNotice(result.disabled ? DISABLED_NOTICE : result.message);
  };

  // A person presses these; the automatic replies never say an order is confirmed. Sent only inside a chat the customer opened.
  const sendStatus = async (template: 'confirmed' | 'dispatched') => {
    if (!window.confirm(`Send the "${template}" message to this customer on WhatsApp?`)) return;
    const result = await adminFetch(`/api/admin/enquiries/${encodeURIComponent(reference)}/whatsapp/message`, {
      method: 'POST', body: JSON.stringify({ template, idempotency_key: crypto.randomUUID().replace(/-/g, '') }),
    });
    if (!result.ok) { setNotice(result.status === 409 && !result.disabled ? 'The customer has not written in the last 24 hours, so no message can be sent.' : result.disabled ? DISABLED_NOTICE : result.message); return; }
    await load();
    setNotice(`Sent: ${template}.`);
  };

  return (
    <div className="border-t border-line px-6 py-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => void load()}>Show WhatsApp chat</Button>
        {messages && <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => void sendStatus('confirmed')}>{'Send "order confirmed"'}</Button>}
        {messages && <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => void sendStatus('dispatched')}>{'Send "dispatched"'}</Button>}
      </div>
      {notice && <p className="mt-3 text-sm text-[#52645f]">{notice}</p>}
      {messages?.length === 0 && <p className="mt-3 text-sm text-[#52645f]">No messages linked to this enquiry yet.</p>}
      <ul className="mt-3 space-y-2">
        {messages?.map((m) => (
          <li key={m.id} className={`max-w-xl rounded-2xl px-4 py-2 text-sm ${m.sent_by === 'customer' ? 'bg-white' : m.sent_by === 'bot' ? 'ml-auto bg-[#f1f2ef]' : 'ml-auto bg-[#e1ecdd]'}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#1f6b4a]">{m.sent_by} · {new Date(m.sent_at).toLocaleString()}</p>
            <p className="whitespace-pre-wrap">{m.text ?? `(${m.type})`}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

const lineSummary = (e: Enquiry) => e.items.length === 1
  ? `${e.items[0].product}${e.items[0].color ? `, ${e.items[0].color}` : ''} × ${e.items[0].quantity}`
  : `${e.items.length} products, ${e.items.reduce((n, i) => n + i.quantity, 0)} items`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Read-only: a reference is a record of what a customer was about to send on WhatsApp, not an order.
export const EnquiryLookup = () => {
  const [reference, setReference] = useState('');
  const [recent, setRecent] = useState<Enquiry[] | null>(null);   // latest references, never replaced by a lookup
  const [found, setFound] = useState<Enquiry[] | null>(null);     // result of the last lookup (null = none made)
  const [picked, setPicked] = useState<string | null>(null);      // a row chosen from the recent table
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchList = useCallback(async (lookup: string) => {
    const response = await fetch(`/api/admin/enquiries${lookup ? `?reference=${encodeURIComponent(lookup)}` : ''}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(response.status === 401 ? 'Your session has expired. Sign in again.' : 'Could not load enquiries.');
    return (await response.json()) as Enquiry[];
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchList('').then((items) => { setRecent(items); setError(null); }).catch((caught) => { setRecent(null); setError(caught instanceof Error ? caught.message : 'Could not load enquiries.'); });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchList]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const lookup = reference.trim();
    setPicked(null);
    if (!lookup) { setFound(null); return; }
    try { setFound(await fetchList(lookup)); setError(null); }
    catch (caught) { setFound(null); setError(caught instanceof Error ? caught.message : 'Could not load enquiries.'); }
  };

  const detail = (picked ? recent?.find((e) => e.reference === picked) : undefined) ?? (found ? found[0] : recent?.[0]);
  const showEmptyLookup = found?.length === 0 && !picked;
  const summary = detail && [`${detail.reference}`, ...detail.items.map((i) => `${i.product}${[i.color, i.size].filter(Boolean).length ? ` (${[i.color, i.size].filter(Boolean).join(', ')})` : ''} × ${i.quantity}: ${formatCurrency(i.unit_price * i.quantity, detail.currency)}`), `Subtotal, before delivery: ${formatCurrency(detail.total, detail.currency)}`].join('\n');

  const copy = async () => {
    if (!summary) return;
    try { await navigator.clipboard.writeText(summary); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { setError('Could not copy. Select the text and copy it by hand.'); }
  };

  return (
    <main id="main-content" className="space-y-6">
      <div>
        <h1 className="text-3xl">Enquiries</h1>
        <p className="mt-1 max-w-3xl leading-7 text-ink-soft">
          A reference is issued when a customer opens WhatsApp from the cart. It records the cart as it was checked; it is not an order, a reservation or a payment.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section aria-label="Look up a reference" className="on-dark rounded-2xl bg-forest p-6 text-white">
          <h2 className="text-lg">Look up a reference</h2>
          <p className="mt-1 text-sm text-white/85">Paste the code from the customer&apos;s WhatsApp message.</p>
          <form onSubmit={submit} className="mt-4 flex flex-wrap gap-3">
            <label className="sr-only" htmlFor="enquiry-reference">Enquiry reference</label>
            <input id="enquiry-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="ES-7F3K9Q" maxLength={20}
              className="h-12 min-w-0 flex-1 rounded-lg border-0 bg-[#fff6e0] px-4 font-bold uppercase text-forest placeholder:font-normal placeholder:text-ink-soft" />
            <Button type="submit" className="h-12 rounded-lg bg-gold px-6 font-bold text-forest hover:bg-gold hover:brightness-95">Look up</Button>
            {(reference || found) && <Button type="button" variant="outline" className="h-12 rounded-lg border-white/40 text-white hover:bg-white/10 hover:text-white" onClick={() => { setReference(''); setFound(null); setPicked(null); }}>Show latest</Button>}
          </form>
          <p className="mt-3 text-xs text-white/70">References look like ES- followed by 6 letters and numbers.</p>
        </section>

        {(detail || error || showEmptyLookup) && <section aria-label="Enquiry details" className="overflow-hidden rounded-2xl border border-line bg-white">
          {error && <p role="alert" className="m-6 rounded-xl border border-ruby/40 bg-white p-4 text-sm font-medium text-ruby">{error}</p>}
          {showEmptyLookup && <p className="p-6 text-ink-soft">No enquiry found.</p>}
          {detail && !showEmptyLookup && (
            <div data-testid="enquiry-detail">
              <div className="flex flex-wrap items-start justify-between gap-3 p-6">
                <div>
                  <p className="text-sm text-ink-soft">Issued {new Date(detail.created_at).toLocaleString()}</p>
                  <h2 className="text-2xl">{detail.reference}</h2>
                </div>
                {detail.status && detail.status !== 'handed_off' && <span className="rounded-full bg-sage px-3 py-1 text-xs font-bold capitalize text-leaf">{detail.status.replace(/_/g, ' ')}</span>}
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-mist/70 text-ink-soft"><tr><th scope="col" className="px-6 py-3 font-semibold">Item</th><th scope="col" className="px-3 py-3 text-right font-semibold">Qty</th><th scope="col" className="px-6 py-3 text-right font-semibold">Line total</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {detail.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-6 py-3"><p className="font-bold">{item.product}</p><p className="text-xs text-ink-soft">{[item.color, item.size].filter(Boolean).join(', ')}{[item.color, item.size].some(Boolean) ? ', ' : ''}{formatCurrency(item.unit_price, detail.currency)} each</p></td>
                      <td className="px-3 py-3 text-right">{item.quantity}</td>
                      <td className="px-6 py-3 text-right font-bold">{formatCurrency(item.unit_price * item.quantity, detail.currency)}</td>
                    </tr>
                  ))}
                  <tr className="bg-mist/70 font-bold"><td className="px-6 py-3" colSpan={2}>Subtotal, before delivery</td><td className="px-6 py-3 text-right text-base">{formatCurrency(detail.total, detail.currency)}</td></tr>
                </tbody>
              </table>
              <div className="px-6 py-4">
                <button type="button" onClick={() => void copy()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-bold hover:bg-mist"><Copy className="h-4 w-4" aria-hidden="true" />{copied ? 'Copied' : 'Copy summary'}</button>
              </div>
              <Timeline reference={detail.reference} />
            </div>
          )}
        </section>}
      </div>

      <section aria-label="Recent references" className="rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between px-6 pt-5"><h2 className="text-lg">Recent references</h2><span className="text-sm text-ink-soft">Latest first</span></div>
        <div className="mt-4 overflow-x-auto" role="region" aria-label="Recent references table" tabIndex={0}>
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead className="bg-mist/70 text-ink-soft"><tr><th scope="col" className="px-6 py-3 font-semibold">Reference</th><th scope="col" className="px-3 py-3 font-semibold">Items</th><th scope="col" className="px-3 py-3 text-right font-semibold">Value</th><th scope="col" className="px-6 py-3 text-right font-semibold">Issued</th></tr></thead>
            <tbody className="divide-y divide-line">
              {recent?.map((e) => (
                <tr key={e.reference}>
                  <th scope="row" className="px-6 py-3 font-bold"><button type="button" onClick={() => { setPicked(e.reference); setFound(null); }} className="underline underline-offset-2 hover:text-leaf">{e.reference}</button></th>
                  <td className="px-3 py-3">{lineSummary(e)}</td>
                  <td className="px-3 py-3 text-right">{formatCurrency(e.total, e.currency)}</td>
                  <td className="px-6 py-3 text-right text-ink-soft">{when(e.created_at)}</td>
                </tr>
              ))}
              {recent?.length === 0 && <tr><td colSpan={4} className="px-6 py-6 text-ink-soft">No enquiries yet.</td></tr>}
              {recent === null && <tr><td colSpan={4} className="px-6 py-6 text-ink-soft">{error ? 'Recent references are unavailable.' : 'Loading…'}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
};
