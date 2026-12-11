import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey=Deno.env.get("SUPABASE_ANON_KEY"),turnstileSecret=Deno.env.get("TURNSTILE_SECRET_KEY");
  const reviewer=(Deno.env.get("CAUSA_REVIEWER_EMAIL")||"kevinriera27@gmail.com").trim().toLowerCase();
  const publicUrl=(Deno.env.get("CAUSA_PUBLIC_URL")||"").replace(/\/$/,"");
  if(!url||!serviceKey||!anonKey||!turnstileSecret||!publicUrl)
    return reply({error:"Faltan secretos: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY, TURNSTILE_SECRET_KEY o CAUSA_PUBLIC_URL."},503);
  const body=await req.json();
  const token=String(body.turnstileToken||"");
  if(!token)return reply({error:"Completa la verificación antirobots."},400);
  const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
   method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
   body:new URLSearchParams({secret:turnstileSecret,response:token,remoteip:req.headers.get("cf-connecting-ip")||""})
  });
  const proof=await verify.json().catch(()=>({success:false}));
  if(!proof.success)return reply({error:"La verificación antirobots no fue válida. Inténtalo otra vez."},403);
  const applicantEmail=String(body.applicantEmail||"").trim().toLowerCase();
  const businessData=body.businessData,supportingData=body.supportingData||{},planCells=body.planCells||{},planNotes=String(body.planNotes||"");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)||!businessData||
     !String(businessData.businessName||"").trim()||!String(businessData.activity||"").trim()||
     !String(businessData.owner||"").trim()||!String(businessData.address||"").trim()||
     Object.keys(planCells).length<2||!planNotes.trim())
    return reply({error:"El expediente está incompleto."},400);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:caseRow,error:insertError}=await db.from("causa_demo_reviews").insert({
   applicant_email:applicantEmail,status:"pending_review",business_data:businessData,
   supporting_data:supportingData,plan_cells:planCells,plan_notes:planNotes,
   certificate_payloads:Array.isArray(body.certificatePayloads)?body.certificatePayloads:[]
  }).select("id").single();
  if(insertError)throw new Error("No se pudo guardar el expediente para revisión.");
  const auth=createClient(url,anonKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error:mailError}=await auth.auth.signInWithOtp({
   email:reviewer,
   options:{shouldCreateUser:false,emailRedirectTo:publicUrl+"/review.html?case="+encodeURIComponent(caseRow.id)}
  });
  if(mailError){
   await db.from("causa_demo_reviews").update({status:"pending_review",review_note:"Notification error: "+mailError.message}).eq("id",caseRow.id);
   return reply({submitted:true,caseId:caseRow.id,notificationSent:false,error:"Expediente guardado, pero no se pudo enviar el correo de revisión. Revisa la configuración SMTP de Supabase Auth."},202);
  }
  return reply({submitted:true,caseId:caseRow.id,notificationSent:true,message:"Expediente enviado. La entidad revisora recibió un enlace seguro en su correo."});
 }catch(error){
  console.error("submit-demo-review",error instanceof Error?error.message:"unknown");
  return reply({error:error instanceof Error?error.message:"No se pudo enviar el expediente."},400);
 }
});
