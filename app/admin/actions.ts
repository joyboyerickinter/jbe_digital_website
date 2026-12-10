'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

async function adminClient(){
 const supabase=await createClient();
 if(!supabase)redirect('/account');
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/account');
 if(user.app_metadata?.role!=='admin')redirect('/admin/products?error=Admin%20access%20is%20required');
 return supabase;
}

function slugify(value:string){
 return value.toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90);
}

async function uploadProductImage(supabase:Awaited<ReturnType<typeof adminClient>>, file:FormDataEntryValue|null){
 if(!(file instanceof File)||file.size===0)return null;
 const allowed:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 const ext=allowed[file.type];
 if(!ext)throw new Error('Use JPG, PNG or WebP image files only.');
 if(file.size>5*1024*1024)throw new Error('Image size must be 5 MB or less.');
 const path=`products/${crypto.randomUUID()}.${ext}`;
 const {error}=await supabase.storage.from('product-images').upload(path,await file.arrayBuffer(),{contentType:file.type,upsert:false});
 if(error)throw new Error(error.message);
 return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

function refreshStore(slug?:string){
 revalidatePath('/');
 revalidatePath('/admin');
 revalidatePath('/admin/products');
 if(slug)revalidatePath('/products/'+slug);
 revalidatePath('/products/[slug]','page');
}

export async function createProduct(formData:FormData){
 const supabase=await adminClient();
 const name=String(formData.get('name')??'').trim();
 const slug=slugify(String(formData.get('slug')??'').trim()||name);
 const category=String(formData.get('category')??'');
 const description=String(formData.get('description')??'').trim();
 const badge=String(formData.get('badge')??'').trim();
 const price=Number(formData.get('price_mmk')??0);
 if(name.length<2||name.length>120||!slug||!['Game Top-up','Digital Products'].includes(category)||!Number.isSafeInteger(price)||price<0||price>2000000000)redirect('/admin/products?error=Please%20enter%20valid%20product%20details');
 try{
  const image_url=await uploadProductImage(supabase,formData.get('image'));
  const {error}=await supabase.from('products').insert({name,slug,category,description:description||null,badge:badge||null,price_mmk:price,image_url,is_active:true});
  if(error)throw new Error(error.message);
 }catch(error){redirect('/admin/products?error='+encodeURIComponent(error instanceof Error?error.message:'Could not create product'));}
 refreshStore(slug);
 redirect('/admin/products?message=Product%20created%20successfully');
}

export async function updateProduct(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('product_id')??'');
 const name=String(formData.get('name')??'').trim();
 const slug=slugify(String(formData.get('slug')??'').trim()||name);
 const category=String(formData.get('category')??'');
 const description=String(formData.get('description')??'').trim();
 const badge=String(formData.get('badge')??'').trim();
 const price=Number(formData.get('price_mmk')??0);
 if(!id||name.length<2||name.length>120||!slug||!['Game Top-up','Digital Products'].includes(category)||!Number.isSafeInteger(price)||price<0||price>2000000000)redirect('/admin/products?error=Please%20enter%20valid%20product%20details');
 try{
  const image_url=await uploadProductImage(supabase,formData.get('image'));
  const changes:{name:string;slug:string;category:string;description:string|null;badge:string|null;price_mmk:number;image_url?:string}={name,slug,category,description:description||null,badge:badge||null,price_mmk:price};
  if(image_url)changes.image_url=image_url;
  const {error}=await supabase.from('products').update(changes).eq('id',id);
  if(error)throw new Error(error.message);
 }catch(error){redirect('/admin/products?error='+encodeURIComponent(error instanceof Error?error.message:'Could not update product'));}
 refreshStore(slug);
 redirect('/admin/products?message=Product%20updated%20successfully');
}

export async function setProductActive(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('product_id')??'');
 const active=String(formData.get('active')??'')==='true';
 if(!id)redirect('/admin/products?error=Invalid%20product');
 const {error}=await supabase.from('products').update({is_active:active,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin/products?error='+encodeURIComponent(error.message));
 refreshStore();
 redirect('/admin/products?message=Product%20visibility%20updated');
}

export async function createVariant(formData:FormData){
 const supabase=await adminClient();
 const productId=String(formData.get('product_id')??'');
 const name=String(formData.get('name')??'').trim();
 const description=String(formData.get('description')??'').trim();
 const price=Number(formData.get('price_mmk'));
 if(!productId||name.length<2||name.length>120||!Number.isSafeInteger(price)||price<0||price>2000000000)redirect('/admin/products?error=Enter%20a%20valid%20package%20and%20price');
 const {error}=await supabase.from('product_variants').insert({product_id:productId,name,description:description||null,price_mmk:price});
 if(error)redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/products');revalidatePath('/admin/products/'+productId+'/packages');revalidatePath('/products/[slug]','page');redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?message=Package%20created');
}

