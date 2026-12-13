import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { fetchAdminIdentity } from '@/lib/admin-backend';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-session';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: 'Admin login',
  description: 'Sign in to the Elegance Shawls admin shell.',
};

export default async function AdminLoginPage() {
  if (await fetchAdminIdentity((await cookies()).get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect('/admin/dashboard');
  }

  return (
    <main id="main-content" className="min-h-screen bg-cotton px-6 py-16 text-ink">
      <div className="mx-auto grid min-h-[calc(100vh-8rem)] max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.35em] text-madder">Quill Panel</p>
          <h1 className="font-heading mt-4 text-5xl font-semibold tracking-tight sm:text-6xl">Authenticated admin access</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted-ink">
            Sign in with your individual admin account to reach the dashboard shell and navigate to product and order management.
          </p>
          <ul className="mt-8 space-y-3 text-sm leading-6 text-[#5f4f44]">
            <li>• Unauthorized visitors are redirected before they can view admin screens.</li>
            <li>• Authenticated admins get a dedicated dashboard shell with navigation.</li>
            <li>• Product and order pages are scaffolded for the next implementation slices.</li>
          </ul>
        </section>

        <section className="rounded-[2rem] border border-line bg-white p-8 shadow-sm sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-madder">Sign in</p>
          <h2 className="font-heading mt-3 text-3xl font-semibold">Welcome back</h2>
          <p className="mt-3 text-sm leading-6 text-muted-ink">Use the email and password of your admin account. Ask an owner if you need one.</p>
          <div className="mt-8">
            <AdminLoginForm />
          </div>
        </section>
      </div>
    </main>
  );
}
