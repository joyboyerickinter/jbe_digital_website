import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {clearOrders} from '../../actions';
import ConfirmSubmitButton from '@/components/confirm-submit-button';

const statuses=['pending_payment','payment_review','processing','completed','rejected','cancelled'] as const;
const labels:Record<string,string>={pending_payment:'Pending Payment',payment_review:'Payment Review',processing:'Processing',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled'};
const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(new Date(value+'T00:00:00Z').getTime());
const toMyanmarStart=(value:string)=>new Date(value+'T00:00:00+06:30').toISOString();

export default async function ClearOrdersPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')redirect('/admin');
 const params=await searchParams;
 const startDate=typeof params.start_date==='string'?params.start_date:'';
 const endDate=typeof params.end_date==='string'?params.end_date:'';
 const raw=params.statuses;
 const selected=raw===undefined?([...statuses] as string[]):(Array.isArray(raw)?raw:[raw]);
 const safeStatuses=selected.filter(s=>statuses.includes(s as typeof statuses[number]));
 let count:number|null=null;
 let previewError='';
 if(validDate(startDate)&&validDate(endDate)&&startDate<=endDate&&safeStatuses.length){
  const from=toMyanmarStart(startDate);
  const to=new Date(endDate+'T00:00:00+06:30');to.setUTCDate(to.getUTCDate()+1);
  const result=await supabase.from('orders').select('id',{count:'exact',head:true}).gte('created_at',from).lt('created_at',to.toISOString()).in('status',safeStatuses);
  count=result.count??0;
  previewError=result.error?.message??'';
 }
 const previewRequested=params.preview==='1';
 const message=typeof params.message==='string'?params.message:'';
 const error=typeof params.error==='string'?params.error:'';
 return <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-4xl">
  <Link href="/admin/orders" className="text-sm text-cyan-200">← Order Management</Link>
  <div className="mt-6"><p className="text-xs font-bold tracking-[0.22em] text-rose-300">JBE DIGITAL · ORDER TOOLS</p><h1 className="mt-2 text-3xl font-black">Clear Orders</h1><p className="mt-2 text-sm text-slate-400">Select a date range and order status. Matching orders and their payment screenshots will be permanently deleted.</p></div>
  {message&&<div className="mt-6 rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-4 text-sm text-emerald-200">{message}</div>}
  {error&&<div className="mt-6 rounded-xl border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-200">{error}</div>}
  <form method="get" className="glass mt-7 space-y-6 rounded-2xl p-6"><input type="hidden" name="preview" value="1"/>
   <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-200">Start Date<input required type="date" name="start_date" defaultValue={startDate || undefined} className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-3 text-white"/></label><label className="block text-sm font-semibold text-slate-200">End Date<input required type="date" name="end_date" defaultValue={endDate || undefined} className="mt-2 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-3 text-white"/></label></div>
   <div><p className="text-sm font-semibold text-slate-200">Order Status</p><p className="mt-1 text-xs text-slate-500">Select one or more statuses. All statuses are selected by default.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{statuses.map(st=><label key={st} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm text-slate-200"><input type="checkbox" name="statuses" value={st} defaultChecked={safeStatuses.includes(st)} className="h-4 w-4 accent-cyan-400"/>{labels[st]}</label>)}</div></div>
   <button type="submit" className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-5 py-3 text-sm font-bold text-cyan-100">Preview Matching Orders</button>
  </form>
  {previewRequested&&count===null&&<div className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm text-amber-100">Please select a valid Start Date, End Date and at least one Order Status, then click Preview again.</div>}
  {count!==null&&<section className="glass mt-6 rounded-2xl p-6"><p className="text-xs font-bold tracking-widest text-slate-400">MATCHING ORDERS</p><p className="mt-2 text-4xl font-black tabular-nums">{count.toLocaleString('en-US')}</p><p className="mt-2 text-sm text-slate-400">Date range: {startDate} to {endDate} (Myanmar time)</p><p className="mt-1 text-sm text-slate-400">Statuses: {safeStatuses.map(s=>labels[s]).join(', ')}</p>
   {previewError?<p className="mt-4 text-sm text-rose-300">{previewError}</p>:count===0?<p className="mt-4 text-sm text-emerald-200">No matching orders found. Nothing will be deleted.</p>:<form action={clearOrders} className="mt-6 space-y-4 border-t border-white/10 pt-5"><input type="hidden" name="start_date" value={startDate}/><input type="hidden" name="end_date" value={endDate}/>{safeStatuses.map(st=><input key={st} type="hidden" name="statuses" value={st}/>)}<div className="rounded-xl border border-rose-300/20 bg-rose-300/5 p-4 text-sm text-rose-100"><p className="font-bold">Permanent deletion warning</p><p className="mt-1 text-rose-100/75">Orders, related order items and payment screenshots will be removed. This cannot be undone. Customer accounts, products, packages and payment methods will remain.</p></div><label className="block text-sm font-semibold text-slate-200">Type DELETE to confirm<input required name="confirmation" autoComplete="off" placeholder="DELETE" className="mt-2 w-full rounded-xl border border-rose-300/20 bg-slate-950 px-3 py-3 text-white"/></label><ConfirmSubmitButton message={'Permanently delete '+count+' matching orders and their payment screenshots? This action cannot be undone.'} className="rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white hover:bg-rose-400">Confirm and Clear Orders</ConfirmSubmitButton><p className="text-xs text-slate-500">For reliability, a maximum of 500 orders is processed per confirmation. If more remain, the page will show the remaining count and you can confirm again.</p></form>}
  </section>}
 </div></main>;
}
