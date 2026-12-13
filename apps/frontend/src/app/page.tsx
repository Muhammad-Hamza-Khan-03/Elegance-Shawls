import Link from 'next/link';
import { Metadata } from 'next';
import { ArrowUpRight, MessageCircle, PackageCheck, Truck } from 'lucide-react';
import { api } from '@/lib/api';
import { absoluteUrl } from '@/lib/site';
import { WovenSwatch, shawlWeave } from '@/components/brand/WovenSwatch';
import { ShawlRail } from '@/components/brand/ShawlRail';
import { Marquee } from '@/components/brand/Marquee';
import { ChatPreview } from '@/components/brand/ChatPreview';
import { Reveal } from '@/components/brand/Reveal';
import { ProductCard } from '@/components/product/ProductCard';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { alternates: absoluteUrl('/') ? { canonical: absoluteUrl('/')! } : undefined };

const steps = [
  { title: 'Choose your piece', text: 'Pick a colour and quantity. Every product shows its price and how many are in stock.' },
  { title: 'Send it on WhatsApp', text: 'Your cart becomes a ready-to-send message with an order reference. Nothing is charged on the site.' },
  { title: 'We confirm with you', text: 'We reply with availability, delivery cost and payment details. Your order is final only when you agree.' },
];

const questions = [
  { q: 'How do I place an order?', a: 'Choose a colour and quantity on any product, then tap “Order on WhatsApp”, or add several pieces to your cart and send them together. WhatsApp opens with your order written out and a reference number. Press send.' },
  { q: 'When do I pay?', a: 'Nothing is charged on this site. Payment details are shared with you on WhatsApp once we have confirmed stock and delivery, and your order is final only when you agree.' },
  { q: 'How much is delivery, and how long does it take?', a: 'Delivery availability, cost and timing depend on your location. Share your city in the WhatsApp conversation and we confirm all three before you proceed.' },
  { q: 'Can I return an item?', a: 'Message us in your WhatsApp order conversation before sending anything back. We confirm eligibility, the return address and the next steps in writing first.' },
];

const marquee = ['Shawls', 'Stoles', 'Scarves', 'Ordered on WhatsApp', 'Stock checked before you pay', 'Delivery in Pakistan', 'Winter warmth', 'Wedding season', 'Everyday stoles', 'Gifting'];

const dots = [['Navy', '#1f2a55'], ['Maroon', '#7e2430'], ['Ivory', '#ece6d8'], ['Mustard', '#c48a2c'], ['Black', '#26262c'], ['Pink', '#c98a8a'], ['Green', '#5a5f36'], ['Brown', '#6f4e37']];

