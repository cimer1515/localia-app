import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const isId=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{20,160}$/.test(v);
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
async function rpc(url:string,method:string,params:unknown[]){const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});if(!r.ok)throw new Error("ME Network RPC failed.");const j=await r.json();if(j.error)throw new Error("ME Network RPC error.");return j.result;}
function decodeBase64(s:string){const bin=atob(s.replace(/^data:application\/pdf;base64,/,"")),b=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return b;}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const auth=req.headers.get("Authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";if(!jwt)return reply({error:"Login required."},401);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)return reply({error:"Server configuration incomplete."},503);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),{data:ud,error:ue}=await db.auth.getUser(jwt),user=ud?.user;if(ue||!user)return reply({error:"Invalid or expired session."},401);
  const {data:allowed,error:ae}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();if(ae)throw new Error("Could not check administrator permission.");if(!allowed)return reply({error:"Not authorized to manage CAUSA certificates."},403);
  const b=await req.json(),action=b.action;
  if(action==="list"){const {data,error}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,chain_id,issuer_wallet,status,created_at,updated_at,version,revoked_at,file_mime_type").order("updated_at",{ascending:false}).limit(100);if(error)throw new Error("Could not list certificates.");return reply({certificates:data||[]});}
  if(action==="history"){if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);const {data,error}=await db.from("causa_certificate_audit").select("id,certificate_id,actor_id,action,previous_hash,new_hash,created_at,details").eq("certificate_id",b.certificateId).order("created_at",{ascending:false}).limit(100);if(error)throw new Error("Could not read history.");return reply({history:data||[]});}
  if(action==="download"){if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);const {data:r,error}=await db.from("causa_certificates").select("certificate_id,storage_path,document_hash,status,version").eq("certificate_id",b.certificateId).maybeSingle();if(error)throw new Error("Could not retrieve certificate.");if(!r)return reply({error:"Certificate not found."},404);const {data:s,error:se}=await db.storage.from("causa-certificates").createSignedUrl(r.storage_path,300,{download:true});if(se||!s?.signedUrl)throw new Error("Could not create secure download link.");await db.from("causa_certificate_audit").insert({certificate_id:r.certificate_id,actor_id:user.id,action:"download",new_hash:r.document_hash,storage_path:r.storage_path,details:{version:r.version,status:r.status}});return reply({downloadUrl:s.signedUrl,expiresInSeconds:300,version:r.version});}
  if(action==="revoke"){if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);const {data:r,error}=await db.from("causa_certificates").select("certificate_id,document_hash,storage_path,status,version").eq("certificate_id",b.certificateId).maybeSingle();if(error)throw new Error("Could not retrieve certificate.");if(!r)return reply({error:"Certificate not found."},404);if(r.status==="revoked")return reply({revoked:true,alreadyRevoked:true});const now=new Date().toISOString();const {error:we}=await db.from("causa_certificates").update({status:"revoked",revoked_at:now,updated_at:now,updated_by:user.id}).eq("certificate_id",b.certificateId);if(we)throw new Error("Could not revoke certificate.");await db.from("causa_certificate_audit").insert({certificate_id:r.certificate_id,actor_id:user.id,action:"revoke",previous_hash:r.document_hash,new_hash:r.document_hash,storage_path:r.storage_path,details:{version:r.version}});return reply({revoked:true,certificateId:r.certificate_id});}
  if(action==="upload"||action==="update"){
   const {certificateId,documentHash,certificatePdfBase64,certificateData,txHash,chainId,issuerWallet}=b;
   if(!isId(certificateId)||typeof documentHash!=="string"||!/^[a-f0-9]{64}$/.test(documentHash)||typeof certificatePdfBase64!=="string"||certificatePdfBase64.length>1500000||typeof txHash!=="string"||!/^0x[a-fA-F0-9]{64}$/.test(txHash)||!certificateData||typeof certificateData!=="object"||certificateData.approvalMode!=="demo"||certificateData.status!=="DEMO_APPROVED")return reply({error:"Invalid demo PDF upload payload."},400);
   const bytes=decodeBase64(certificatePdfBase64);if(bytes.length<100||bytes.length>1000000||new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")return reply({error:"Invalid PDF or file over 1 MB."},413);
   if(hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)))!==documentHash)return reply({error:"PDF SHA-256 does not match."},400);
   const rpcUrl=Deno.env.get("ME_EVM_RPC_URL"),chain=Number(Deno.env.get("ME_EVM_CHAIN_ID")),value=BigInt(Deno.env.get("ME_TX_VALUE_WEI")||"1000000000000"),issuer=Deno.env.get("ME_ISSUER_WALLET")?.toLowerCase();
   if(!rpcUrl||!Number.isInteger(chain)||chain<=0||!issuer||!/^0x[a-f0-9]{40}$/.test(issuer))return reply({error:"ME Network configuration incomplete."},503);
   if(Number(chainId)!==chain||typeof issuerWallet!=="string"||issuerWallet.toLowerCase()!==issuer)return reply({error:"Issuer or chain mismatch."},400);
   if(Number(BigInt(await rpc(rpcUrl,"eth_chainId",[])))!==chain)return reply({error:"RPC chain mismatch."},409);
   const tx=await rpc(rpcUrl,"eth_getTransactionByHash",[txHash]),receipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[txHash]);if(!tx||!receipt||receipt.status!=="0x1")return reply({error:"Transaction missing or unsuccessful."},400);
   if(String(tx.from||"").toLowerCase()!==issuer||String(tx.to||"").toLowerCase()!==issuer||String(tx.input||tx.data||"").toLowerCase()!=="0x"+documentHash||BigInt(tx.value||"0x0")!==value||(tx.chainId&&Number(BigInt(tx.chainId))!==chain))return reply({error:"Transaction does not match the required self-transfer and PDF hash."},400);
   const {data:old,error:oe}=await db.from("causa_certificates").select("*").eq("certificate_id",certificateId).maybeSingle();if(oe)throw new Error("Could not check existing certificate.");
   if(action==="upload"&&old)return reply({error:"Certificate ID already exists. Choose update to create a new version."},409);
   if(action==="update"&&!old)return reply({error:"Certificate not found. Use upload for a new ID."},404);
   if(old?.status==="revoked")return reply({error:"A revoked certificate cannot be updated. Issue a new certificate ID."},409);
   const version=action==="update"?(Number(old.version||1)+1):1,storagePath=`demo/${certificateId}/v${version}.pdf`;
   const {error:up}=await db.storage.from("causa-certificates").upload(storagePath,new Blob([bytes],{type:"application/pdf"}),{upsert:false,contentType:"application/pdf"});
   if(up)throw new Error("PDF storage failed: "+up.message);
   const now=new Date().toISOString(),record={document_hash:documentHash,tx_hash:txHash,chain_id:chain,issuer_wallet:issuer,storage_path:storagePath,status:"demo",certificate_data:certificateData,file_mime_type:"application/pdf",version,updated_at:now,updated_by:user.id,revoked_at:null};
   let writeError;
   if(action==="upload"){const {error}=await db.from("causa_certificates").insert({...record,certificate_id:certificateId,created_by:user.id});writeError=error;}
   else {const {error}=await db.from("causa_certificates").update(record).eq("certificate_id",certificateId);writeError=error;}
   if(writeError){await db.storage.from("causa-certificates").remove([storagePath]);throw new Error("Certificate record could not be saved.");}
   const {error:ae2}=await db.from("causa_certificate_audit").insert({certificate_id:certificateId,actor_id:user.id,action:action==="update"?"update-pdf":"upload-pdf",previous_hash:old?.document_hash||null,new_hash:documentHash,storage_path:storagePath,details:{version,txHash,chainId:chain,fileMimeType:"application/pdf"}});
   if(ae2)console.error("Certificate audit insertion failed",certificateId);
   return reply({stored:true,certificateId,documentHash,txHash,version,storagePath,fileMimeType:"application/pdf"});
  }
  return reply({error:"Unsupported action."},400);
 }catch(e){console.error("manage-certificates:",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Request failed."},400);}
});