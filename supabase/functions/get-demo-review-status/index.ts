import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const sha=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,"0")).join("");
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!url||!key)return reply({error:"Servicio no configurado."},503);
  const b=await req.json(),id=String(b.caseId||""),token=String(b.caseAccessToken||"");
  if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[a-f0-9]{64}$/i.test(token))return reply({error:"Acceso inválido."},400);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:row,error}=await db.from("causa_demo_reviews").select("id,status,review_note,applicant_email,updated_at").eq("id",id).eq("access_token_hash",await sha(token)).maybeSingle();
  if(error||!row)return reply({error:"No se encontró el expediente o el enlace no es válido."},404);
  let certificates=[];
  if(row.status==="issued"){
   const {data:records}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,contract_tx_hash,credential_id,registry_address,chain_id,storage_path,certificate_data").contains("certificate_data",{reviewCaseId:id});
   for(const item of records||[]){
    const {data:signed}=await db.storage.from("causa-certificates").createSignedUrl(item.storage_path,3600);
    certificates.push({...item,pdfUrl:signed?.signedUrl||null});
   }
  }
  return reply({case:{id:row.id,status:row.status,reviewNote:row.review_note,updatedAt:row.updated_at},certificates});
 }catch(e){console.error("get-demo-review-status",e instanceof Error?e.message:"unknown");return reply({error:"No se pudo consultar el estado."},400);}
});
