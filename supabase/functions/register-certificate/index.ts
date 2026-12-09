import { createClient } from "npm:@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 try{
  const authorization=req.headers.get("Authorization")||"",jwt=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  if(!jwt)return reply({error:"Inicia sesión con la cuenta administradora de CAUSA antes de registrar el certificado."},401);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey)return reply({error:"Supabase server configuration is incomplete."},503);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ud,error:ue}=await db.auth.getUser(jwt),user=ud?.user;
  if(ue||!user)return reply({error:"La sesión de CAUSA expiró. Inicia sesión de nuevo en el panel administrador."},401);
  const {data:admin,error:ae}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(ae)throw new Error("Could not verify CAUSA administrator.");
  if(!admin)return reply({error:"Esta cuenta no tiene permisos de administración de CAUSA."},403);
  const body=await req.json();
  if(typeof body?.certificateId!=="string"||typeof body?.documentHash!=="string"||
     typeof body?.certificatePdfBase64!=="string"||!body?.certificateData||
     body.certificateData.approvalMode!=="demo"||body.certificateData.status!=="DEMO_APPROVED")
    return reply({error:"Solo se registran certificados aprobados por la entidad de demostración."},400);
  const response=await fetch(url+"/functions/v1/causa-issue-certificate",{
    method:"POST",
    headers:{"Authorization":"Bearer "+jwt,"apikey":serviceKey,"Content-Type":"application/json"},
    body:JSON.stringify(body)
  });
  const result=await response.json().catch(()=>({error:"Respuesta inválida del servicio de emisión."}));
  if(!response.ok||!result.issued)return reply({error:result.error||"No se pudo registrar el certificado en ME Hub Mainnet.",details:result},response.status||400);
  return reply({stored:true,blockchainRegistered:true,certificateId:result.certificateId,documentHash:result.documentHash,
    storagePath:result.storagePath,txHash:result.txHash||null,contractTxHash:result.contractTxHash,
    registryAddress:result.registryAddress,credentialId:result.credentialId,chainId:2404,issuerWallet:result.issuerWallet,
    alreadyIssued:Boolean(result.alreadyIssued),verificationMode:"ME Hub Mainnet · SHA-256 Registry"});
 }catch(e){console.error("register-certificate",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Certificate registration failed."},400);}
});