'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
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
    <div className="mt-4 border-t border-[#dfe3df] pt-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="rounded-full" onClick={() => void load()}>Show WhatsApp chat</Button>
        {messages && <Button type="button" variant="outline" className="rounded-full" onClick={() => void sendStatus('confirmed')}>{'Send "order confirmed"'}</Button>}
        {messages && <Button type="button" variant="outline" className="rounded-full" onClick={() => void sendStatus('dispatched')}>{'Send "dispatched"'}</Button>}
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

// Read-only: a reference is a record of what a customer was about to send on WhatsApp, not an order.
export const EnquiryLookup = () => {
  const [reference, setReference] = useState('');
  const [enquiries, setEnquiries] = useState<Enquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (lookup: string) => {
    setError(null);
    try {
      const response = await fetch(`/api/admin/enquiries${lookup ? `?reference=${encodeURIComponent(lookup)}` : ''}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(response.status === 401 ? 'Your session has expired. Sign in again.' : 'Could not load enquiries.');
      setEnquiries(await response.json());
    } catch (caught) {
      setEnquiries(null);
      setError(caught instanceof Error ? caught.message : 'Could not load enquiries.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(''), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void load(reference.trim());
  };

  return (
    <main id="main-content" className="space-y-6">
      <div>
        <h1 className="text-3xl">Enquiries</h1>
        <p className="mt-1 max-w-3xl leading-7 text-ink-soft">
          A reference is issued when a customer opens WhatsApp from the cart. It records the cart as it was checked; it is not an order, a reservation or a payment.
        </p>
      </div>
      <section aria-label="Look up a reference" className="on-dark max-w-xl rounded-2xl bg-forest p-6 text-white">
        <h2 className="text-lg">Look up a reference</h2>
        <p className="mt-1 text-sm text-white/85">Paste the code from the customer&apos;s WhatsApp message.</p>
        <form onSubmit={submit} className="mt-4 flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="enquiry-reference">Enquiry reference</label>
          <input id="enquiry-reference" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="ES-7F3K9Q" maxLength={20}
            className="h-12 min-w-0 flex-1 rounded-lg border-0 bg-[#fff6e0] px-4 font-bold uppercase text-forest placeholder:font-normal placeholder:text-ink-soft" />
          <Button type="submit" className="h-12 rounded-lg bg-gold px-6 font-bold text-forest hover:bg-gold hover:brightness-95">Look up</Button>
          {reference && <Button type="button" variant="outline" className="h-12 rounded-lg border-white/40 text-white hover:bg-white/10 hover:text-white" onClick={() => { setReference(''); void load(''); }}>Show latest</Button>}
        </form>
        <p className="mt-3 text-xs text-white/70">References look like ES- followed by 6 letters and numbers.</p>
      </section>

      {error && <p role="alert" className="rounded-xl border border-ruby/40 bg-white p-4 text-sm font-medium text-ruby">{error}</p>}
      {enquiries?.length === 0 && <p className="text-[#52645f]">No enquiry found.</p>}
      <ul className="space-y-4">
        {enquiries?.map((enquiry) => (
          <li key={enquiry.reference} className="rounded-2xl border border-line bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{enquiry.reference}{enquiry.status && enquiry.status !== 'handed_off' ? <span className="ml-3 rounded-full bg-[#e1ecdd] px-3 py-1 font-sans text-xs font-medium uppercase tracking-wide">{enquiry.status}</span> : null}</h2>
              <p className="text-sm text-[#52645f]">{new Date(enquiry.created_at).toLocaleString()}</p>
            </div>
            <ul className="mt-3 space-y-1 text-sm">
              {enquiry.items.map((item, index) => (
                <li key={index}>
                  {item.product}{[item.color, item.size].filter(Boolean).length ? ` (${[item.color, item.size].filter(Boolean).join(' / ')})` : ''} × {item.quantity} @ {formatCurrency(item.unit_price, enquiry.currency)}
                </li>
              ))}
            </ul>
            <p className="mt-3 font-semibold">Total: {formatCurrency(enquiry.total, enquiry.currency)}</p>
            <Timeline reference={enquiry.reference} />
          </li>
        ))}
      </ul>
    </main>
  );
};
