'use client';

import { useEffect, useState } from 'react';
import { placeOrder } from '@/app/checkout/actions';

type Item={id:string;variant_id:string;name:string;variant_name:string;quantity:number;price_mmk:number};
const KEY='jbe-digital-cart';
const money=(n:number)=>new Intl.NumberFormat('en-US').format(n)+' Ks';

export default function CheckoutForm({email,fullName,phone}:{email:string;fullName:string;phone:string}){
 const [items,setItems]=useState<Item[]>([]);
 const [ready,setReady]=useState(false);
 useEffect(()=>{try{setItems(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch{setItems([]);}setReady(true);},[]);
 const total=items.reduce((sum,item)=>sum+item.price_mmk*item.quantity,0);
 return <form action={placeOrder} className="glass mt-8 space-y-5 rounded-2xl p-6 md:p-8">
  <section><h2 className="text-xl font-bold">Contact information</h2>
   <label className="mt-4 block text-sm text-slate-300">Full name<input name="customer_name" required minLength={2} maxLength={120} defaultValue={fullName} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300"/></label>
   <label className="mt-4 block text-sm text-slate-300">Phone number (KPay / AYA Pay contact)<input name="customer_phone" required maxLength={40} defaultValue={phone} placeholder="09xxxxxxxxx" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300"/></label>
   <label className="mt-4 block text-sm text-slate-300">Email<input name="customer_email" type="email" maxLength={254} defaultValue={email} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300"/></label>
   <label className="mt-4 block text-sm text-slate-300">Order note / Player ID / Region (optional)<textarea name="customer_note" maxLength={1000} rows={3} placeholder="Enter any required game ID, server, region or delivery notes" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none focus:border-cyan-300"/></label>
  </section>
  <section className="border-t border-white/10 pt-5"><h2 className="text-xl font-bold">Order summary</h2>
   {!ready?<p className="mt-4 text-sm text-slate-400">Loading cart…</p>:items.length===0?<p className="mt-4 text-sm text-amber-200">Your cart is empty. Return to the cart and add a package.</p>:<div className="mt-4 space-y-3">{items.map(item=><div key={item.id} className="flex justify-between gap-4 text-sm"><span className="text-slate-300">{item.name} · {item.variant_name} × {item.quantity}</span><strong className="whitespace-nowrap text-cyan-200">{money(item.price_mmk*item.quantity)}</strong></div>)}</div>}
   <div className="mt-5 flex justify-between border-t border-white/10 pt-4 text-lg font-bold"><span>Estimated total</span><span className="text-cyan-200">{money(total)}</span></div>
   <p className="mt-3 text-xs leading-5 text-slate-500">The server checks each selected package and calculates the order total from the database. After placing your order, the order page will show available KPay / AYA Pay account details and let you submit your transaction reference and payment screenshot.</p>
  </section>
  <input type="hidden" name="items" value={JSON.stringify(items.map(i=>({variant_id:i.variant_id??i.id,quantity:i.quantity})))}/>
  <button disabled={!ready||items.length===0} className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 px-6 py-3 font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">Place order</button>
 </form>;
}
