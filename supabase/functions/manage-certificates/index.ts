import { createClient } from "npm:@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const isId=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{20,160}$/.test(v);
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const auth=req.headers.get("Authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!jwt)return reply({error:"Login required."},401);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply({error:"Server configuration incomplete."},503);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ud,error:ue}=await db.auth.getUser(jwt),user=ud?.user;
  if(ue||!user)return reply({error:"Invalid or expired session."},401);
  const {data:admin,error:ae}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(ae)throw new Error("Could not verify CAUSA administrator.");
  if(!admin)return reply({error:"Not authorized to manage CAUSA certificates."},403);
  const b=await req.json(),action=b.action;
  if(action==="list"){
   const {data,error}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,contract_tx_hash,credential_id,registry_address,chain_id,issuer_wallet,status,created_at,updated_at,version,revoked_at,file_mime_type").order("updated_at",{ascending:false}).limit(100);
   if(error)throw new Error("Could not list certificates.");
   return reply({certificates:data||[]});
  }
  if(action==="history"){
   if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);
   const {data,error}=await db.from("causa_certificate_audit").select("id,certificate_id,actor_id,action,previous_hash,new_hash,created_at,details").eq("certificate_id",b.certificateId).order("created_at",{ascending:false}).limit(100);
   if(error)throw new Error("Could not read certificate history.");
   return reply({history:data||[]});
  }
  if(action==="download"){
   if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);
   const {data:r,error}=await db.from("causa_certificates").select("certificate_id,storage_path,document_hash,status,version").eq("certificate_id",b.certificateId).maybeSingle();
   if(error)throw new Error("Could not retrieve certificate.");
   if(!r)return reply({error:"Certificate not found."},404);
   const {data:s,error:se}=await db.storage.from("causa-certificates").createSignedUrl(r.storage_path,300,{download:true});
   if(se||!s?.signedUrl)throw new Error("Could not create secure download link.");
   await db.from("causa_certificate_audit").insert({certificate_id:r.certificate_id,actor_id:user.id,action:"download",new_hash:r.document_hash,storage_path:r.storage_path,details:{version:r.version,status:r.status}});
   return reply({downloadUrl:s.signedUrl,expiresInSeconds:300,version:r.version});
  }
  if(action==="revoke"){
   if(!isId(b.certificateId))return reply({error:"Invalid certificate ID."},400);
   const {data:r,error}=await db.from("causa_certificates").select("certificate_id,document_hash,storage_path,status,version").eq("certificate_id",b.certificateId).maybeSingle();
   if(error)throw new Error("Could not retrieve certificate.");
   if(!r)return reply({error:"Certificate not found."},404);
   if(r.status==="revoked")return reply({revoked:true,alreadyRevoked:true});
   const now=new Date().toISOString();
   const {error:we}=await db.from("causa_certificates").update({status:"revoked",revoked_at:now,updated_at:now,updated_by:user.id}).eq("certificate_id",b.certificateId);
   if(we)throw new Error("Could not revoke certificate.");
   const {error:aud}=await db.from("causa_certificate_audit").insert({certificate_id:r.certificate_id,actor_id:user.id,action:"revoke",previous_hash:r.document_hash,new_hash:r.document_hash,storage_path:r.storage_path,details:{version:r.version}});
   if(aud)console.error("Revoke audit insert failed",b.certificateId);
   return reply({revoked:true,certificateId:r.certificate_id});
  }
  return reply({error:"Unsupported action. Certificate uploads must use the automatic Mainnet issuance endpoint."},400);
 }catch(e){console.error("manage-certificates",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Request failed."},400);}
});