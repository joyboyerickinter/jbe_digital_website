import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {addPaymentMethod,updatePaymentMethod,deletePaymentMethod} from '../actions';
import ConfirmSubmitButton from '@/components/confirm-submit-button';

type Props={searchParams:Promise<{q?:string;error?:string;message?:string}>};
const f='w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-300';
export default async function Payments({searchParams}:Props){
 const params=await searchParams;const q=(params.q??'').trim();
 const s=await createClient();if(!s)redirect('/account');
 const {data:{user}}=await s.auth.getUser();if(!user)redirect('/account');if(user.app_metadata?.role!=='admin')redirect('/admin');
 let query=s.from('payment_methods').select('id,code,display_name,account_name,account_number,instructions,is_active').order('sort_order',{ascending:true});
 if(q)query=query.or('display_name.ilike.%'+q+'%,code.ilike.%'+q+'%,account_name.ilike.%'+q+'%,account_number.ilike.%'+q+'%');
 const {data:methods,error}=await query;
 return <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-7xl">
  <Link href="/admin" className="text-sm text-cyan-200">← Dashboard</Link>
  <h1 className="mt-6 text-3xl font-black">Payment Method Management</h1>
  <p className="mt-2 text-sm text-slate-400">Manage the payment options shown to customers at checkout.</p>
  {params.error&&<p role="alert" className="mt-5 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-200">{params.error}</p>}
  {params.message&&<p role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-200">{params.message}</p>}
  <section className="glass mt-7 rounded-2xl p-5">
   <h2 className="font-bold text-cyan-200">＋ Add Payment Method</h2>
   <form action={addPaymentMethod} className="mt-4 grid gap-3 md:grid-cols-4">
    <input name="display_name" required minLength={2} maxLength={80} placeholder="Payment method name (e.g. Wave Pay)" className={f}/>
    <input name="account_name" maxLength={120} placeholder="Account name" className={f}/>
    <input name="account_number" maxLength={60} placeholder="Phone / Account number" className={f}/>
    <input name="instructions" maxLength={500} placeholder="Instructions (optional)" className={f}/>
    <button className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950 md:col-span-4 md:justify-self-end">Add Payment Method</button>
   </form>
   <p className="mt-2 text-xs text-slate-500">New payment methods are added as disabled. Edit and enable them in the table after entering verified account details.</p>
  </section>
  <form action="/admin/payments" className="glass mt-5 flex gap-2 rounded-2xl p-3">
   <input name="q" defaultValue={q} placeholder="Search by payment name, code, account name or number…" className={f}/>
   <button className="rounded-xl border border-cyan-300/30 px-5 text-sm font-semibold text-cyan-200">Search</button>
   {q&&<Link href="/admin/payments" className="self-center px-2 text-sm text-slate-400">Clear</Link>}
  </form>
  <div className="glass mt-5 overflow-hidden rounded-2xl">
   <div className="overflow-x-auto">
    <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
     <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-4 py-4">Payment Method</th><th className="px-4 py-4">Account Name</th><th className="px-4 py-4">Account Number</th><th className="px-4 py-4">Instructions</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Action</th><th className="px-4 py-4">Delete</th></tr></thead>
     <tbody className="divide-y divide-white/10">
      {error?<tr><td colSpan={7} className="px-4 py-8 text-center text-rose-200">{error.message}</td></tr>:!methods?.length?<tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">{q?'No matching payment methods.':'No payment methods yet. Add one above.'}</td></tr>:
       methods.map(m=>{const formId='payment-'+m.id;const deleteId='delete-payment-'+m.id;return <tr key={m.id} className="align-top hover:bg-white/[0.02]">
        <td className="px-4 py-4"><form id={formId} action={updatePaymentMethod}><input type="hidden" name="code" value={m.code}/></form><div className="font-semibold text-cyan-200">{m.display_name}</div><div className="mt-1 text-xs text-slate-500">{m.code}</div></td>
        <td className="px-4 py-4"><input form={formId} name="account_name" maxLength={120} defaultValue={m.account_name??''} placeholder="Account name" className={f}/></td>
        <td className="px-4 py-4"><input form={formId} name="account_number" maxLength={60} defaultValue={m.account_number??''} placeholder="Phone / account" className={f}/></td>
        <td className="px-4 py-4"><textarea form={formId} name="instructions" rows={2} maxLength={500} defaultValue={m.instructions??''} placeholder="Instructions" className={f}/></td>
        <td className="px-4 py-4"><label className="flex items-center gap-2 whitespace-nowrap text-xs text-slate-300"><input form={formId} type="checkbox" name="is_active" value="true" defaultChecked={m.is_active} className="h-4 w-4 accent-cyan-300"/>{m.is_active?'Active':'Disabled'}</label></td>
        <td className="px-4 py-4"><button form={formId} className="rounded-lg border border-cyan-300/30 px-4 py-2.5 text-xs font-bold text-cyan-200">Save</button></td>
        <td className="px-4 py-4"><form action={deletePaymentMethod}><input type="hidden" name="code" value={m.code}/><ConfirmSubmitButton message={'Delete '+m.display_name+'? If it has existing orders, it will be disabled instead to preserve order history.'} className="rounded-lg border border-rose-400/30 px-4 py-2.5 text-xs font-bold text-rose-300">Delete</ConfirmSubmitButton></form></td>
       </tr>})
      }
     </tbody>
    </table>
   </div>
  </div>
 </div></main>;
}
