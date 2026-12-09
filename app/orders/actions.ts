'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function submitOrderPayment(formData:FormData){
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account?message=Please%20sign%20in%20before%20submitting%20payment');
 const orderId=String(formData.get('order_id')??'');
 const method=String(formData.get('payment_method')??'');
 const reference=String(formData.get('payment_reference')??'').trim();
 const file=formData.get('payment_proof');
 if(!/^[0-9a-f-]{36}$/i.test(orderId))redirect('/account/orders?error=Invalid%20order');
 if(!['kpay','aya_pay'].includes(method))redirect('/orders/'+orderId+'?error=Choose%20a%20valid%20payment%20method');
 if(reference.length<3||reference.length>100)redirect('/orders/'+orderId+'?error=Enter%20a%20valid%20transaction%20reference');
 if(!(file instanceof File)||file.size===0)redirect('/orders/'+orderId+'?error=Please%20upload%20your%20payment%20screenshot');
 const {data:order}=await supabase.from('orders').select('id,status').eq('id',orderId).eq('user_id',user.id).maybeSingle();
 if(!order||order.status!=='pending_payment')redirect('/orders/'+orderId+'?error=This%20order%20is%20not%20waiting%20for%20payment');
 const {data:paymentMethod}=await supabase.from('payment_methods').select('code').eq('code',method).eq('is_active',true).maybeSingle();
 if(!paymentMethod)redirect('/orders/'+orderId+'?error=This%20payment%20method%20is%20not%20available');
 const allowed:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 const ext=allowed[file.type];
 if(!ext)redirect('/orders/'+orderId+'?error=Use%20JPG,%20PNG%20or%20WebP%20screenshots%20only');
 if(file.size>5*1024*1024)redirect('/orders/'+orderId+'?error=Screenshot%20must%20be%205%20MB%20or%20less');
 const path='orders/'+orderId+'/'+crypto.randomUUID()+'.'+ext;
 const {error:uploadError}=await supabase.storage.from('payment-proofs').upload(path,file,{contentType:file.type,upsert:false});
 if(uploadError)redirect('/orders/'+orderId+'?error='+encodeURIComponent(uploadError.message));
 const {error}=await supabase.rpc('submit_order_payment',{
  p_order_id:orderId,p_payment_method:method,p_payment_reference:reference,p_proof_path:path,
 });
 if(error){
  await supabase.storage.from('payment-proofs').remove([path]);
  redirect('/orders/'+orderId+'?error='+encodeURIComponent(error.message));
 }
 revalidatePath('/orders/'+orderId);
 revalidatePath('/account/orders');
 revalidatePath('/admin');
 redirect('/orders/'+orderId+'?message=Payment%20submitted%20for%20review');
}
