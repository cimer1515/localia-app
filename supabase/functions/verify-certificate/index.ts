import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Interface } from "https://esm.sh/ethers@6.13.5";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
async function rpc(url:string,method:string,params:unknown[]){const r=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});if(!r.ok)throw new Error("ME Network RPC request failed.");const j=await r.json();if(j.error)throw new Error("ME Network RPC returned an error.");return j.result;}
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
const registryAbi=new Interface(["function registerCredential(bytes32 credentialId,bytes32 documentHash)","function verifyCredential(bytes32 credentialId,bytes32 documentHash) view returns (bool valid,address issuer,uint64 issuedAt,bool revoked)"]);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"Method not allowed."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),rpcUrl=Deno.env.get("ME_EVM_RPC_URL"),chain=Number(Deno.env.get("ME_EVM_CHAIN_ID")),value=BigInt(Deno.env.get("ME_TX_VALUE_WEI")||"1000000000000"),configuredRegistry=Deno.env.get("ME_CAUSA_REGISTRY_ADDRESS")?.toLowerCase();
  if(!url||!key||!rpcUrl||!Number.isInteger(chain)||chain<=0||!configuredRegistry||!/^0x[a-f0-9]{40}$/.test(configuredRegistry))return json({error:"Verification service is not configured for the CAUSA registry."},503);
  const {certificateId}=await req.json();if(typeof certificateId!=="string"||!/^[A-Za-z0-9_-]{20,160}$/.test(certificateId))return json({error:"Invalid certificate ID."},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),{data:r,error}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,contract_tx_hash,credential_id,registry_address,chain_id,issuer_wallet,storage_path,status,certificate_data,file_mime_type,version,created_at,revoked_at").eq("certificate_id",certificateId).maybeSingle();
  if(error)throw new Error("Certificate lookup failed.");if(!r)return json({verified:false,error:"Certificate not found."},404);
  const {data:file,error:de}=await db.storage.from("causa-certificates").download(r.storage_path);if(de||!file)throw new Error("Stored certificate PDF could not be retrieved.");
  const bytes=new Uint8Array(await file.arrayBuffer()),hashMatches=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)))===r.document_hash;
  const liveChain=Number(BigInt(await rpc(rpcUrl,"eth_chainId",[]))),selfTx=await rpc(rpcUrl,"eth_getTransactionByHash",[r.tx_hash]),selfReceipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[r.tx_hash]);
  const selfTxMatches=liveChain===chain&&Number(r.chain_id)===chain&&selfTx&&selfReceipt&&selfReceipt.status==="0x1"&&String(selfTx.from||"").toLowerCase()===r.issuer_wallet.toLowerCase()&&String(selfTx.to||"").toLowerCase()===r.issuer_wallet.toLowerCase()&&String(selfTx.input||selfTx.data||"").toLowerCase()==="0x"+r.document_hash&&BigInt(selfTx.value||"0x0")===value&&(!selfTx.chainId||Number(BigInt(selfTx.chainId))===chain);
  const registry=String(r.registry_address||"").toLowerCase(),credentialId=String(r.credential_id||"");
  const contractTx=await rpc(rpcUrl,"eth_getTransactionByHash",[r.contract_tx_hash]),contractReceipt=await rpc(rpcUrl,"eth_getTransactionReceipt",[r.contract_tx_hash]);
  let parsed;try{parsed=registryAbi.parseTransaction({data:String(contractTx?.input||contractTx?.data||"")});}catch{parsed=null;}
  const contractTxMatches=Boolean(registry===configuredRegistry&&contractTx&&contractReceipt&&contractReceipt.status==="0x1"&&String(contractTx.from||"").toLowerCase()===r.issuer_wallet.toLowerCase()&&String(contractTx.to||"").toLowerCase()===registry&&(!contractTx.chainId||Number(BigInt(contractTx.chainId))===chain)&&parsed&&parsed.name==="registerCredential"&&String(parsed.args[0]).toLowerCase()===credentialId.toLowerCase()&&String(parsed.args[1]).toLowerCase()==="0x"+r.document_hash);
  let registryStateMatches=false;
  if(registry===configuredRegistry&&/^0x[a-f0-9]{64}$/.test(credentialId)){
   const callData=registryAbi.encodeFunctionData("verifyCredential",[credentialId,"0x"+r.document_hash]),call=await rpc(rpcUrl,"eth_call",[{to:registry,data:callData},"latest"]),decoded=registryAbi.decodeFunctionResult("verifyCredential",call);
   registryStateMatches=Boolean(decoded[0]&&String(decoded[1]).toLowerCase()===r.issuer_wallet.toLowerCase()&&!decoded[3]);
  }
  const {data:s,error:se}=await db.storage.from("causa-certificates").createSignedUrl(r.storage_path,300,{download:true});if(se)throw new Error("Could not create PDF download link.");
  const notRevoked=String(r.status).toLowerCase()!=="revoked",verified=Boolean(hashMatches&&selfTxMatches&&contractTxMatches&&registryStateMatches&&notRevoked&&r.file_mime_type==="application/pdf");
  return json({verified,certificate:r.certificate_data||{},documentHash:r.document_hash,txHash:r.tx_hash,contractTxHash:r.contract_tx_hash,credentialId:r.credential_id,registryAddress:r.registry_address,chainId:r.chain_id,issuerWallet:r.issuer_wallet,status:r.status,version:r.version,createdAt:r.created_at,revokedAt:r.revoked_at,fileMimeType:r.file_mime_type,downloadUrl:s?.signedUrl||null,demoOnly:true,checks:{storedFileHashMatches:hashMatches,selfTransferMatches:Boolean(selfTxMatches),contractTransactionMatches:contractTxMatches,registryStateMatches,notRevoked}});
 }catch(e){console.error("verify-certificate:",e instanceof Error?e.message:"unknown");return json({verified:false,error:e instanceof Error?e.message:"Verification failed."},400);}
});