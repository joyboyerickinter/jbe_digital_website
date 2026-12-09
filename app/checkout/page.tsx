import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import CheckoutForm from '@/components/checkout-form';

type Props={searchParams:Promise<{error?:string}>};
export default async function CheckoutPage({searchParams}:Props){
 const params=await searchParams;
 const supabase=await createClient();
 if(!supabase) redirect('/account?error=Authentication%20is%20not%20configured');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect('/account?message=Please%20sign%20in%20before%20checkout');
 const [{data:profile},{data:paymentMethods}]=await Promise.all([
  supabase.from('profiles').select('full_name,phone').eq('id',user.id).maybeSingle(),
  supabase.from('payment_methods').select('code,display_name,account_name,account_number,instructions').eq('is_active',true).order('sort_order')
 ]);
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-3xl">
  <Link href="/cart" className="text-sm text-cyan-200">← Back to cart</Link>
  <h1 className="mt-6 text-4xl font-black">Checkout</h1>
  <p className="mt-2 text-slate-400">Enter your contact details to submit your order. The final amount is calculated securely from the current package prices.</p>
  {params.error&&<p role="alert" className="mt-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{params.error}</p>}
  <CheckoutForm email={user.email??''} fullName={profile?.full_name??''} phone={profile?.phone??''} paymentMethods={paymentMethods??[]}/>
 </div></main>;
}
