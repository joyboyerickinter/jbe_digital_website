import Link from 'next/link';

export default function ConfirmedPage() {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-16">
      <section className="glass w-full max-w-xl rounded-3xl p-8 text-center md:p-12">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-cyan-300/10 text-3xl text-cyan-200">✓</div>
        <p className="mt-6 text-xs font-bold tracking-[0.25em] text-cyan-300">JBE DIGITAL</p>
        <h1 className="mt-3 text-3xl font-black">Email confirmed</h1>
        <p className="mt-4 leading-7 text-slate-400">Your email address has been confirmed. Welcome to JBE Digital. You can now sign in and continue to your account.</p>
        <Link href="/account" className="mt-8 inline-flex rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-3 font-bold text-slate-950">Go to My Account</Link>
      </section>
    </main>
  );
}
