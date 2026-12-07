import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createVariant,setVariantActive,updateOrderStatus } from './actions';

type Props={searchParams:Promise<{error?:string;message?:string}>};
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';
const statuses=['pending_payment','payment_review','processing','completed','rejected','cancelled'];
export default async function AdminPage({searchParams}:Props){
 const params=await searchParams;
 const supabase=await createClient();if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')return <main className="min-h-screen px-5 py-16"><div className="glass mx-auto max-w-xl rounded-3xl p-8 text-center"><h1 className="text-3xl font-black">Admin access required</h1><p className="mt-3 text-slate-400">This account is not assigned the trusted JBE Digital admin role.</p><Link href="/account" className="mt-6 inline-block rounded-xl border border-white/15 px-5 py-3">Back to account</Link></div></main>;
 const [{data:products},{data:variants},{data:orders}] = await Promise.all([
  supabase.from('products').select('id,name,slug,is_active').order('sort_order'),
  supabase.from('product_variants').select('id,product_id,name,price_mmk,is_active,description').order('sort_order'),
  supabase.from('orders').select('id,customer_name,customer_phone,total_mmk,status,created_at').order('created_at',{ascending:false}).limit(50)
 ]);
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-6xl">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><Link href="/" className="text-sm text-cyan-200">← Storefront</Link><p className="mt-5 text-xs font-bold tracking-[0.2em] text-cyan-300">JBE DIGITAL CONTROL PANEL</p><h1 className="mt-2 text-4xl font-black">Admin Dashboard</h1></div><span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-3 py-2 text-xs text-emerald-200">Admin verified</span></div>
  {params.error&&<p role="alert" className="mt-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{params.error}</p>}
  {params.message&&<p role="status" className="mt-6 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">{params.message}</p>}
  <section className="mt-9"><h2 className="text-2xl font-bold">Product packages & pricing</h2><p className="mt-2 text-sm text-slate-400">Create the actual packages and current MMK prices customers can select. No old seed prices are automatically published.</p>
   <div className="mt-5 grid gap-5 md:grid-cols-2">{(products??[]).map(product=><article key={product.id} className="glass rounded-2xl p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-bold">{product.name}</h3><span className="text-xs text-slate-500">{product.slug}</span></div>
    <div className="mt-4 space-y-2">{(variants??[]).filter(v=>v.product_id===product.id).map(v=><div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3"><div><p className="font-semibold">{v.name}</p><p className="text-sm text-cyan-200">{money(v.price_mmk)} · {v.is_active?'Published':'Hidden'}</p></div><form action={setVariantActive}><input type="hidden" name="variant_id" value={v.id}/><input type="hidden" name="active" value={String(!v.is_active)}/><button className="rounded-lg border border-white/15 px-3 py-2 text-xs">{v.is_active?'Hide':'Publish'}</button></form></div>)}
     {!(variants??[]).some(v=>v.product_id===product.id)&&<p className="rounded-xl bg-white/5 p-3 text-sm text-slate-400">No packages added yet.</p>}
    </div>
    <form action={createVariant} className="mt-4 space-y-3 border-t border-white/10 pt-4"><input type="hidden" name="product_id" value={product.id}/><input name="name" required minLength={2} maxLength={120} placeholder="Package name (e.g. 86 Diamonds)" className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm outline-none focus:border-cyan-300"/><input name="price_mmk" type="number" required min="0" max="2000000000" step="1" placeholder="Price in MMK (Ks)" className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm outline-none focus:border-cyan-300"/><input name="description" maxLength={250} placeholder="Package note (optional)" className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm outline-none focus:border-cyan-300"/><button className="w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950">Add package</button></form>
   </article>)}</div>
  </section>
  <section className="mt-12"><h2 className="text-2xl font-bold">Recent orders</h2><p className="mt-2 text-sm text-slate-400">Review orders and update fulfillment status. Payment proof review will be added with the payment submission step.</p>
   <div className="mt-5 space-y-3">{!(orders??[]).length?<div className="glass rounded-2xl p-6 text-sm text-slate-400">No orders have been submitted yet.</div>:(orders??[]).map(order=><article key={order.id} className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"><div><p className="font-bold">{order.customer_name} · {money(order.total_mmk)}</p><p className="mt-1 text-xs text-slate-400">{order.id} · {order.customer_phone}</p><p className="mt-1 text-xs text-slate-500">{new Date(order.created_at).toLocaleString('en-GB')}</p></div><form action={updateOrderStatus} className="flex flex-wrap items-center gap-2"><input type="hidden" name="order_id" value={order.id}/><select name="status" defaultValue={order.status} className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm">{statuses.map(status=><option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select><button className="rounded-lg border border-cyan-300/30 px-3 py-2 text-sm font-semibold text-cyan-200">Update</button></form></article>)}</div>
  </section>
 </div></main>;
}
