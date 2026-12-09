import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import VariantPicker from '@/components/variant-picker';
import { ArrowLeft, Gamepad2, ShoppingBag, ShieldCheck } from 'lucide-react';

type Product = { id:string; name:string; slug:string; description:string|null; category:string; price_mmk:number; badge:string|null; image_url:string|null };
type Variant = { id:string; name:string; description:string|null; price_mmk:number };

const fallback: Product[] = [
  {id:'mlbb',name:'Mobile Legends',slug:'mobile-legends',description:'Diamonds, Weekly Pass and event packages',category:'Game Top-up',price_mmk:5100,badge:'Popular',image_url:null},
  {id:'pubg',name:'PUBG Mobile',slug:'pubg-mobile',description:'UC packages for your next drop',category:'Game Top-up',price_mmk:4500,badge:'Popular',image_url:null},
  {id:'eshop',name:'Nintendo eShop',slug:'nintendo-eshop',description:'Digital gift cards and eShop codes',category:'Game Top-up',price_mmk:20000,badge:'Digital code',image_url:null},
  {id:'chatgpt',name:'ChatGPT',slug:'chatgpt',description:'AI plans for work, study and creativity',category:'Digital Products',price_mmk:25000,badge:'AI tools',image_url:null},
  {id:'outline',name:'Outline VPN',slug:'outline-vpn',description:'Private and reliable VPN access',category:'Digital Products',price_mmk:0,badge:'Privacy',image_url:null},
  {id:'engnovate',name:'Engnovate',slug:'engnovate',description:'English learning and IELTS preparation',category:'Digital Products',price_mmk:64000,badge:'Learning',image_url:null},
];

export default async function ProductPage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const supabase=await createClient();
  let product:Product|undefined;
  if(supabase){
    const {data}=await supabase.from('products').select('id,name,slug,description,category,price_mmk,badge,image_url').eq('slug',slug).eq('is_active',true).maybeSingle();
    if(data)product=data as Product;
  }
  product ??= fallback.find((p)=>p.slug===slug);
  if(!product) notFound();
  const {data:variants}=supabase
    ? await supabase.from('product_variants').select('id,name,description,price_mmk').eq('product_id',product.id).eq('is_active',true).order('sort_order',{ascending:true})
    : {data:[] as Variant[]};
  return <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-5xl">
    <Link href="/" className="inline-flex items-center gap-2 text-sm text-cyan-200"><ArrowLeft size={16}/> Back to store</Link>
    <div className="glass mt-8 grid gap-8 rounded-3xl p-7 md:grid-cols-[1fr_1fr] md:p-10">
      <div className="grid min-h-72 overflow-hidden place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-cyan-300/10 via-slate-950 to-violet-400/10">{product.image_url?<img src={product.image_url} alt={product.name} className="h-full min-h-72 w-full object-contain p-3"/>:product.category==='Game Top-up'?<Gamepad2 size={84} className="text-cyan-200"/>:<ShoppingBag size={84} className="text-violet-200"/>}</div>
      <div className="flex flex-col justify-center">
        <span className="text-xs font-bold tracking-[0.2em] text-cyan-300">{product.category.toUpperCase()}</span>
        <h1 className="mt-3 text-4xl font-black">{product.name}</h1>
        {product.badge&&<span className="mt-4 w-fit rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1 text-xs text-cyan-200">{product.badge}</span>}
        <p className="mt-5 leading-7 text-slate-400">{product.description}</p>
        <VariantPicker product={{id:product.id,name:product.name,slug:product.slug}} variants={variants??[]}/>
        <div className="mt-8 flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={16} className="text-cyan-300"/> Manual payment verification before order processing</div>
      </div>
    </div>
  </div></main>;
}
