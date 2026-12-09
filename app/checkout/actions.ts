'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function placeOrder(formData:FormData){
 const supabase=await createClient();
 if(!supabase) redirect('/account?error=Authentication%20is%20not%20configured');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect('/account?message=Please%20sign%20in%20before%20checkout');

 const customerName=String(formData.get('customer_name')??'').trim();
 const customerPhone=String(formData.get('customer_phone')??'').trim();
 const customerEmail=String(formData.get('customer_email')??'').trim();
 const customerNote=String(formData.get('customer_note')??'').trim();
 const paymentMethod=String(formData.get('payment_method')??'');
 if(!['kpay','aya_pay'].includes(paymentMethod)) redirect('/checkout?error=Please%20choose%20a%20payment%20method');
 const {data:activeMethod}=await supabase.from('payment_methods').select('code').eq('code',paymentMethod).eq('is_active',true).maybeSingle();
 if(!activeMethod) redirect('/checkout?error=That%20payment%20method%20is%20not%20available');
 let items:unknown;
 try{items=JSON.parse(String(formData.get('items')??''));}catch{redirect('/cart?error=Your%20cart%20could%20not%20be%20read');}
 if(!Array.isArray(items)||items.length<1||items.length>20) redirect('/cart?error=Your%20cart%20is%20empty%20or%20invalid');
 const cleanItems=items.map((item:any)=>({variant_id:String(item.variant_id??item.id??''),quantity:Number(item.quantity)}));
 if(cleanItems.some(item=>!item.variant_id||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)) redirect('/cart?error=Your%20cart%20contains%20an%20invalid%20package');

 const {data,error}=await supabase.rpc('create_customer_order',{
  p_customer_name:customerName,
  p_customer_phone:customerPhone,
  p_customer_email:customerEmail||null,
  p_customer_note:customerNote||null,
  p_items:cleanItems,
 });
 if(error) redirect('/checkout?error='+encodeURIComponent(error.message));
 const orderId=String(data);
 redirect('/orders/'+encodeURIComponent(orderId)+'?new=1&method='+encodeURIComponent(paymentMethod));
}
