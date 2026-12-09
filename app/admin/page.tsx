import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createProduct,updateProduct,setProductActive,createVariant,setVariantActive,updateOrderStatus,updatePaymentMethod,updateVariant,deleteVariant,deleteProduct } from './actions';

type Props={searchParams:Promise<{error?:string;message?:string;product_id?:string}>};
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';
const statuses=['pending_payment','payment_review','processing','completed','rejected','cancelled'];
const field='w-full rounded-xl border border-white/10 bg-slate-950/70 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300';
export default async function AdminPage({searchParams}:Props){
 const params=await searchParams;
 const selectedProductId=params.product_id??'';
 const supabase=await createClient();if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')return <main className="min-h-screen px-5 py-16"><div className="glass mx-auto max-w-xl rounded-3xl p-8 text-center"><h1 className="text-3xl font-black">Admin access required</h1><p className="mt-3 text-slate-400">This account is not assigned the trusted JBE Digital admin role.</p><Link href="/account" className="mt-6 inline-block rounded-xl border border-white/15 px-5 py-3">Back to account</Link></div></main>;
 const [{data:products},{data:variants},{data:orderRows},{data:paymentMethods},{data:profiles}] = await Promise.all([
  supabase.from('products').select('id,name,slug,description,category,price_mmk,badge,image_url,is_active').order('sort_order'),
  supabase.from('product_variants').select('id,product_id,name,price_mmk,is_active,description').order('sort_order'),
  supabase.from('orders').select('id,customer_name,customer_phone,total_mmk,status,created_at,payment_method,payment_reference,payment_proof_path').order('created_at',{ascending:false}).limit(50),
  supabase.from('payment_methods').select('id,code,display_name,account_name,account_number,instructions,is_active').order('sort_order'),
  supabase.from('profiles').select('id,full_name,phone,role,created_at').order('created_at',{ascending:false}).limit(100)
 ]);
 const orders=await Promise.all((orderRows??[]).map(async order=>{
  let proof_url:string|null=null;
  if(order.payment_proof_path){
   const {data}=await supabase.storage.from('payment-proofs').createSignedUrl(order.payment_proof_path,3600);
   proof_url=data?.signedUrl??null;
  }
  return {...order,proof_url};
 }));
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-6xl">
  <div className="flex flex-wrap items-end justify-between gap-4"><div><Link href="/" className="text-sm text-cyan-200">← Storefront</Link><p className="mt-5 text-xs font-bold tracking-[0.2em] text-cyan-300">JBE DIGITAL CONTROL PANEL</p><h1 className="mt-2 text-4xl font-black">Admin Dashboard</h1></div><span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-3 py-2 text-xs text-emerald-200">Admin verified</span></div>
  {params.error&&<p role="alert" className="mt-6 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{params.error}</p>}
  {params.message&&<p role="status" className="mt-6 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">{params.message}</p>}
  <nav className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-4">{[{href:'#products',label:'Products Management',hint:'Products & packages'},{href:'#payments',label:'Payment Method Management',hint:'KBZPay / AYA Pay'},{href:'#orders',label:'Order Management',hint:'Review & fulfillment'},{href:'#users',label:'User Management',hint:'Customer accounts'}].map(item=><a key={item.href} href={item.href} className="glass rounded-xl border border-white/10 p-4 hover:border-cyan-300/40"><strong className="block text-sm text-cyan-200">{item.label}</strong><span className="mt-1 block text-xs text-slate-500">{item.hint}</span></a>)}</nav>
  <section id="payments" className="mt-9 scroll-mt-8"><h2 className="text-2xl font-bold">Payment Method Management</h2><p className="mt-2 text-sm text-slate-400">Add the official receiving account details customers will see during checkout. Activate a method only after checking the account information.</p>
   <div className="mt-5 grid gap-4 md:grid-cols-2">{(paymentMethods??[]).map(method=><form key={method.code} action={updatePaymentMethod} className="glass space-y-3 rounded-2xl p-5">
    <input type="hidden" name="code" value={method.code}/>
    <h3 className="font-bold text-cyan-200">{method.display_name}</h3>
    <label className="block text-sm text-slate-300">Account name<input name="account_name" required maxLength={120} defaultValue={method.account_name??''} className={field}/></label>
    <label className="block text-sm text-slate-300">Phone / Account number<input name="account_number" required maxLength={60} defaultValue={method.account_number??''} className={field}/></label>
    <label className="block text-sm text-slate-300">Payment instructions (optional)<textarea name="instructions" maxLength={500} rows={2} defaultValue={method.instructions??''} className={field}/></label>
    <label className="flex items-center gap-3 text-sm text-slate-300"><input type="checkbox" name="is_active" value="true" defaultChecked={method.is_active} className="h-4 w-4 accent-cyan-300"/> Show this payment method to customers</label>
    <button className="w-full rounded-xl border border-cyan-300/30 px-4 py-3 text-sm font-bold text-cyan-200">Save payment account</button>
   </form>)}</div>
  </section>
  <section id="products" className="mt-9 scroll-mt-8"><h2 className="text-2xl font-bold">Products Management</h2><h3 className="mt-5 text-xl font-semibold">Add a new product</h3><p className="mt-2 text-sm text-slate-400">Create a storefront product and optionally upload its cover image. Images: JPG, PNG or WebP, up to 5 MB.</p>
   <form action={createProduct} encType="multipart/form-data" className="glass mt-5 grid gap-4 rounded-2xl p-5 md:grid-cols-2">
    <label className="space-y-2 text-sm text-slate-300">Product name<input name="name" required minLength={2} maxLength={120} placeholder="e.g. Canva Pro" className={field}/></label>
    <label className="space-y-2 text-sm text-slate-300">URL slug (optional)<input name="slug" maxLength={90} placeholder="canva-pro (auto from name)" className={field}/></label>
    <label className="space-y-2 text-sm text-slate-300">Category<select name="category" required defaultValue="Digital Products" className={field}><option>Digital Products</option><option>Game Top-up</option></select></label>
    <label className="space-y-2 text-sm text-slate-300">Badge (optional)<input name="badge" maxLength={60} placeholder="Popular / New" className={field}/></label>
    <label className="space-y-2 text-sm text-slate-300">Starting price (MMK)<input name="price_mmk" type="number" min="0" max="2000000000" step="1" defaultValue="0" required className={field}/><span className="block text-xs text-slate-500">Package prices can be added separately below.</span></label>
    <label className="space-y-2 text-sm text-slate-300">Product image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={field}/></label>
    <label className="space-y-2 text-sm text-slate-300 md:col-span-2">Description<textarea name="description" rows={3} maxLength={1000} placeholder="Describe this product for customers..." className={field}/></label>
    <div className="md:col-span-2"><button className="rounded-xl bg-cyan-300 px-6 py-3 font-bold text-slate-950">＋ Create product</button></div>
   </form>
  </section>
  <section className="mt-8"><h3 className="text-xl font-semibold">Manage products & packages</h3><p className="mt-2 text-sm text-slate-400">Edit product information, replace images, publish or hide products, and manage package pricing.</p>
   <form method="get" action="/admin" className="glass mt-5 flex flex-wrap items-end gap-3 rounded-2xl p-4"><label className="min-w-0 flex-1 text-sm text-slate-300">Select a product<select name="product_id" defaultValue={selectedProductId} required className={field+" mt-2"}><option value="">Choose a product…</option>{(products??[]).map(product=><option key={product.id} value={product.id}>{product.name}</option>)}</select></label><button className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950">Open product</button></form>
   {!selectedProductId?<p className="mt-4 rounded-xl border border-white/10 p-5 text-sm text-slate-400">Select a product above to view and manage its details and packages. Product and package lists are not expanded by default.</p>:<div className="mt-5 grid gap-5 md:grid-cols-2">{(products??[]).filter(product=>product.id===selectedProductId).map(product=><article key={product.id} className="glass rounded-2xl p-5">
    <div className="flex items-center gap-4">{product.image_url?<img src={product.image_url} alt={product.name} className="h-16 w-16 rounded-xl border border-white/10 object-cover"/>:<div className="grid h-16 w-16 place-items-center rounded-xl bg-white/5 text-xs text-slate-500">No image</div>}<div className="min-w-0"><h3 className="font-bold">{product.name}</h3><p className="truncate text-xs text-slate-500">{product.slug}</p><span className={product.is_active?'text-xs text-emerald-300':'text-xs text-amber-300'}>{product.is_active?'Published':'Hidden'}</span></div></div>
    <form action={updateProduct} encType="multipart/form-data" className="mt-4 grid gap-3 border-t border-white/10 pt-4">
     <input type="hidden" name="product_id" value={product.id}/>
     <input name="name" required minLength={2} maxLength={120} defaultValue={product.name} aria-label="Product name" className={field}/>
     <input name="slug" maxLength={90} defaultValue={product.slug} aria-label="Product slug" className={field}/>
     <div className="grid grid-cols-2 gap-3"><select name="category" defaultValue={product.category} className={field}><option>Digital Products</option><option>Game Top-up</option></select><input name="badge" maxLength={60} defaultValue={product.badge??''} placeholder="Badge" className={field}/></div>
     <input name="price_mmk" type="number" min="0" max="2000000000" step="1" required defaultValue={product.price_mmk} aria-label="Starting price MMK" className={field}/>
     <textarea name="description" rows={2} maxLength={1000} defaultValue={product.description??''} placeholder="Description" className={field}/>
     <label className="space-y-2 text-xs text-slate-400">Replace image (optional)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={field}/></label>
     <button className="rounded-xl border border-cyan-300/30 px-4 py-3 text-sm font-bold text-cyan-200">Save product changes</button>
    </form>
    <form action={deleteProduct} className="mt-3"><input type="hidden" name="product_id" value={product.id}/><button className="w-full rounded-xl border border-rose-400/30 px-4 py-2 text-xs text-rose-200">Delete product and its packages</button></form>
    <form action={setProductActive} className="mt-3"><input type="hidden" name="product_id" value={product.id}/><input type="hidden" name="active" value={String(!product.is_active)}/><button className="w-full rounded-xl border border-white/10 px-4 py-2 text-xs text-slate-300">{product.is_active?'Hide from storefront':'Publish to storefront'}</button></form>
    <div className="mt-5 border-t border-white/10 pt-4"><h4 className="font-semibold">Packages</h4>
     <div className="mt-3 space-y-2">{(variants??[]).filter(v=>v.product_id===product.id).map(v=><div key={v.id} className="rounded-xl border border-white/10 p-3"><form action={updateVariant} className="grid gap-2 sm:grid-cols-2"><input type="hidden" name="variant_id" value={v.id}/><input type="hidden" name="product_id" value={product.id}/><input name="name" required minLength={2} maxLength={120} defaultValue={v.name} className={field}/><input name="price_mmk" type="number" min="0" max="2000000000" step="1" required defaultValue={v.price_mmk} className={field}/><input name="description" maxLength={250} defaultValue={v.description??''} placeholder="Package note" className={field}/><button className="rounded-lg border border-cyan-300/30 px-3 py-2 text-xs font-semibold text-cyan-200">Save package</button></form><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-400">{v.is_active?'Published':'Hidden'}</span><div className="flex gap-2"><form action={setVariantActive}><input type="hidden" name="variant_id" value={v.id}/><input type="hidden" name="active" value={String(!v.is_active)}/><button className="rounded-lg border border-white/15 px-3 py-2 text-xs">{v.is_active?'Hide':'Publish'}</button></form><form action={deleteVariant}><input type="hidden" name="variant_id" value={v.id}/><input type="hidden" name="product_id" value={product.id}/><button className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs text-rose-200">Delete</button></form></div></div></div>)}
      {!(variants??[]).some(v=>v.product_id===product.id)&&<p className="rounded-xl bg-white/5 p-3 text-sm text-slate-400">No packages added yet.</p>}
     </div>
     <form action={createVariant} className="mt-4 space-y-3"><input type="hidden" name="product_id" value={product.id}/><input name="name" required minLength={2} maxLength={120} placeholder="Package name (e.g. 86 Diamonds)" className={field}/><input name="price_mmk" type="number" required min="0" max="2000000000" step="1" placeholder="Price in MMK (Ks)" className={field}/><input name="description" maxLength={250} placeholder="Package note (optional)" className={field}/><button className="w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950">Add package</button></form>
    </div>
   </article>)}</div>}
  </section>
  <section id="orders" className="mt-12 scroll-mt-8"><h2 className="text-2xl font-bold">Order Management</h2><p className="mt-2 text-sm text-slate-400">Review orders and update fulfillment status.</p>
   <div className="mt-5 space-y-3">{!(orders??[]).length?<div className="glass rounded-2xl p-6 text-sm text-slate-400">No orders have been submitted yet.</div>:(orders??[]).map(order=><article key={order.id} className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"><div><p className="font-bold">{order.customer_name} · {money(order.total_mmk)}</p><p className="mt-1 text-xs text-slate-400">{order.id} · {order.customer_phone}</p><p className="mt-1 text-xs text-slate-500">{new Date(order.created_at).toLocaleString('en-GB')}</p>
      <p className="mt-2 text-xs text-slate-400">Payment: {order.payment_method??'Not submitted'} · Transaction: {order.payment_reference??'—'}</p>
      {order.proof_url&&<a href={order.proof_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-cyan-200 underline">View payment screenshot</a>}</div><form action={updateOrderStatus} className="flex flex-wrap items-center gap-2"><input type="hidden" name="order_id" value={order.id}/><select name="status" defaultValue={order.status} className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm">{statuses.map(status=><option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select><button className="rounded-lg border border-cyan-300/30 px-3 py-2 text-sm font-semibold text-cyan-200">Update</button></form></article>)}</div>
  </section>
  <section id="users" className="mt-12 scroll-mt-8"><h2 className="text-2xl font-bold">User Management</h2><p className="mt-2 text-sm text-slate-400">Customer profiles registered in JBE Digital. Admin privileges remain controlled securely through Supabase Auth.</p><div className="mt-5 space-y-3">{(profiles??[]).length===0?<div className="glass rounded-xl p-5 text-sm text-slate-400">No customer profiles found.</div>:(profiles??[]).map(profile=><article key={profile.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-xl p-4"><div><p className="font-semibold">{profile.full_name||"Unnamed customer"}</p><p className="mt-1 text-xs text-slate-400">{profile.phone||"No phone number"} · {profile.id}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">{profile.role}</span></article>)}</div></section>
 </div></main>;
}
