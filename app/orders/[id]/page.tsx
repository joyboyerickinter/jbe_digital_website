import Link from 'next/link';
import { notFound,redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';
const labels:Record<string,string>={pending_payment:'Pending payment',payment_review:'Payment under review',processing:'Processing',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled'};
export default async function OrderPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 const {data:order}=await supabase.from('orders').select('id,customer_name,total_mmk,status,created_at').eq('id',id).eq('user_id',user.id).maybeSingle();
 if(!order)notFound();
 const {data:items}=await supabase.from('order_items').select('product_name,quantity,unit_price_mmk,details').eq('order_id',order.id);
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-3xl">
  <Link href="/account/orders" className="text-sm text-cyan-200">← My orders</Link>
  <section className="glass mt-7 rounded-3xl p-7 md:p-9">
   <p className="text-xs font-bold tracking-[0.2em] text-cyan-300">JBE DIGITAL ORDER</p>
   <h1 className="mt-3 text-3xl font-black">Order submitted</h1>
   <p className="mt-2 break-all text-sm text-slate-400">Order ID: {order.id}</p>
   <div className="mt-6 inline-flex rounded-full border border-amber-300/20 bg-amber-300/10 px-4 py-2 text-sm font-semibold text-amber-100">{labels[order.status]??order.status}</div>
   <div className="mt-8 space-y-3">{(items??[]).map((item,i)=><div key={i} className="flex justify-between gap-4 border-b border-white/10 pb-3 text-sm"><span>{item.product_name} · {String((item.details as {variant_name?:string})?.variant_name??'Package')} × {item.quantity}</span><strong className="whitespace-nowrap text-cyan-200">{money(item.unit_price_mmk*item.quantity)}</strong></div>)}</div>
   <div className="mt-5 flex justify-between text-xl font-black"><span>Total</span><span className="text-cyan-200">{money(order.total_mmk)}</span></div>
   <div className="mt-7 rounded-xl border border-cyan-300/15 bg-cyan-300/5 p-4 text-sm leading-6 text-slate-300">Your order has been saved. KPay / AYA Pay receiving details and payment screenshot submission will be enabled once the shop payment accounts are configured. Please do not transfer money to an unverified account.</div>
   <Link href="/account/orders" className="mt-7 inline-flex rounded-xl border border-white/15 px-5 py-3 font-semibold">View all orders</Link>
  </section>
 </div></main>;
}
