import type { Metadata } from 'next';
import { AccountSignIn } from '@/components/account/AccountSignIn';

export const metadata: Metadata = { title: 'Your account', description: 'Sign in to manage what the shopping assistant remembers about you.' };

export default function AccountPage() {
  return (
    <main id="main-content" className="mx-auto max-w-xl space-y-5 px-5 py-14 sm:px-8">
      <h1 className="font-heading text-5xl leading-none text-ink">Your account</h1>
      <p className="text-[17px] leading-7 text-muted-ink">Signing in is optional. It lets the assistant remember only what you ask it to, and you can view or delete it any time.</p>
      <AccountSignIn />
    </main>
  );
}
