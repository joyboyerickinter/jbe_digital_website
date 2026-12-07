'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) redirect('/account?error=Enter%20your%20email%20and%20password');

  const supabase = await createClient();
  if (!supabase) redirect('/account?error=Authentication%20is%20not%20configured');

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/account?error=' + encodeURIComponent(error.message));
  redirect('/account?message=You%20are%20signed%20in');
}

export async function signUp(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const fullName = String(formData.get('full_name') ?? '').trim();
  if (!email || password.length < 8) {
    redirect('/account?error=Enter%20a%20valid%20email%20and%20a%20password%20of%20at%20least%208%20characters');
  }

  const supabase = await createClient();
  if (!supabase) redirect('/account?error=Authentication%20is%20not%20configured');

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://jbe-digital-website-joyboyerickinter-5982.vercel.app'}/auth/callback?next=/account` },
  });
  if (error) redirect('/account?error=' + encodeURIComponent(error.message));

  if (!data.session) {
    redirect('/account?message=Registration%20received.%20Check%20your%20email%20to%20confirm%20your%20account');
  }
  redirect('/account?message=Your%20account%20has%20been%20created');
}

export async function signOut() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect('/account?message=You%20have%20signed%20out');
}