export async function setVariantActive(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('variant_id')??'');
 const active=String(formData.get('active')??'')==='true';
 const productId=String(formData.get('product_id')??'');
 if(!id||!productId)redirect('/admin/products?error=Invalid%20package');
 const {error}=await supabase.from('product_variants').update({is_active:active,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/products');revalidatePath('/admin/products/'+productId+'/packages');revalidatePath('/products/[slug]','page');redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?message=Package%20visibility%20updated');
}



export async function addPaymentMethod(formData:FormData){
 const supabase=await adminClient();
 const displayName=String(formData.get('display_name')??'').trim();
 const accountName=String(formData.get('account_name')??'').trim();
 const accountNumber=String(formData.get('account_number')??'').trim();
 const instructions=String(formData.get('instructions')??'').trim();
 const code=slugify(displayName).replace(/-/g,'_').slice(0,80);
 if(displayName.length<2||displayName.length>80||!code||accountName.length>120||accountNumber.length>60||instructions.length>500)redirect('/admin/payments?error=Please%20enter%20valid%20payment%20method%20details');
 const {data:existing,error:lookupError}=await supabase.from('payment_methods').select('id').eq('code',code).maybeSingle();
 if(lookupError)redirect('/admin/payments?error='+encodeURIComponent(lookupError.message));
 if(existing)redirect('/admin/payments?error=That%20payment%20method%20already%20exists');
 const {error}=await supabase.from('payment_methods').insert({code,display_name:displayName,account_name:accountName||null,account_number:accountNumber||null,instructions:instructions||null,is_active:false,sort_order:999});
 if(error)redirect('/admin/payments?error='+encodeURIComponent(error.message));
 revalidatePath('/admin/payments');revalidatePath('/checkout');revalidatePath('/orders/[id]','page');
 redirect('/admin/payments?message=Payment%20method%20added%20successfully');
}

export async function deletePaymentMethod(formData:FormData){
 const supabase=await adminClient();
 const code=String(formData.get('code')??'');
 if(!/^[a-z0-9_]{2,80}$/.test(code))redirect('/admin/payments?error=Invalid%20payment%20method');

 const {data:used,error:usageError}=await supabase.from('orders').select('id').eq('payment_method',code).limit(1).maybeSingle();
 if(usageError)redirect('/admin/payments?error='+encodeURIComponent(usageError.message));
 if(used){
  const {error}=await supabase.from('payment_methods').update({is_active:false,updated_at:new Date().toISOString()}).eq('code',code);
  if(error)redirect('/admin/payments?error='+encodeURIComponent(error.message));
  revalidatePath('/admin');revalidatePath('/admin/payments');revalidatePath('/checkout');revalidatePath('/orders/[id]','page');
  redirect('/admin/payments?message=This%20method%20has%20order%20history%2C%20so%20it%20was%20disabled%20instead%20of%20deleted');
 }
 const {error}=await supabase.from('payment_methods').delete().eq('code',code);
 if(error)redirect('/admin/payments?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/payments');revalidatePath('/checkout');revalidatePath('/orders/[id]','page');
 redirect('/admin/payments?message=Payment%20method%20deleted%20successfully');
}

export async function updatePaymentMethod(formData:FormData){
 const supabase=await adminClient();
 const code=String(formData.get('code')??'');
 const accountName=String(formData.get('account_name')??'').trim();
 const accountNumber=String(formData.get('account_number')??'').trim();
 const instructions=String(formData.get('instructions')??'').trim();
 const active=String(formData.get('is_active')??'')==='true';
 if(!/^[a-z0-9_-]{2,80}$/.test(code)||accountName.length>120||accountNumber.length>60||instructions.length>500)redirect('/admin/payments?error=Please%20enter%20valid%20payment%20details');
 if(active&&(!accountName||!accountNumber))redirect('/admin/payments?error=Account%20name%20and%20number%20are%20required%20before%20activating%20a%20payment%20method');
 const {error}=await supabase.from('payment_methods').update({
  account_name:accountName,account_number:accountNumber,instructions:instructions||null,
  is_active:active,updated_at:new Date().toISOString()
 }).eq('code',code);
 if(error)redirect('/admin/payments?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/payments');revalidatePath('/checkout');revalidatePath('/orders/[id]','page');
 redirect('/admin/payments?message=Payment%20method%20settings%20saved');
}

