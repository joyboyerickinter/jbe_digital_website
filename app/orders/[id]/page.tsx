import Link from 'next/link';
import { notFound,redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { submitOrderPayment } from '@/app/orders/actions';
import ClearCartOnMount from '@/components/clear-cart-on-mount';

const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';
const labels:Record<string,string>={pending_payment:'Pending payment',payment_review:'Payment under review',processing:'Processing',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled'};
type Props={params:Promise<{id:string}>;searchParams:Promise<{error?:string;message?:string;new?:string;method?:string}>};
export default async function OrderPage({params,searchParams}:Props){
 const {id}=await params;
 const query=await searchParams;
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 const {data:order}=await supabase.from('orders').select('id,customer_name,total_mmk,status,created_at,payment_method,payment_reference,payment_proof_path').eq('id',id).eq('user_id',user.id).maybeSingle();
 if(!order)notFound();
 const [{data:items},{data:methods}]=await Promise.all([
  supabase.from('order_items').select('product_name,quantity,unit_price_mmk,details').eq('order_id',order.id),
  supabase.from('payment_methods').select('code,display_name,account_name,account_number,instructions').eq('is_active',true).order('sort_order')
 ]);
 const canPay=order.status==='pending_payment';
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-3xl">
  <ClearCartOnMount clear={query.new==='1'}/>
  <Link href="/account/orders" className="text-sm text-cyan-200">← My orders</Link>
  <section className="glass mt-7 rounded-3xl p-7 md:p-9">
   <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">JBE DIGITAL ORDER</p>
   <h1 className="mt-3 text-3xl font-black">Order {query.new==='1'?'submitted':'details'}</h1>
   <p className="mt-2 break-all text-sm text-slate-400">Order ID: {order.id}</p>
   <div className="mt-6 inline-flex rounded-full border border-amber-300/20 bg-amber-300/10 px-4 py-2 text-sm font-semibold text-amber-100">{labels[order.status]??order.status}</div>
   {query.error&&<p role="alert" className="mt-5 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{query.error}</p>}
   {query.message&&<p role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">{query.message}</p>}
   <div className="mt-8 space-y-3">{(items??[]).map((item,i)=><div key={i} className="flex justify-between gap-4 border-b border-white/10 pb-3 text-sm"><span>{item.product_name} · {String((item.details as {variant_name?:string})?.variant_name??'Package')} × {item.quantity}</span><strong className="whitespace-nowrap text-cyan-200">{money(item.unit_price_mmk*item.quantity)}</strong></div>)}</div>
   <div className="mt-5 flex justify-between text-xl font-black"><span>Total</span><span className="text-cyan-200">{money(order.total_mmk)}</span></div>
   {canPay&&<div className="mt-8 border-t border-white/10 pt-7">
    <h2 className="text-xl font-bold">Payment instructions</h2>
    <p className="mt-2 text-sm leading-6 text-slate-400">Transfer the exact order total to one of the available JBE Digital accounts below. Then enter the transaction reference and upload your payment screenshot.</p>
    {!methods?.length?<div className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm leading-6 text-amber-100">KPay / AYA Pay receiving accounts have not been configured yet. Please wait until JBE Digital publishes its official payment details. Do not transfer money to an unverified account.</div>:<>
     <div className="mt-5 grid gap-3 sm:grid-cols-2">{methods.map(method=><div key={method.code} className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
      <p className="font-bold text-cyan-200">{method.display_name}</p>
      <p className="mt-3 text-xs text-slate-400">Account name</p><p className="font-semibold">{method.account_name}</p>
      <p className="mt-2 text-xs text-slate-400">Phone / Account number</p><p className="break-all font-semibold">{method.account_number}</p>
      {method.instructions&&<p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-400">{method.instructions}</p>}
     </div>)}</div>
     <form action={submitOrderPayment} encType="multipart/form-data" className="mt-6 space-y-4 rounded-2xl border border-cyan-300/15 bg-cyan-300/5 p-5">
      <input type="hidden" name="order_id" value={order.id}/>
      <label className="block text-sm text-slate-300">Payment method<select name="payment_method" defaultValue={query.method??methods[0]?.code??""} required className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white">{methods.map(method=><option key={method.code} value={method.code}>{method.display_name}</option>)}</select></label>
      <label className="block text-sm text-slate-300">Transaction reference / Transaction ID<input name="payment_reference" required minLength={3} maxLength={100} placeholder="Enter the reference shown in your payment app" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white"/></label>
      <label className="block text-sm text-slate-300">Payment screenshot (JPG, PNG or WebP; max 5 MB)<input name="payment_proof" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-white"/></label>
      <button className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-5 py-3 font-bold text-slate-950">Submit payment for review</button>
     </form>
    </>}
   </div>}
   {order.status==='payment_review'&&<div className="mt-8 rounded-xl border border-cyan-300/15 bg-cyan-300/5 p-4 text-sm leading-6 text-cyan-100">Your payment details and screenshot have been submitted. JBE Digital will review the payment and update your order status. You do not need to submit again.</div>}
   {order.status==='rejected'&&<div className="mt-8 rounded-xl border border-rose-300/15 bg-rose-300/5 p-4 text-sm leading-6 text-rose-100">Your payment or order was rejected. Please contact JBE Digital support for the next step.</div>}
   <Link href="/account/orders" className="mt-7 inline-flex rounded-xl border border-white/15 px-5 py-3 font-semibold">View all orders</Link>
  </section>
 </div></main>;
}
