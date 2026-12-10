'use server';

import https from 'node:https';
import tls from 'node:tls';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

type ServerRow={id:string;server_code:string;display_name:string;region:string;is_active:boolean};
type RemoteKey={id:string;name?:string;accessUrl?:string;dataLimit?:{bytes:number}};
function normalizeFingerprint(value:string){return value.replace(/^sha256\\s*fingerprint\\s*=\\s*/i,'').replace(/[^a-f0-9]/gi,'').toUpperCase();}
function envFor(code:string){
 const suffix=code.replace(/[^A-Za-z0-9]/g,'_');
 const base=process.env[`OUTLINE_${suffix}_API_URL`];
 const fingerprint=process.env[`OUTLINE_${suffix}_CERT_SHA256`];
 if(!base)throw new Error(`Missing OUTLINE_${suffix}_API_URL`);
 if(!fingerprint)throw new Error(`Missing OUTLINE_${suffix}_CERT_SHA256`);
 const normalized=normalizeFingerprint(fingerprint);
 if(!/^[A-F0-9]{64}$/.test(normalized))throw new Error(`Invalid SHA256 fingerprint in OUTLINE_${suffix}_CERT_SHA256`);
 return {base:base.replace(/\\/$/,''),fingerprint:normalized};
}
class PinnedCertificateAgent extends https.Agent {
 private readonly expectedFingerprint:string;
 constructor(expectedFingerprint:string){super({keepAlive:false});this.expectedFingerprint=expectedFingerprint;}
 createConnection(options:Parameters<https.Agent['createConnection']>[0],callback?:Parameters<https.Agent['createConnection']>[1]):ReturnType<https.Agent['createConnection']> {
  const socket=tls.connect({...options as tls.ConnectionOptions,rejectUnauthorized:false});
  let settled=false;
  const fail=(error:Error)=>{if(settled)return;settled=true;socket.destroy(error);callback?.(error);};
  socket.once('secureConnect',()=>{
   const actual=socket.getPeerCertificate()?.fingerprint256;
   if(!actual||normalizeFingerprint(actual)!==this.expectedFingerprint){fail(new Error('Outline TLS certificate SHA256 fingerprint mismatch'));return;}
   if(settled)return;settled=true;callback?.(null,socket);
  });
  socket.once('error',error=>{if(!settled){settled=true;callback?.(error);}});
  return null;
 }
}
function requestJson<T>(url:string,fingerprint:string,method='GET'):Promise<T>{
 return new Promise((resolve,reject)=>{
  const agent=new PinnedCertificateAgent(fingerprint);
  const req=https.request(new URL(url),{method,agent,timeout:12000,headers:{accept:'application/json'}},res=>{
   let body='';res.setEncoding('utf8');res.on('data',c=>body+=c);
   res.on('end',()=>{agent.destroy();if((res.statusCode??500)<200||(res.statusCode??500)>=300){reject(new Error(`Outline API returned HTTP ${res.statusCode}`));return;}try{resolve((body?JSON.parse(body):{}) as T);}catch{reject(new Error('Invalid response from Outline API'));}});
  });
  req.on('timeout',()=>req.destroy(new Error('Outline API request timed out')));
  req.on('error',error=>{agent.destroy();reject(error);});
  req.end();
 });
}
async function admin(){const s=await createClient();if(!s)redirect('/account');const {data:{user}}=await s.auth.getUser();if(!user)redirect('/account');if(user.app_metadata?.role!=='admin')redirect('/admin');return s;}
export async function getOutlineInventory(){
 const s=await admin();
 const {data:servers,error}=await s.from('vpn_servers').select('id,server_code,display_name,region,is_active').order('priority');
 if(error)throw new Error(error.message);
 const {data:tracked}=await s.from('vpn_keys').select('id,server_id,outline_key_id,user_id,package_id,status,expires_at');
 return await Promise.all((servers??[]).map(async(server:ServerRow)=>{
  if(!server.is_active)return {server,keys:[],error:null};
  try{
   const {base,fingerprint}=envFor(server.server_code);
   const [keyData,metrics]=await Promise.all([
    requestJson<{accessKeys?:RemoteKey[]}>(base+'/access-keys',fingerprint),
    requestJson<{bytesTransferredByUserId?:Record<string,number>}>(base+'/metrics/transfer',fingerprint)
   ]);
   const usage=metrics.bytesTransferredByUserId??{};
   const keys=(keyData.accessKeys??[]).map(k=>({id:String(k.id),name:k.name??'',accessUrl:k.accessUrl??'',limitBytes:k.dataLimit?.bytes??null,usageBytes:Number(usage[String(k.id)]??0),tracked:(tracked??[]).find(t=>t.server_id===server.id&&t.outline_key_id===String(k.id))??null}));
   return {server,keys,error:null};
  }catch(e){return {server,keys:[],error:e instanceof Error?e.message:'Could not connect to Outline server'};}
 }));
}
export async function deleteOutlineKey(formData:FormData){
 const s=await admin();
 const serverId=String(formData.get('server_id')??'');
 const keyId=String(formData.get('key_id')??'');
 if(!serverId||!/^\\d+$/.test(keyId))redirect('/admin/vpn/keys?error=Invalid%20key%20selection');
 const {data:server,error:serverError}=await s.from('vpn_servers').select('id,server_code').eq('id',serverId).single();
 if(serverError||!server)redirect('/admin/vpn/keys?error=Server%20not%20found');
 try{
  const {base,fingerprint}=envFor(server.server_code);
  await requestJson<Record<string,never>>(base+`/access-keys/${encodeURIComponent(keyId)}`,fingerprint,'DELETE');
  const {error}=await s.from('vpn_keys').update({status:'revoked',revoked_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('server_id',serverId).eq('outline_key_id',keyId);
  if(error)throw new Error(error.message);
 }catch(e){redirect('/admin/vpn/keys?error='+encodeURIComponent(e instanceof Error?e.message:'Could not delete key'));}
 revalidatePath('/admin/vpn/keys');revalidatePath('/account');
 redirect('/admin/vpn/keys?message=Key%20deleted%20from%20Outline%20server');
}
