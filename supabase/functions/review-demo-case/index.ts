import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const authHeader=req.headers.get("Authorization")||"",jwt=authHeader.startsWith("Bearer ")?authHeader.slice(7):"";
  if(!jwt)return reply({error:"Abre el enlace seguro enviado al correo revisor."},401);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey)return reply({error:"Configuración del servidor incompleta."},503);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await db.auth.getUser(jwt),user=userData?.user;
  const reviewer=(Deno.env.get("CAUSA_REVIEWER_EMAIL")||"kevinriera27@gmail.com").trim().toLowerCase();
  if(userError||!user||String(user.email||"").toLowerCase()!==reviewer)return reply({error:"Esta cuenta no está autorizada como entidad revisora de Causa."},403);
  const {data:admin,error:adminError}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(adminError||!admin)return reply({error:"La cuenta revisora no figura en la lista de administradores autorizados."},403);
  const body=await req.json(),caseId=String(body.caseId||""),action=String(body.action||"get");
  if(!/^[0-9a-f-]{36}$/i.test(caseId))return reply({error:"Identificador de expediente inválido."},400);
  const {data:row,error:readError}=await db.from("causa_demo_reviews").select("*").eq("id",caseId).maybeSingle();
  if(readError||!row)return reply({error:"No se encontró el expediente."},404);
  if(action==="get")return reply({case:row});
  if(action!=="approve"&&action!=="corrections"&&action!=="reject")return reply({error:"Acción no válida."},400);
  if(!["pending_review","resubmitted","corrections"].includes(row.status))return reply({error:"Este expediente ya fue resuelto o no admite otra decisión."},409);
  const note=String(body.note||"").trim();
  if(action==="corrections"&&!note)return reply({error:"Indica qué debe corregir el solicitante."},400);
  const status=action==="approve"?"approved":action==="corrections"?"corrections":"rejected";
  const {data:updated,error:updateError}=await db.from("causa_demo_reviews").update({
   status,review_note:note||null,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()
  }).eq("id",caseId).in("status",["pending_review","resubmitted","corrections"]).select("*").maybeSingle();
  if(updateError||!updated)return reply({error:"No se pudo registrar la decisión; puede que el expediente ya haya cambiado."},409);
  await db.from("causa_certificate_audit").insert({
   certificate_id:"REVIEW-"+caseId,actor_id:user.id,action:"demo_review_"+action,
   details:{reviewId:caseId,status,note}
  });
  return reply({success:true,case:updated});
 }catch(error){
  console.error("review-demo-case",error instanceof Error?error.message:"unknown");
  return reply({error:error instanceof Error?error.message:"No se pudo procesar la revisión."},400);
 }
});
