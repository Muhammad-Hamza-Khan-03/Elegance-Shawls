import Link from 'next/link';
import { whatsappChatHref } from '@/lib/shop';

export const TopBar = () => (
  <div className="hidden bg-forest text-xs text-white md:block">
    <div className="mx-auto flex h-9 max-w-[1280px] items-center justify-between px-8">
      <p>Questions before you order? <a href={whatsappChatHref()} className="font-semibold text-gold underline underline-offset-2">Message us on WhatsApp</a></p>
      <nav aria-label="Help" className="flex gap-6">
        {[['Delivery', '/delivery'], ['Returns', '/returns'], ['Contact', '/contact']].map(([label, href]) => <Link key={href} href={href} className="underline-offset-2 hover:underline">{label}</Link>)}
      </nav>
    </div>
  </div>
);
