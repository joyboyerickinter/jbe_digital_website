import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {createClient as createSupabaseClient} from '@supabase/supabase-js';
import {deleteCustomer} from '@/app/admin/actions';
import ConfirmSubmitButton from '@/components/confirm-submit-button';

type Period='daily'|'monthly'|'yearly';
type Props={searchParams:Promise<{period?:string;q?:string;message?:string;error?:string}>};
type CustomerStat={userId:string;name:string;phone:string;orders:number;spent:number;lastOrder:string};

const money=(amount:number)=>new Intl.NumberFormat('en-US').format(amount)+' Ks';
const dateLabel=(date:string)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Yangon',day:'2-digit',month:'short',year:'numeric'}).format(new Date(date));
const periodTitle:Record<Period,string>={daily:'Today',monthly:'This Month',yearly:'This Year'};

function rangeFor(period:Period){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Yangon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const year=Number(parts.find(p=>p.type==='year')?.value);
 const month=Number(parts.find(p=>p.type==='month')?.value);
 const day=Number(parts.find(p=>p.type==='day')?.value);
 const utc=(y:number,m:number,d:number)=>new Date(Date.UTC(y,m-1,d,-6,-30));
 if(period==='daily')return {start:utc(year,month,day),end:utc(year,month,day+1)};
 if(period==='monthly')return {start:utc(year,month,1),end:utc(year,month+1,1)};
 return {start:utc(year,1,1),end:utc(year+1,1,1)};
}

