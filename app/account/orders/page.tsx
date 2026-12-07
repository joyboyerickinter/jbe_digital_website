import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';
const labels:Record<string,string>={pending_payment:'Pending payment',payment_review:'Payment under review',processing:'Processing',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled'};
export default async function MyOrdersPage(){
 const supabase=await createClient();if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/account');
 const {data:orders}=await supabase.from('orders').select('id,total_mmk,status,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(50);
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-4xl">
  <Link href="/account" className="text-sm text-cyan-200">← My account</Link>
  <h1 className="mt-6 text-4xl font-black">My orders</h1>
  {!orders?.length?<div className="glass mt-8 rounded-2xl p-8 text-center"><p className="text-slate-300">You have not placed any orders yet.</p><Link href="/#products" className="mt-5 inline-block rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">Browse products</Link></div>:<div className="mt-8 space-y-3">{orders.map(order=><Link key={order.id} href={'/orders/'+order.id} className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 hover:border-cyan-300/30"><div><p className="font-bold">Order {order.id.slice(0,8).toUpperCase()}</p><p className="mt-1 text-xs text-slate-400">{new Date(order.created_at).toLocaleString('en-GB')}</p></div><div className="text-right"><p className="font-bold text-cyan-200">{money(order.total_mmk)}</p><p className="mt-1 text-xs text-slate-400">{labels[order.status]??order.status}</p></div></Link>)}</div>}
 </div></main>;
}
