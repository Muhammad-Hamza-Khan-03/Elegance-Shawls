import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { Logo } from '@/components/brand/Logo';
import { fetchAdminIdentity } from '@/lib/admin-backend';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-session';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: 'Admin login',
  description: 'Sign in to the Elegance Shawls admin.',
};

export default async function AdminLoginPage() {
  if (await fetchAdminIdentity((await cookies()).get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect('/admin/dashboard');
  }

  return (
    <main id="main-content" className="grid min-h-screen bg-white text-forest lg:grid-cols-2">
      <section className="on-dark relative flex flex-col justify-between overflow-hidden bg-forest px-8 py-10 text-white sm:px-14 lg:min-h-screen">
        <Logo tone="light" />
        <div className="my-16 max-w-md lg:my-0">
          <span aria-hidden="true" className="mb-6 block h-4 w-4 rotate-45 border border-gold" />
          <p className="text-4xl font-bold leading-tight text-[#fff6e0] sm:text-5xl">The back room of the shop.</p>
          <p className="mt-5 text-lg leading-8 text-white/85">Manage the catalogue, review imported shawls and look up WhatsApp enquiries.</p>
        </div>
        <p className="text-sm text-white/70">For staff accounts only. Customers do not need to sign in to order.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-14">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl">Sign in</h1>
          <p className="mt-2 text-sm text-ink-soft">Use the email and password for your staff account.</p>
          <div className="mt-8"><AdminLoginForm /></div>
          <p className="mt-6 text-sm leading-6 text-ink-soft">Forgot your password? Ask the shop owner to reset it. You stay signed in for up to 8 hours on this device.</p>
        </div>
      </section>
    </main>
  );
}
