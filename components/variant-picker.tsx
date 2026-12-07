'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Variant={id:string;name:string;description:string|null;price_mmk:number};
const KEY='jbe-digital-cart';
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';

export default function VariantPicker({product,variants}:{product:{id:string;name:string;slug:string};variants:Variant[]}){
 const [selected,setSelected]=useState(variants[0]?.id??'');
 const [added,setAdded]=useState(false);
 const router=useRouter();
 const current=variants.find(v=>v.id===selected);
 function add(){
  if(!current)return;
  const item={id:current.id,variant_id:current.id,product_id:product.id,name:product.name,variant_name:current.name,slug:product.slug,price_mmk:current.price_mmk,quantity:1};
  try{
   const cart=JSON.parse(localStorage.getItem(KEY)||'[]') as typeof item[];
   const existing=cart.find(x=>x.id===item.id);
   const next=existing?cart.map(x=>x.id===item.id?{...x,quantity:x.quantity+1}:x):[...cart,item];
   localStorage.setItem(KEY,JSON.stringify(next));
   window.dispatchEvent(new Event('jbe-cart-updated'));
   setAdded(true);
  }catch{setAdded(false);}
 }
 if(!variants.length)return <div className="mt-7 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm leading-6 text-amber-100">Packages and current prices are being prepared. Ordering for this product will open after the package list is published.</div>;
 return <div className="mt-7">
  <label htmlFor="package" className="block text-sm font-semibold text-slate-200">Choose package</label>
  <select id="package" value={selected} onChange={e=>{setSelected(e.target.value);setAdded(false);}} className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-300">
   {variants.map(v=><option key={v.id} value={v.id}>{v.name} — {money(v.price_mmk)}</option>)}
  </select>
  {current?.description&&<p className="mt-2 text-sm text-slate-400">{current.description}</p>}
  {current&&<p className="mt-4 text-2xl font-black text-cyan-200">{money(current.price_mmk)}</p>}
  <div className="mt-5 flex flex-wrap gap-3">
   <button onClick={add} disabled={!current} className="rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-3 font-bold text-slate-950 disabled:opacity-40">{added?'Added to cart ✓':'Add to cart'}</button>
   <button onClick={()=>router.push('/cart')} className="rounded-xl border border-white/15 px-6 py-3 font-semibold">View cart</button>
  </div>
 </div>;
}
