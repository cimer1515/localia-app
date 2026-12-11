import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const sha=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,"0")).join("");
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anonKey=Deno.env.get("SUPABASE_ANON_KEY");
  const secret=Deno.env.get("TURNSTILE_SECRET_KEY"),publicUrl=(Deno.env.get("CAUSA_PUBLIC_URL")||"").replace(/\/$/,"");
  const reviewer=(Deno.env.get("CAUSA_REVIEWER_EMAIL")||"kevinriera27@gmail.com").trim().toLowerCase();
  if(!url||!serviceKey||!anonKey||!secret||!publicUrl)return reply({error:"El servidor aún no está configurado: faltan claves de Supabase, Turnstile o URL pública."},503);
  const b=await req.json(),token=String(b.turnstileToken||"");
  if(!token)return reply({error:"Completa la verificación antirobots."},400);
  const check=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({secret,response:token,remoteip:req.headers.get("cf-connecting-ip")||""})});
  const proof=await check.json().catch(()=>({success:false}));if(!proof.success)return reply({error:"La verificación antirobots no fue válida."},403);
  const email=String(b.applicantEmail||"").trim().toLowerCase(),access=String(b.caseAccessToken||"");
  const business=b.businessData,plan=b.planCells||{},docs=b.supportingData||{};
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[a-f0-9]{64}$/i.test(access)||!business||
   !String(business.businessName||"").trim()||!String(business.activity||"").trim()||!String(business.owner||"").trim()||
   !String(business.address||"").trim()||!String(business.city||"").trim()||!Number.isFinite(Number(business.area))||Number(business.area)<8||String(business.email||"").trim().toLowerCase()!==email||!String(docs.ownerId||"").trim()||!String(docs.addressProof||"").trim()||Object.keys(plan).length<2||!String(b.planNotes||"").trim())
   return reply({error:"Faltan datos obligatorios del expediente."},400);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  let rowId=String(b.caseId||"");
  if(rowId){
   const {data:old,error}=await db.from("causa_demo_reviews").select("id,status").eq("id",rowId).eq("access_token_hash",await sha(access)).maybeSingle();
   if(error||!old||old.status!=="corrections")return reply({error:"No se puede reenviar este expediente. Verifica el enlace o su estado."},403);
   const {error:updateError}=await db.from("causa_demo_reviews").update({applicant_email:email,business_data:business,supporting_data:docs,plan_cells:plan,plan_notes:String(b.planNotes),status:"resubmitted",review_note:null,updated_at:new Date().toISOString(),turnstile_verified_at:new Date().toISOString()}).eq("id",rowId);
   if(updateError)throw new Error("No se pudo actualizar el expediente.");
  }else{
   const {data:created,error}=await db.from("causa_demo_reviews").insert({applicant_email:email,access_token_hash:await sha(access),status:"pending_review",business_data:business,supporting_data:docs,plan_cells:plan,plan_notes:String(b.planNotes),certificate_payloads:[]}).select("id").single();
   if(error)throw new Error("No se pudo guardar el expediente.");rowId=created.id;
  }
  const auth=createClient(url,anonKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error:mailError}=await auth.auth.signInWithOtp({email:reviewer,options:{shouldCreateUser:false,emailRedirectTo:publicUrl+"/review.html?case="+encodeURIComponent(rowId)}});
  if(mailError)return reply({submitted:true,caseId:rowId,notificationSent:false,error:"Expediente guardado, pero Supabase no pudo enviar el enlace al revisor. Revisa la configuración de correo SMTP."},202);
  return reply({submitted:true,caseId:rowId,notificationSent:true,message:"Expediente enviado a la entidad revisora."});
 }catch(e){console.error("submit-demo-review",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"No se pudo enviar el expediente."},400);}
});