export async function updateOrderStatus(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('order_id')??'');
 const status=String(formData.get('status')??'');
 const allowed=['pending_payment','payment_review','processing','completed','rejected','cancelled'];
 if(!id||!allowed.includes(status))redirect('/admin/orders?error=Invalid%20order%20status');
 const {error}=await supabase.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',id);
 if(error)redirect('/admin/orders?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/orders');revalidatePath('/account/orders');revalidatePath('/orders/[id]','page');redirect('/admin/orders?message=Order%20status%20updated');
}


export async function updateVariant(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('variant_id')??'');
 const productId=String(formData.get('product_id')??'');
 const name=String(formData.get('name')??'').trim();
 const description=String(formData.get('description')??'').trim();
 const price=Number(formData.get('price_mmk'));
 if(!id||!productId||name.length<2||name.length>120||!Number.isSafeInteger(price)||price<0||price>2000000000)redirect('/admin/products?error=Enter%20valid%20package%20details');
 const {error}=await supabase.from('product_variants').update({name,description:description||null,price_mmk:price,updated_at:new Date().toISOString()}).eq('id',id).eq('product_id',productId);
 if(error)redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/products');revalidatePath('/admin/products/'+productId+'/packages');revalidatePath('/products/[slug]','page');
 redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?message=Package%20updated');
}

export async function deleteVariant(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('variant_id')??'');
 const productId=String(formData.get('product_id')??'');
 if(!id||!productId)redirect('/admin/products?error=Invalid%20package');
 const {error}=await supabase.from('product_variants').delete().eq('id',id).eq('product_id',productId);
 if(error)redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?error='+encodeURIComponent(error.message));
 revalidatePath('/admin');revalidatePath('/admin/products');revalidatePath('/admin/products/'+productId+'/packages');revalidatePath('/products/[slug]','page');
 redirect('/admin/products/'+encodeURIComponent(productId)+'/packages?message=Package%20deleted');
}

export async function deleteProduct(formData:FormData){
 const supabase=await adminClient();
 const id=String(formData.get('product_id')??'');
 if(!id)redirect('/admin/products?error=Invalid%20product');

 // Keep historical order records intact. Products already used in an order are archived instead of hard-deleted.
 const {data:history,error:historyError}=await supabase.from('order_items').select('id').eq('product_id',id).limit(1).maybeSingle();
 if(historyError)redirect('/admin/products?error='+encodeURIComponent(historyError.message));
 if(history){
  const {error:variantError}=await supabase.from('product_variants').update({is_active:false,updated_at:new Date().toISOString()}).eq('product_id',id);
  if(variantError)redirect('/admin/products?error='+encodeURIComponent(variantError.message));
  const {error}=await supabase.from('products').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',id);
  if(error)redirect('/admin/products?error='+encodeURIComponent(error.message));
  refreshStore();
  redirect('/admin/products?message=Product%20was%20archived%20because%20it%20has%20order%20history');
 }

 const {error:variantError}=await supabase.from('product_variants').delete().eq('product_id',id);
 if(variantError)redirect('/admin/products?error='+encodeURIComponent(variantError.message));
 const {error}=await supabase.from('products').delete().eq('id',id);
 if(error)redirect('/admin/products?error='+encodeURIComponent(error.message));
 refreshStore();
 redirect('/admin/products?message=Product%20deleted%20successfully');
}


export async function deleteCustomer(formData:FormData){
 const supabase=await adminClient();
 const userId=String(formData.get('user_id')??'');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId))redirect('/admin/users?error=Invalid%20user');
 const {data:{user:currentUser}}=await supabase.auth.getUser();
 if(currentUser?.id===userId)redirect('/admin/users?error=You%20cannot%20delete%20your%20own%20admin%20account');
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!serviceKey||!supabaseUrl)redirect('/admin/users?error=Configure%20SUPABASE_SERVICE_ROLE_KEY%20in%20Vercel%20Environment%20Variables%20to%20manage%20user%20accounts');
 const admin=createSupabaseClient(supabaseUrl,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:target,error:targetError}=await admin.auth.admin.getUserById(userId);
 if(targetError||!target.user)redirect('/admin/users?error=User%20account%20not%20found');
 if(target.user.app_metadata?.role==='admin')redirect('/admin/users?error=Admin%20accounts%20cannot%20be%20deleted%20from%20this%20page');
 // Preserve financial/order history while removing the account's personal linkage.
 const {error:unlinkError}=await supabase.from('orders').update({user_id:null}).eq('user_id',userId);
 if(unlinkError)redirect('/admin/users?error='+encodeURIComponent('Could not preserve order history: '+unlinkError.message));
 const {error:deleteError}=await admin.auth.admin.deleteUser(userId);
 if(deleteError)redirect('/admin/users?error='+encodeURIComponent(deleteError.message));
 revalidatePath('/admin/users');revalidatePath('/admin/orders');revalidatePath('/admin');
 redirect('/admin/users?message=Customer%20account%20deleted%3B%20order%20history%20preserved');
}


