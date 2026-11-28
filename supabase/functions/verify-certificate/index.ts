import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
async function rpc(url:string,method:string,params:unknown[]){const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});if(!r.ok)throw new Error("ME Network RPC request failed.");const j=await r.json();if(j.error)throw new Error("ME Network RPC returned an error.");return j.result;}
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),rpcUrl=Deno.env.get("ME_EVM_RPC_URL"),chain=Number(Deno.env.get("ME_EVM_CHAIN_ID")),expectedValue=BigInt(Deno.env.get("ME_TX_VALUE_WEI")||"1000000000000");
  if(!url||!key||!rpcUrl||!Number.isInteger(chain)||chain<=0)return json({error:"Verification service is not configured."},503);
  const {certificateId}=await req.json();if(typeof certificateId!=="string"||!/^[A-Za-z0-9_-]{20,160}$/.test(certificateId))return json({error:"Invalid certificate ID."},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:r,error}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,chain_id,issuer_wallet,storage_path,status,certificate_data,file_mime_type,version,created_at,revoked_at").eq("certificate_id",certificateId).maybeSingle();
  if(error)throw new Error("Certificate lookup failed.");if(!r)return json({verified:false,error:"Certificate not found."},404);
  const {data:file,error:de}=await db.storage.from("causa-certificates").download(r.storage_path);if(de||!file)throw new Error("Stored PDF could not be retrieved.");
  const bytes=new Uint8Array(await file.arrayBuffer()),digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),hashMatches=hex(digest)===r.document_hash;
  const liveChain=Number(BigInt(await rpc(rpcUrl,"eth_chainId",[]))),tx=await rpc(rpcUrl,"eth_getTransactionByHash",[r.tx_hash]),receipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[r.tx_hash]);
  const txMatches=liveChain===chain&&Number(r.chain_id)===chain&&tx&&receipt&&receipt.status==="0x1"&&String(tx.from||"").toLowerCase()===r.issuer_wallet.toLowerCase()&&String(tx.to||"").toLowerCase()===r.issuer_wallet.toLowerCase()&&String(tx.input||tx.data||"").toLowerCase()==="0x"+r.document_hash&&BigInt(tx.value||"0x0")===expectedValue&&(!tx.chainId||Number(BigInt(tx.chainId))===chain);
  const {data:s,error:se}=await db.storage.from("causa-certificates").createSignedUrl(r.storage_path,300,{download:true});if(se)throw new Error("Could not create PDF download link.");
  const valid=Boolean(hashMatches&&txMatches&&String(r.status).toLowerCase()!=="revoked"&&r.file_mime_type==="application/pdf");
  return json({verified:valid,certificate:r.certificate_data||{},documentHash:r.document_hash,txHash:r.tx_hash,chainId:r.chain_id,issuerWallet:r.issuer_wallet,status:r.status,version:r.version,createdAt:r.created_at,revokedAt:r.revoked_at,fileMimeType:r.file_mime_type,downloadUrl:s?.signedUrl||null,demoOnly:true,checks:{storedFileHashMatches:hashMatches,meNetworkTransactionMatches:Boolean(txMatches),notRevoked:String(r.status).toLowerCase()!=="revoked"}});
 }catch(e){console.error("verify-certificate:",e instanceof Error?e.message:"unknown");return json({verified:false,error:e instanceof Error?e.message:"Verification failed."},400);}
});