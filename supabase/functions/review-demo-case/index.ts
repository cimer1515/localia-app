import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const jwt=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/,"");
  if(!jwt)return reply({error:"Abre el enlace seguro enviado al correo revisor."},401);
  const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply({error:"Configuración del servidor incompleta."},503);
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:userError}=await db.auth.getUser(jwt);
  const reviewer=(Deno.env.get("CAUSA_REVIEWER_EMAIL")||"kevinriera27@gmail.com").trim().toLowerCase();
  if(userError||!user||String(user.email||"").toLowerCase()!==reviewer)return reply({error:"Cuenta no autorizada como entidad revisora."},403);
  const {data:admin,error:adminError}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(adminError||!admin)return reply({error:"La cuenta no figura como administradora autorizada de Causa."},403);
  const b=await req.json(),id=String(b.caseId||""),action=String(b.action||"get");
  if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"ID de expediente inválido."},400);
  const {data:row,error}=await db.from("causa_demo_reviews").select("id,applicant_email,status,business_data,supporting_data,plan_cells,plan_notes,review_note,created_at,updated_at").eq("id",id).maybeSingle();
  if(error||!row)return reply({error:"Expediente no encontrado."},404);
  if(action==="get")return reply({case:row});
  if(!["approve","corrections","reject"].includes(action))return reply({error:"Acción inválida."},400);
  if(!["pending_review","resubmitted"].includes(row.status))return reply({error:"El expediente ya fue resuelto o no admite otra decisión."},409);
  const note=String(b.note||"").trim();if(action==="corrections"&&!note)return reply({error:"Escribe qué debe corregirse."},400);
  const status=action==="approve"?"approved":action==="corrections"?"corrections":"rejected";
  const {data:updated,error:updateError}=await db.from("causa_demo_reviews").update({status,review_note:note||null,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",id).in("status",["pending_review","resubmitted"]).select("id,status,applicant_email,business_data,supporting_data,plan_cells,plan_notes,review_note,reviewed_at").maybeSingle();
  if(updateError||!updated)return reply({error:"No se pudo guardar la decisión; el expediente pudo cambiar."},409);
  return reply({success:true,case:updated});
 }catch(e){console.error("review-demo-case",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Error de revisión."},400);}
});
