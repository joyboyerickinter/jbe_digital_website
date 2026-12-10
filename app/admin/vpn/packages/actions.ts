'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

async function adminClient(){
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')redirect('/admin');
 return supabase;
}
function refresh(){revalidatePath('/admin');revalidatePath('/admin/vpn/packages');revalidatePath('/buy-vpn');}

export async function saveVpnPackage(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('id')??'').trim();
 const name=String(formData.get('name')??'').trim();
 const code=String(formData.get('code')??'').trim().toLowerCase();
 const unlimited=String(formData.get('is_unlimited')??'')==='true';
 const gb=unlimited?null:Number(formData.get('data_limit_gb'));
 const days=Number(formData.get('duration_days'));
 const price=Number(formData.get('price_mmk'));
 const sort=Number(formData.get('sort_order')??0);
 if(name.length<2||name.length>100||!/^[a-z0-9_]{2,40}$/.test(code)||(!unlimited&&(typeof gb!=='number'||!Number.isSafeInteger(gb)||gb<1||gb>100000))||!Number.isSafeInteger(days)||days<1||days>3650||!Number.isSafeInteger(price)||price<0||price>2000000000||!Number.isSafeInteger(sort)) redirect('/admin/vpn/packages?error=Please%20enter%20valid%20package%20details');
 const values={name,code,is_unlimited:unlimited,data_limit_gb:gb,duration_days:days,price_mmk:price,sort_order:sort,updated_at:new Date().toISOString()};
 const result=id?await supabase.from('vpn_packages').update(values).eq('id',id):await supabase.from('vpn_packages').insert(values);
 if(result.error)redirect('/admin/vpn/packages?error='+encodeURIComponent(result.error.message));
 refresh();redirect('/admin/vpn/packages?message=VPN%20package%20saved');
}
export async function setVpnPackageActive(formData:FormData){
 const supabase=await adminClient();const id=String(formData.get('id')??'');const active=String(formData.get('active')??'')==='true';
 if(!id)redirect('/admin/vpn/packages?error=Invalid%20package');
 const {error}=await supabase.from('vpn_packages').update({is_active:active,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin/vpn/packages?error='+encodeURIComponent(error.message));
 refresh();redirect('/admin/vpn/packages?message=Package%20visibility%20updated');
}
export async function deleteVpnPackage(formData:FormData){
 const supabase=await adminClient();const id=String(formData.get('id')??'');
 if(!id)redirect('/admin/vpn/packages?error=Invalid%20package');
 const {data:used,error:lookupError}=await supabase.from('vpn_keys').select('id').eq('package_id',id).limit(1).maybeSingle();
 if(lookupError)redirect('/admin/vpn/packages?error='+encodeURIComponent(lookupError.message));
 if(used){const {error}=await supabase.from('vpn_packages').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',id);if(error)redirect('/admin/vpn/packages?error='+encodeURIComponent(error.message));refresh();redirect('/admin/vpn/packages?message=Package%20has%20VPN%20history%20and%20was%20disabled%20instead%20of%20deleted');}
 const {error}=await supabase.from('vpn_packages').delete().eq('id',id);
 if(error)redirect('/admin/vpn/packages?error='+encodeURIComponent(error.message));
 refresh();redirect('/admin/vpn/packages?message=Package%20deleted');
}