export async function clearOrders(formData:FormData){
 const supabase=await adminClient();
 const startDate=String(formData.get('start_date')??'');
 const endDate=String(formData.get('end_date')??'');
 const statuses=formData.getAll('statuses').map(v=>String(v));
 const confirmation=String(formData.get('confirmation')??'');
 const allowed=['pending_payment','payment_review','processing','completed','rejected','cancelled'];
 if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(startDate)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(endDate)||startDate>endDate||!statuses.length||statuses.some(st=>!allowed.includes(st))){
  redirect('/admin/orders/clear?error=Please%20select%20a%20valid%20date%20range%20and%20order%20status');
 }
 if(confirmation!=='DELETE')redirect('/admin/orders/clear?error=Type%20DELETE%20to%20confirm%20permanent%20removal');
 const from=new Date(startDate+'T00:00:00+06:30');
 const to=new Date(endDate+'T00:00:00+06:30');
 to.setUTCDate(to.getUTCDate()+1);
 if(!Number.isFinite(from.getTime())||!Number.isFinite(to.getTime()))redirect('/admin/orders/clear?error=Invalid%20date%20range');
 const fromIso=from.toISOString();
 const toIso=to.toISOString();
 const maxPerRun=500;
 let deleted=0;
 let deletedProofs=0;
 while(deleted<maxPerRun){
  const take=Math.min(100,maxPerRun-deleted);
  const {data:batch,error:readError}=await supabase.from('orders').select('id,payment_proof_path').gte('created_at',fromIso).lt('created_at',toIso).in('status',statuses).order('created_at',{ascending:true}).limit(take);
  if(readError)redirect('/admin/orders/clear?error='+encodeURIComponent('Could not load matching orders: '+readError.message));
  if(!batch?.length)break;
  const proofPaths=batch.map(o=>o.payment_proof_path).filter((p):p is string=>Boolean(p));
  if(proofPaths.length){
   const {error:storageError}=await supabase.storage.from('payment-proofs').remove(proofPaths);
   if(storageError)redirect('/admin/orders/clear?error='+encodeURIComponent('Payment screenshot deletion failed; this batch of orders was not deleted: '+storageError.message));
  }
  const ids=batch.map(o=>o.id);
  const {data:removed,error:deleteError}=await supabase.from('orders').delete().in('id',ids).select('id');
  if(deleteError)redirect('/admin/orders/clear?error='+encodeURIComponent('Order deletion failed after screenshot cleanup: '+deleteError.message));
  if((removed??[]).length!==ids.length)redirect('/admin/orders/clear?error=Some%20orders%20were%20not%20deleted.%20Please%20refresh%20and%20review%20the%20remaining%20orders');
  deleted+=(removed??[]).length;
  deletedProofs+=proofPaths.length;
 }
 const {count:remaining,error:countError}=await supabase.from('orders').select('id',{count:'exact',head:true}).gte('created_at',fromIso).lt('created_at',toIso).in('status',statuses);
 if(countError)redirect('/admin/orders/clear?error='+encodeURIComponent('Orders were deleted but the remaining count could not be checked: '+countError.message));
 revalidatePath('/admin/orders');revalidatePath('/admin/orders/clear');revalidatePath('/admin');revalidatePath('/admin/users');revalidatePath('/account/orders');
 const params=new URLSearchParams({start_date:startDate,end_date:endDate,message:deleted+' orders and '+deletedProofs+' payment screenshots deleted'+((remaining??0)>0?'. '+remaining+' matching orders remain; confirm again to continue.':' successfully.')});
 statuses.forEach(st=>params.append('statuses',st));
 redirect('/admin/orders/clear?'+params.toString());
}