export default async function Users({searchParams}:Props){
 const params=await searchParams;
 const period:Period=params.period==='daily'||params.period==='yearly'?params.period:'monthly';
 const query=(params.q??'').trim().toLowerCase();
 const range=rangeFor(period);
 const s=await createClient();if(!s)redirect('/account');
 const {data:{user}}=await s.auth.getUser();if(!user)redirect('/account');if(user.app_metadata?.role!=='admin')redirect('/admin');

 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const directoryReady=Boolean(serviceKey&&supabaseUrl);
 const allUsers:{id:string;email?:string;phone?:string;created_at:string;user_metadata:Record<string,unknown>;app_metadata:Record<string,unknown>}[]=[];
 if(directoryReady){
  const admin=createSupabaseClient(supabaseUrl!,serviceKey!,{auth:{autoRefreshToken:false,persistSession:false}});
  for(let page=1;page<=100;page++){
   const {data,error}=await admin.auth.admin.listUsers({page,perPage:1000});
   if(error)throw new Error('Could not load registered users: '+error.message);
   allUsers.push(...data.users);
   if(data.users.length<1000)break;
  }
 }

 const [{data:profiles,error:profilesError},{data:orders,error:ordersError}]=await Promise.all([
  s.from('profiles').select('id,full_name,phone,role,created_at').order('created_at',{ascending:false}).limit(1000),
  s.from('orders').select('user_id,customer_name,customer_phone,total_mmk,created_at').eq('status','completed').gte('created_at',range.start.toISOString()).lt('created_at',range.end.toISOString()).not('user_id','is',null).order('created_at',{ascending:false}).limit(5000)
 ]);

 const stats=new Map<string,CustomerStat>();
 for(const order of orders??[]){
  if(!order.user_id)continue;
  const existing=stats.get(order.user_id);
  if(existing){existing.orders+=1;existing.spent+=Number(order.total_mmk)||0;}
  else stats.set(order.user_id,{userId:order.user_id,name:order.customer_name||'Unnamed customer',phone:order.customer_phone||'—',orders:1,spent:Number(order.total_mmk)||0,lastOrder:order.created_at});
 }
 const profileById=new Map((profiles??[]).map(p=>[p.id,p]));
 const leaderboard=[...stats.values()].map(stat=>{
  const profile=profileById.get(stat.userId);
  return {...stat,name:profile?.full_name||stat.name,phone:profile?.phone||stat.phone};
 }).sort((a,b)=>b.orders-a.orders||b.spent-a.spent).slice(0,5);

 const users=allUsers.map(u=>{
  const profile=profileById.get(u.id);
  return {id:u.id,email:u.email||'—',name:profile?.full_name||(typeof u.user_metadata?.full_name==='string'?u.user_metadata.full_name:'')||'Unnamed customer',phone:profile?.phone||u.phone||'—',role:u.app_metadata?.role==='admin'?'admin':'customer',created_at:u.created_at,orders:stats.get(u.id)?.orders??0,spent:stats.get(u.id)?.spent??0};
 }).sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime());
 const filteredUsers=users.filter(u=>!query||[u.name,u.email,u.phone,u.id].some(v=>v.toLowerCase().includes(query)));
 const customerCount=allUsers.filter(u=>u.app_metadata?.role!=='admin').length;
 const adminCount=allUsers.length-customerCount;

 return <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-6xl">
  <Link href="/admin" className="text-sm text-cyan-200">← Dashboard</Link>
  <h1 className="mt-6 text-3xl font-black">User Management</h1>
  <p className="mt-2 text-sm text-slate-400">Registered account overview, customer purchases and top customers.</p>
  {params.error?<p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{params.error}</p>:null}
  {params.message?<p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">{params.message}</p>:null}
  {!directoryReady?<p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100">User List and account deletion need the server-only SUPABASE_SERVICE_ROLE_KEY. Add it in Vercel → Project Settings → Environment Variables (Production, Preview and Development), then redeploy. Do not use a NEXT_PUBLIC_ prefix or share this key in chat.</p>:null}

  <div className="mt-6 grid gap-3 sm:grid-cols-3">
   <div className="glass rounded-2xl border border-white/10 p-5"><p className="text-xs uppercase tracking-wider text-slate-400">Total Registered</p><p className="mt-2 text-3xl font-black text-white">{directoryReady?allUsers.length.toLocaleString('en-US'):'Setup required'}</p><p className="mt-1 text-xs text-slate-500">All registered accounts</p></div>
   <div className="glass rounded-2xl border border-white/10 p-5"><p className="text-xs uppercase tracking-wider text-slate-400">Customers</p><p className="mt-2 text-3xl font-black text-cyan-200">{directoryReady?customerCount.toLocaleString('en-US'):'—'}</p><p className="mt-1 text-xs text-slate-500">Non-admin accounts</p></div>
   <div className="glass rounded-2xl border border-white/10 p-5"><p className="text-xs uppercase tracking-wider text-slate-400">Admins</p><p className="mt-2 text-3xl font-black text-white">{directoryReady?adminCount.toLocaleString('en-US'):'—'}</p><p className="mt-1 text-xs text-slate-500">Protected admin accounts</p></div>
  </div>

  <div className="mt-7 flex flex-wrap gap-2">
   {(['daily','monthly','yearly'] as Period[]).map(p=><Link key={p} href={'/admin/users?period='+p} className={'rounded-xl border px-5 py-2.5 text-sm font-semibold transition '+(period===p?'border-cyan-300 bg-cyan-300 text-slate-950':'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-300/40')}>{p==='daily'?'Daily':p==='monthly'?'Monthly':'Yearly'}</Link>)}
  </div>

  <section className="glass mt-6 overflow-hidden rounded-2xl">
   <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5"><div><h2 className="text-xl font-bold">Top 5 Customers</h2><p className="mt-1 text-xs text-slate-400">{periodTitle[period]} · Ranked by completed order count</p></div><span className="rounded-full border border-cyan-300/20 px-3 py-1 text-xs text-cyan-200">{leaderboard.length} ranked</span></div>
   <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
    <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-4">Rank</th><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Phone</th><th className="px-5 py-4 text-right">Orders</th><th className="px-5 py-4 text-right">Total Purchased</th></tr></thead>
    <tbody className="divide-y divide-white/10">
     {ordersError?<tr><td colSpan={5} className="px-5 py-8 text-center text-rose-200">{ordersError.message}</td></tr>:!leaderboard.length?<tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">No completed orders found for {periodTitle[period].toLowerCase()}.</td></tr>:leaderboard.map((c,i)=><tr key={c.userId} className="hover:bg-white/[0.03]"><td className="px-5 py-4"><span className={'inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-black '+(i===0?'bg-amber-300 text-slate-950':'bg-white/10 text-slate-200')}>#{i+1}</span></td><td className="px-5 py-4 font-semibold text-white">{c.name}</td><td className="px-5 py-4 text-slate-400">{c.phone}</td><td className="px-5 py-4 text-right tabular-nums">{c.orders}</td><td className="px-5 py-4 text-right font-bold tabular-nums text-cyan-200">{money(c.spent)}</td></tr>)}
    </tbody>
   </table></div>
  </section>

  <section className="mt-9">
   <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">User List</h2><p className="mt-1 text-xs text-slate-400">Showing {directoryReady?filteredUsers.length.toLocaleString('en-US'):'—'} of {directoryReady?allUsers.length.toLocaleString('en-US'):'—'} registered accounts. Delete is available for customer accounts without deleting their order history.</p></div><span className="rounded-full border border-cyan-300/20 px-3 py-1 text-xs text-cyan-200">{directoryReady?allUsers.length:'—'} users total</span></div>
   <form action="/admin/users" method="get" className="mb-4 flex flex-wrap gap-2"><input type="hidden" name="period" value={period}/><input name="q" defaultValue={params.q??''} placeholder="Search name, email, phone or user ID" className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none focus:border-cyan-300"/><button className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950">Search</button>{query?<Link href={'/admin/users?period='+period} className="rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300">Clear</Link>:null}</form>
   <div className="glass overflow-hidden rounded-2xl"><div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm">
    <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-4">User</th><th className="px-5 py-4">Email</th><th className="px-5 py-4">Phone</th><th className="px-5 py-4">Role</th><th className="px-5 py-4">Joined</th><th className="px-5 py-4 text-right">Orders</th><th className="px-5 py-4 text-right">Purchased</th><th className="px-5 py-4 text-right">Action</th></tr></thead>
    <tbody className="divide-y divide-white/10">
     {!directoryReady?<tr><td colSpan={8} className="px-5 py-8 text-center text-amber-100">Add SUPABASE_SERVICE_ROLE_KEY in Vercel to load and manage Auth accounts.</td></tr>:profilesError?<tr><td colSpan={8} className="px-5 py-8 text-center text-rose-200">{profilesError.message}</td></tr>:!filteredUsers.length?<tr><td colSpan={8} className="px-5 py-8 text-center text-slate-400">No matching users found.</td></tr>:filteredUsers.map(c=><tr key={c.id} className="hover:bg-white/[0.03]"><td className="px-5 py-4"><div className="font-semibold">{c.name}</div><div className="mt-1 break-all text-[11px] text-slate-600">{c.id}</div></td><td className="px-5 py-4 text-slate-300">{c.email}</td><td className="px-5 py-4 text-slate-400">{c.phone}</td><td className="px-5 py-4"><span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">{c.role}</span></td><td className="px-5 py-4 text-slate-400">{c.created_at?dateLabel(c.created_at):'—'}</td><td className="px-5 py-4 text-right tabular-nums">{c.orders}</td><td className="px-5 py-4 text-right font-semibold tabular-nums text-cyan-200">{money(c.spent)}</td><td className="px-5 py-4 text-right">{c.role==='admin'?<span className="text-xs text-slate-500">Protected</span>:<form action={deleteCustomer}><input type="hidden" name="user_id" value={c.id}/><ConfirmSubmitButton message={'Permanently delete '+c.email+'? Their account will be removed. Existing order records will be preserved but unlinked from this account.'} className="rounded-lg border border-rose-400/30 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-400/10">Delete</ConfirmSubmitButton></form>}</td></tr>)}
    </tbody>
   </table></div></div>
  </section>
 </div></main>;
}
