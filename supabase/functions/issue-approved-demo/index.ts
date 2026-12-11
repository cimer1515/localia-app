import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const decode=(s:string)=>{const raw=atob(s.replace(/^data:application\/pdf;base64,/,""));return Uint8Array.from(raw,c=>c.charCodeAt(0));};
const hash=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/,""),url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!jwt||!url||!key)return reply({error:"Se requiere sesión segura de la entidad revisora."},401);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),{data:{user},error:userError}=await db.auth.getUser(jwt);
  const reviewer=(Deno.env.get("CAUSA_REVIEWER_EMAIL")||"kevinriera27@gmail.com").trim().toLowerCase();
  if(userError||!user||String(user.email||"").toLowerCase()!==reviewer)return reply({error:"Revisor no autorizado."},403);
  const {data:admin}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();if(!admin)return reply({error:"La cuenta no tiene rol revisor."},403);
  const b=await req.json(),caseId=String(b.caseId||""),items=b.certificates;
  if(!/^[0-9a-f-]{36}$/i.test(caseId)||!Array.isArray(items)||items.length!==2)return reply({error:"Se requieren exactamente los dos certificados de Causa."},400);
  const {data:caseRow,error:caseError}=await db.from("causa_demo_reviews").select("id,status,business_data,supporting_data,plan_cells,plan_notes,reviewed_by").eq("id",caseId).maybeSingle();
  if(caseError||!caseRow||!["approved","issued"].includes(caseRow.status)||caseRow.reviewed_by!==user.id)return reply({error:"El expediente no está aprobado por la entidad."},403);
  if(caseRow.status==="issued"){
   const existing=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,credential_id,registry_address,chain_id").contains("certificate_data",{reviewCaseId:caseId});
   if(!existing.error&&existing.data?.length===2)return reply({issued:true,alreadyIssued:true,certificates:existing.data});
  }
  const results=[],seen=new Set();
  for(const item of items){
   const id=String(item.certificateId||""),documentHash=String(item.documentHash||"").toLowerCase(),pdfBase64=String(item.pdfBase64||""),data=item.certificateData;
   const certKey=String(data?.certificateKey||"");
   if(!["safety","sanitary"].includes(certKey)||seen.has(certKey)||!/^CAUSA-CERT-[a-f0-9]{36}$/i.test(id)||!/^[a-f0-9]{64}$/.test(documentHash)||!pdfBase64||!data||data.certificateId!==id||data.reviewCaseId!==caseId||data.approvalMode!=="demo"||data.status!=="DEMO_APPROVED"||data.businessName!==caseRow.business_data.businessName||data.activity!==caseRow.business_data.activity||data.owner!==caseRow.business_data.owner||data.city!==caseRow.business_data.city||data.address!==caseRow.business_data.address||String(data.area)!==String(caseRow.business_data.area)||data.notes!==(caseRow.plan_notes||""))return reply({error:"Certificado no válido o no vinculado a la aprobación."},400);
   const expectedBytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(caseId+"|"+certKey)));
   const expectedId="CAUSA-CERT-"+Array.from(expectedBytes.slice(0,18),x=>x.toString(16).padStart(2,"0")).join("");
   if(id!==expectedId)return reply({error:"El identificador del certificado no corresponde a este expediente."},400);
   seen.add(certKey);
   const bytes=decode(pdfBase64);if(bytes.length<100||bytes.length>1000000||new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-"||await hash(bytes)!==documentHash)return reply({error:"El PDF no coincide con su SHA-256."},400);
   const {data:existing,error:existingError}=await db.from("causa_certificates").select("certificate_id,document_hash,tx_hash,contract_tx_hash,credential_id,registry_address,chain_id,certificate_data").eq("certificate_id",id).maybeSingle();
   if(existingError)throw new Error("No se pudo comprobar si el certificado ya fue registrado.");
   if(existing){
    if(existing.document_hash!==documentHash||existing.certificate_data?.reviewCaseId!==caseId)return reply({error:"El identificador ya existe con datos distintos; se bloqueó un posible registro duplicado."},409);
    results.push({certificateId:id,documentHash,txHash:existing.contract_tx_hash||existing.tx_hash,credentialId:existing.credential_id,registryAddress:existing.registry_address,chainId:existing.chain_id,alreadyIssued:true});
    continue;
   }
   const response=await fetch(url+"/functions/v1/register-certificate",{method:"POST",headers:{"Authorization":"Bearer "+jwt,"apikey":key,"Content-Type":"application/json"},body:JSON.stringify({certificateId:id,documentHash,certificatePdfBase64:pdfBase64,certificateData:data})});
   const result=await response.json().catch(()=>({error:"Respuesta inválida del emisor."}));
   if(!response.ok||!result.stored||!result.blockchainRegistered)return reply({error:result.error||"No se confirmó el registro blockchain.",certificateId:id,details:result},response.status||400);
   results.push({certificateId:id,documentHash,txHash:result.contractTxHash,credentialId:result.credentialId,registryAddress:result.registryAddress,chainId:result.chainId});
  }
  if(seen.size!==2)return reply({error:"Falta uno de los dos tipos de certificado."},400);
  await db.from("causa_demo_reviews").update({status:"issued",updated_at:new Date().toISOString()}).eq("id",caseId).eq("status","approved");
  return reply({issued:true,certificates:results});
 }catch(e){console.error("issue-approved-demo",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"No se pudieron emitir los certificados."},400);}
});
