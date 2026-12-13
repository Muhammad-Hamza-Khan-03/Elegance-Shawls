import { ReactNode } from 'react';
import Link from 'next/link';

const helpLinks = [
  { href: '/delivery', label: 'Delivery' },
  { href: '/returns', label: 'Returns' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

export function InfoPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
  return <main id="main-content" className="min-h-[70vh] px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
    <div className="mx-auto grid max-w-[76rem] gap-12 lg:grid-cols-12">
      <article className="lg:col-span-8">
        <p className="text-sm font-medium text-madder">{eyebrow}</p>
        <h1 className="mt-3 font-heading text-5xl leading-none tracking-[-0.02em] text-ink sm:text-6xl">{title}</h1>
        <p className="mt-6 max-w-[60ch] text-xl leading-8 text-muted-ink">{intro}</p>
        <div className="prose-cotton mt-12 space-y-10 border-t border-ink/20 pt-10">{children}</div>
      </article>
      <aside aria-label="Customer information" className="lg:col-span-3 lg:col-start-10">
        <nav className="lg:sticky lg:top-32">
          <h2 className="font-heading text-lg text-ink">Help</h2>
          <ul className="mt-3 border-l border-line">
            {helpLinks.map((link) => <li key={link.href}><Link href={link.href} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-[15px] text-muted-ink transition-colors hover:border-madder hover:text-ink">{link.label}</Link></li>)}
          </ul>
        </nav>
      </aside>
    </div>
  </main>;
}