export default async function Home() {
  const featured = await api.getFeaturedProducts().catch(() => []);

  return (
    <main id="main-content" className="overflow-x-clip">
      {/* Hero: a large headline, then the collection's colours hanging from a rail. */}
      <section className="mx-auto max-w-7xl px-5 pt-12 sm:px-8 sm:pt-20">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <h1 className="font-heading text-[clamp(3.1rem,8.4vw,7.6rem)] leading-[0.92] tracking-[-0.035em] text-ink motion-safe:animate-rise lg:col-span-8">
            Shawls and stoles for every season.
          </h1>
          <div className="motion-safe:animate-rise [animation-delay:150ms] lg:col-span-4 lg:pb-3">
            <p className="max-w-md text-[17px] leading-7 text-muted-ink">
              Choose a colour, then send your order to us on WhatsApp. We confirm stock, delivery and payment with you before anything is final.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/products" className="btn-primary rounded-full px-7">Explore the collection</Link>
              <Link href="/products?category=stoles" className="btn-secondary rounded-full px-7">Shop stoles</Link>
            </div>
          </div>
        </div>
        <div className="relative mt-14 sm:mt-20">
          <div aria-hidden="true" className="absolute inset-x-[-1.25rem] bottom-0 top-8 -z-10 rounded-[2rem] bg-[radial-gradient(120%_90%_at_50%_0%,#ffffff_0%,#ebe8e0_70%)] sm:inset-x-[-2rem] sm:rounded-[2.5rem]" />
          <p className="mb-5 text-sm font-medium text-muted-ink">Shop by colour</p>
          <ShawlRail />
        </div>
      </section>

      <div className="mt-16 border-y border-ink bg-ink py-5 text-white">
        <Marquee items={marquee} className="font-heading text-2xl sm:text-3xl" />
      </div>

      {/* Kinds of piece as a bento grid: each tile is woven in its own pattern. */}
      <section aria-labelledby="kinds-heading" className="mx-auto max-w-7xl px-5 pt-24 sm:px-8 lg:pt-32">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="kinds-heading" className="font-heading text-5xl leading-none tracking-[-0.02em] text-ink sm:text-6xl">Shop by kind</h2>
          <Link href="/products" className="link-quiet text-[15px]">See every product</Link>
        </Reveal>
        <Reveal className="mt-10 grid auto-rows-[260px] gap-4 md:grid-cols-4 md:auto-rows-[300px]">
          <Link href="/products?category=shawls" className="group relative overflow-hidden rounded-[1.75rem] md:col-span-2 md:row-span-2">
            <WovenSwatch weave={shawlWeave('#7e2430', '#8d2b37', '#c48a2c', '#f4f3ef', 54)} thread={12} className="absolute inset-0 transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(40,10,16,0)_25%,rgba(40,10,16,0.85))]" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-7 text-white sm:p-9">
              <div>
                <h3 className="font-heading text-5xl sm:text-6xl">Shawls</h3>
                <p className="mt-3 max-w-sm text-[16px] leading-7 text-white/80">Generous, warm layers for winter evenings, weddings and gifting.</p>
              </div>
              <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight className="size-6" /></span>
            </div>
          </Link>
          <Link href="/products?category=stoles" className="group relative overflow-hidden rounded-[1.75rem] md:col-span-2">
            <WovenSwatch weave={shawlWeave('#ece6d8', '#e2dac8', '#c48a2c', '#1f2a55', 27)} thread={12} className="absolute inset-0 transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(244,243,239,0.92)_30%,rgba(244,243,239,0))]" />
            <div className="absolute inset-0 flex items-end justify-between gap-6 p-7 sm:p-9">
              <div>
                <h3 className="font-heading text-5xl text-ink">Stoles</h3>
                <p className="mt-3 max-w-xs text-[16px] leading-7 text-muted-ink">Lighter and narrower, easy to wear every day and in warmer months.</p>
              </div>
              <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform duration-500 group-hover:rotate-45"><ArrowUpRight className="size-6" /></span>
            </div>
          </Link>
          <Link href="/products?category=scarves" className="group relative overflow-hidden rounded-[1.75rem]">
            <WovenSwatch pattern="scarves" rows={27} thread={12} className="absolute inset-0 transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]" />
            <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,26,58,0)_20%,rgba(20,26,58,0.85))]" />
            <div className="absolute inset-x-0 bottom-0 p-7 text-white">
              <h3 className="font-heading text-4xl">Scarves</h3>
              <p className="mt-2 text-[15px] leading-6 text-white/80">Smaller pieces to finish an outfit.</p>
            </div>
          </Link>
          <Link href="/products" className="group flex flex-col justify-between rounded-[1.75rem] bg-paper p-7 ring-1 ring-line transition-shadow hover:shadow-[0_24px_50px_-30px_rgba(31,42,85,0.45)]">
            <div className="grid w-fit grid-cols-4 gap-2.5" aria-hidden="true">
              {dots.map(([name, hex]) => <span key={name} className="size-9 rounded-full ring-1 ring-ink/10 transition-transform duration-300 group-hover:scale-110" style={{ background: hex }} />)}
            </div>
            <div>
              <h3 className="font-heading text-3xl text-ink">Find your colour</h3>
              <p className="mt-2 text-[15px] leading-6 text-muted-ink">Search the whole collection by colour, material or name.</p>
            </div>
          </Link>
        </Reveal>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="new-heading" className="mx-auto max-w-7xl px-5 pt-24 sm:px-8 lg:pt-32">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="new-heading" className="font-heading text-5xl leading-none tracking-[-0.02em] text-ink sm:text-6xl">In the collection now</h2>
            <Link href="/products" className="link-quiet text-[15px]">See all</Link>
          </Reveal>
          <Reveal className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-4">
            {featured.slice(0, 8).map((product, index) => (
              <ProductCard key={product.id || product.slug} product={product} priority={index < 2} sizes="(max-width: 1024px) 50vw, 25vw" />
            ))}
          </Reveal>
        </section>
      )}

      {/* Ordering, told as three steps beside an example of the WhatsApp conversation they lead to. */}
      <section aria-labelledby="ordering-heading" className="px-3 pt-24 sm:px-5 lg:pt-32">
        <div className="mx-auto grid max-w-7xl items-center gap-14 overflow-hidden rounded-[2.5rem] bg-paper px-6 py-16 ring-1 ring-line sm:px-12 lg:grid-cols-12 lg:py-20">
          <Reveal className="lg:col-span-7">
            <h2 id="ordering-heading" className="font-heading text-5xl leading-[1.02] tracking-[-0.02em] text-ink sm:text-6xl">From cart to WhatsApp in three steps</h2>
            <p className="mt-5 max-w-lg text-[17px] leading-7 text-muted-ink">There is no online payment. You talk to us directly, so you can ask about colour, size or delivery before you commit.</p>
            <ol className="relative mt-10 space-y-8 before:absolute before:bottom-14 before:left-[1.15rem] before:top-6 before:w-px before:bg-[repeating-linear-gradient(180deg,var(--color-madder)_0_6px,transparent_6px_11px)]">
              {steps.map((step, index) => (
                <li key={step.title} className="relative grid grid-cols-[2.3rem_1fr] gap-5">
                  <span className="relative grid size-[2.3rem] place-items-center rounded-full bg-madder font-heading text-lg text-white">{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1.5 max-w-md text-[15px] leading-7 text-muted-ink">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ul className="mt-10 flex flex-wrap gap-2.5 text-sm text-ink">
              <li className="inline-flex items-center gap-2 rounded-full bg-cotton px-4 py-2"><MessageCircle className="size-4 text-madder" aria-hidden="true" />Talk to us before you pay</li>
              <li className="inline-flex items-center gap-2 rounded-full bg-cotton px-4 py-2"><PackageCheck className="size-4 text-madder" aria-hidden="true" />Live stock on every product</li>
              <li className="inline-flex items-center gap-2 rounded-full bg-cotton px-4 py-2"><Truck className="size-4 text-madder" aria-hidden="true" />Delivery in Pakistan</li>
            </ul>
          </Reveal>
          <Reveal delay={0.15} className="lg:col-span-5">
            <ChatPreview />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="mx-auto grid max-w-7xl gap-10 px-5 pt-24 sm:px-8 lg:grid-cols-12 lg:pt-32">
        <Reveal className="lg:col-span-4">
          <h2 id="faq-heading" className="font-heading text-5xl leading-none tracking-[-0.02em] text-ink sm:text-6xl">Good to know</h2>
          <p className="mt-5 max-w-xs text-[16px] leading-7 text-muted-ink">Anything else? Ask us in your WhatsApp conversation, or read the <Link href="/delivery" className="link-quiet">delivery</Link> and <Link href="/returns" className="link-quiet">returns</Link> pages.</p>
        </Reveal>
        <Reveal className="divide-y divide-line border-y border-line lg:col-span-8">
          {questions.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-left text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <span aria-hidden="true" className="relative grid size-9 shrink-0 place-items-center rounded-full ring-1 ring-line transition-colors group-open:bg-ink group-open:ring-ink">
                  <span className="absolute h-px w-3.5 bg-ink group-open:bg-white" />
                  <span className="absolute h-3.5 w-px bg-ink transition-transform duration-300 group-open:rotate-90 group-open:bg-white" />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 pr-14 text-[16px] leading-7 text-muted-ink">{item.a}</p>
            </details>
          ))}
        </Reveal>
      </section>

      <section className="px-3 pt-24 sm:px-5 lg:pt-32">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-ink px-7 py-16 text-white sm:px-14 sm:py-20">
          <WovenSwatch pattern="hero" rows={60} thread={11} className="absolute -right-24 top-1/2 hidden h-[640px] w-[520px] -translate-y-1/2 rotate-[8deg] opacity-90 lg:flex" />
          <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(90deg,#1f2a55_45%,rgba(31,42,85,0.2))] lg:block" />
          <div className="relative max-w-xl">
            <h2 className="font-heading text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl">Find your next favourite.</h2>
            <p className="mt-5 text-[17px] leading-7 text-white/75">Browse the live collection and choose the colour and quantity that suit you.</p>
            <Link href="/products" className="mt-9 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-white px-7 text-[15px] font-semibold text-ink transition-transform hover:-translate-y-0.5">
              Shop the collection
              <ArrowUpRight className="size-[18px]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
