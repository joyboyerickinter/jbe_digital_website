import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { signIn, signOut, signUp } from './actions';

type Props = { searchParams: Promise<{ error?: string; message?: string }> };

export default async function AccountPage({ searchParams }: Props) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  return (
    <main className="min-h-screen px-5 py-12">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-sm font-semibold text-cyan-300">← Back to JBE Digital</Link>
        <div className="mt-8 max-w-2xl">
          <p className="text-xs font-bold tracking-[0.25em] text-cyan-300">JBE DIGITAL ACCOUNT</p>
          <h1 className="mt-3 text-4xl font-black">Your account</h1>
          <p className="mt-3 text-slate-400">Sign in or create an account to track your orders and checkout.</p>
        </div>
        {params.error && <p role="alert" className="mt-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{params.error}</p>}
        {params.message && <p role="status" className="mt-6 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">{params.message}</p>}
        {user ? (
          <section className="glass mt-8 max-w-xl rounded-2xl p-7">
            <p className="text-sm text-slate-400">Signed in as</p>
            <p className="mt-2 break-all text-lg font-bold">{user.email}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/account/orders" className="rounded-xl border border-cyan-300/30 px-5 py-3 font-semibold text-cyan-200">My orders</Link>
              {user.app_metadata?.role === 'admin' && <Link href="/admin" className="rounded-xl border border-violet-300/30 px-5 py-3 font-semibold text-violet-200">Admin dashboard</Link>}
            </div>
            <form action={signOut} className="mt-4">
              <button className="rounded-xl border border-white/15 px-5 py-3 font-semibold hover:border-cyan-300/50">Sign out</button>
            </form>
          </section>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <section className="glass rounded-2xl p-7">
              <h2 className="text-2xl font-bold">Sign in</h2>
              <form action={signIn} className="mt-6 space-y-4">
                <label className="block text-sm text-slate-300">Email
                  <input name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300" />
                </label>
                <label className="block text-sm text-slate-300">Password
                  <input name="password" type="password" required autoComplete="current-password" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300" />
                </label>
                <button className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-5 py-3 font-bold text-slate-950">Sign in</button>
              </form>
            </section>
            <section className="glass rounded-2xl p-7">
              <h2 className="text-2xl font-bold">Create account</h2>
              <form action={signUp} className="mt-6 space-y-4">
                <label className="block text-sm text-slate-300">Full name
                  <input name="full_name" type="text" autoComplete="name" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300" />
                </label>
                <label className="block text-sm text-slate-300">Email
                  <input name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300" />
                </label>
                <label className="block text-sm text-slate-300">Password (at least 8 characters)
                  <input name="password" type="password" minLength={8} required autoComplete="new-password" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300" />
                </label>
                <button className="w-full rounded-xl border border-cyan-300/40 px-5 py-3 font-bold text-cyan-200 hover:bg-cyan-300/10">Create account</button>
              </form>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
