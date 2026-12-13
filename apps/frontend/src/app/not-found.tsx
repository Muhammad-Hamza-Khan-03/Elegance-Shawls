import Link from 'next/link';
import { WovenSwatch } from '@/components/brand/WovenSwatch';

export default function NotFound() {
  return <main id="main-content" className="flex min-h-[70vh] items-center px-5 py-20 sm:px-8">
    <div className="mx-auto max-w-xl text-center">
      <WovenSwatch pattern="scarves" rows={8} thread={7} fringe={18} className="mx-auto h-24 w-40" />
      <h1 className="mt-10 font-heading text-5xl leading-tight text-ink">This page could not be found.</h1>
      <p className="mt-5 text-[17px] leading-7 text-muted-ink">The link may be out of date, or the product may no longer be available.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/products" className="btn-primary">Browse the collection</Link><Link href="/" className="btn-secondary">Go to the home page</Link></div>
    </div>
  </main>;
}
