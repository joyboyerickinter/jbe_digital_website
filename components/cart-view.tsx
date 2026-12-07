'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';

type Item={id:string;variant_id:string;name:string;variant_name:string;slug:string;price_mmk:number;quantity:number};
const KEY='jbe-digital-cart';
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';

export default function CartView(){
 const [items,setItems]=useState<Item[]>([]);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  const load=()=>{try{setItems(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch{setItems([]);}setReady(true);};
  load();window.addEventListener('jbe-cart-updated',load);window.addEventListener('storage',load);
  return()=>{window.removeEventListener('jbe-cart-updated',load);window.removeEventListener('storage',load);};
 },[]);
 function save(next:Item[]){setItems(next);localStorage.setItem(KEY,JSON.stringify(next));window.dispatchEvent(new Event('jbe-cart-updated'));}
 const total=items.reduce((sum,item)=>sum+item.price_mmk*item.quantity,0);
 return <main className="min-h-screen px-5 py-12"><div className="mx-auto max-w-4xl">
  <Link href="/" className="text-sm text-cyan-200">← Continue shopping</Link>
  <h1 className="mt-6 text-4xl font-black">Your cart</h1>
  <p className="mt-2 text-slate-400">Review your selected packages before checkout.</p>
  {!ready?<p className="mt-10 text-slate-400">Loading cart…</p>:items.length===0?<div className="glass mt-8 rounded-2xl p-10 text-center"><ShoppingBag size={42} className="mx-auto text-cyan-200"/><h2 className="mt-4 text-xl font-bold">Your cart is empty</h2><p className="mt-2 text-sm text-slate-400">Choose an available package from the store to get started.</p><Link href="/#products" className="mt-6 inline-block rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">Browse products</Link></div>:<>
   <div className="mt-8 space-y-3">{items.map(item=><article key={item.id} className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"><div><h2 className="font-bold">{item.name}</h2><p className="mt-1 text-sm text-slate-400">{item.variant_name} · {money(item.price_mmk)} each</p></div><div className="flex items-center gap-3"><button aria-label="Decrease quantity" onClick={()=>save(item.quantity<=1?items.filter(x=>x.id!==item.id):items.map(x=>x.id===item.id?{...x,quantity:x.quantity-1}:x))} className="rounded-lg border border-white/15 p-2"><Minus size={15}/></button><span className="w-5 text-center">{item.quantity}</span><button aria-label="Increase quantity" onClick={()=>save(items.map(x=>x.id===item.id?{...x,quantity:Math.min(20,x.quantity+1)}:x))} className="rounded-lg border border-white/15 p-2"><Plus size={15}/></button><button aria-label="Remove item" onClick={()=>save(items.filter(x=>x.id!==item.id))} className="rounded-lg border border-rose-400/20 p-2 text-rose-300"><Trash2 size={15}/></button></div><strong className="min-w-24 text-right text-cyan-200">{money(item.price_mmk*item.quantity)}</strong></article>)}</div>
   <div className="glass mt-6 rounded-2xl p-6"><div className="flex justify-between text-lg font-bold"><span>Estimated subtotal</span><span className="text-cyan-200">{money(total)}</span></div><p className="mt-3 text-xs leading-5 text-slate-500">The checkout server rechecks each package's active status and database price before saving your order.</p><Link href="/checkout" className="mt-6 block w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-5 py-3 text-center font-bold text-slate-950">Continue to checkout</Link></div>
  </>}
 </div></main>;
}
