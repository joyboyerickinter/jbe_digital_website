'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

async function adminClient(){
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')redirect('/admin?error=Admin%20access%20is%20required');
 return supabase;
}

export async function createVariant(formData:FormData){
 const supabase=await adminClient();
 const productId=String(formData.get('product_id')??'');
 const name=String(formData.get('name')??'').trim();
 const description=String(formData.get('description')??'').trim();
 const price=Number(formData.get('price_mmk'));
 if(!productId||name.length<2||name.length>120||!Number.isSafeInteger(price)||price<0||price>2000000000)redirect('/admin?error=Enter%20a%20valid%20package%20and%20price');
 const {error}=await supabase.from('product_variants').insert({product_id:productId,name,description:description||null,price_mmk:price});
 if(error)redirect('/admin?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/products/[slug]','page');redirect('/admin?message=Package%20created');
}

export async function setVariantActive(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('variant_id')??'');
 const active=String(formData.get('active')??'')==='true';
 if(!id)redirect('/admin?error=Invalid%20package');
 const {error}=await supabase.from('product_variants').update({is_active:active,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/products/[slug]','page');redirect('/admin?message=Package%20updated');
}

export async function updateOrderStatus(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('order_id')??'');
 const status=String(formData.get('status')??'');
 const allowed=['pending_payment','payment_review','processing','completed','rejected','cancelled'];
 if(!id||!allowed.includes(status))redirect('/admin?error=Invalid%20order%20status');
 const {error}=await supabase.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/account/orders');revalidatePath('/orders/[id]','page');redirect('/admin?message=Order%20status%20updated');
}
