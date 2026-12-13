'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ClipboardCheck, ExternalLink, LayoutDashboard, MessageCircle, Package, Plus, ShoppingBag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AdminSearch } from '@/components/admin/AdminSearch';
import { Logo } from '@/components/brand/Logo';
import { listStaged } from '@/lib/staging';
import { adminFetch, type BridgeStatus } from '@/lib/whatsapp-admin';
import type { AdminIdentity } from '@/lib/admin-backend';

const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/staging', label: 'Staged products', icon: ClipboardCheck },
  { href: '/admin/enquiries', label: 'Enquiries', icon: ShoppingBag },
  { href: '/admin/whatsapp', label: 'WhatsApp', icon: MessageCircle },
];

export const AdminShell = ({ children, account }: { children: ReactNode; account?: AdminIdentity }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState<number | null>(null);   // staged products waiting for review
  const [whatsapp, setWhatsapp] = useState<'on' | 'off' | null>(null);

  // Sidebar badges are a convenience: if either call fails the badge is simply not shown.
  useEffect(() => {
    let active = true;
    listStaged('pending_review').then((result) => active && setPending(result.items.length)).catch(() => undefined);
    adminFetch<BridgeStatus>('/api/admin/whatsapp/status').then((result) => {
      if (active) setWhatsapp(result.ok ? 'on' : result.disabled ? 'off' : null);
    });
    return () => { active = false; };
  }, []);

  const signOut = async () => {
    await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => null);
    router.replace('/admin/login');
    router.refresh();
  };

  const badge = (href: string, active: boolean) => {
    if (href === '/admin/staging' && pending) return <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-bold text-forest" aria-label={`${pending} waiting for review`}>{pending}</span>;
    if (href === '/admin/whatsapp' && whatsapp) return <span className={cn('ml-auto rounded-full px-2 py-0.5 text-xs font-bold', active ? 'bg-forest/10 text-forest' : 'bg-white/10 text-white/80')}>{whatsapp === 'on' ? 'On' : 'Off'}</span>;
    return null;
  };

  return (
    <div className="min-h-screen bg-mist/60 text-forest">
      <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="on-dark flex min-w-0 flex-col bg-forest px-4 py-5 text-white lg:sticky lg:top-0 lg:h-screen">
          <div className="flex items-center justify-between gap-3 px-2 lg:block">
            <Link href="/admin/dashboard" aria-label="Elegance Shawls admin dashboard" className="inline-block"><Logo tone="light" /></Link>
            <span className="mt-3 hidden w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-gold lg:block">Admin</span>
          </div>
          <p className="mt-6 hidden px-2 text-xs font-semibold text-white/60 lg:block">Store</p>
          <nav aria-label="Admin navigation" className="no-scrollbar mt-4 flex gap-2 overflow-x-auto lg:mt-3 lg:flex-col lg:gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 shrink-0 items-center gap-3 rounded-lg border-l-4 px-3 text-sm font-semibold transition',
                    active ? 'border-gold bg-[#fff6e0] text-forest' : 'border-transparent text-white/85 hover:bg-white/10',
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                  {badge(item.href, active)}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto hidden rounded-xl bg-white/10 p-4 lg:block">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-bold text-forest">{(account?.email ?? 'A').charAt(0).toUpperCase()}</span>
              <div className="min-w-0 text-sm">
                <p className="truncate font-bold">{account?.email ?? 'Signed in'}</p>
                {account && <p className="text-white/70">{account.role.charAt(0).toUpperCase() + account.role.slice(1)}</p>}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-gold/60 text-sm font-semibold text-white hover:bg-white/10">View store</Link>
              <button type="button" onClick={signOut} className="min-h-11 rounded-lg bg-white/10 text-sm font-semibold text-white hover:bg-white/20">Sign out</button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-3 sm:px-6 lg:px-8">
            <div className="min-w-0 flex-1 basis-72"><AdminSearch /></div>
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-mist"><ExternalLink className="h-4 w-4" aria-hidden="true" />View storefront</Link>
            <Link href="/admin/products?new=1" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold px-4 text-sm font-bold text-forest hover:brightness-95"><Plus className="h-4 w-4" aria-hidden="true" />New product</Link>
            <button type="button" onClick={signOut} className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold hover:bg-mist lg:hidden">Sign out</button>
          </header>

          <div className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1180px]">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
