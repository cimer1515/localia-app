import { supabase } from "./supabase.js";

const $=id=>document.getElementById(id);
let selectedPdfBase64="";
let selectedHash="";
const setStatus=(message,type="")=>{$("status").textContent=message;$("status").className="status "+type;};
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
async function sha256(bytes){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)));}
function bytesToBase64(bytes){let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);}
async function invoke(body){if(!supabase)throw new Error("Configura VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en Netlify.");const {data,error}=await supabase.functions.invoke("manage-certificates",{body});if(error)throw new Error(error.message||"Error de comunicación con Supabase.");if(data?.error)throw new Error(data.error);return data;}
function randomId(){return hex(crypto.getRandomValues(new Uint8Array(16)));}
function addActionButton(parent,label,cls,handler){const b=document.createElement("button");b.type="button";b.textContent=label;b.className=cls||"secondary";b.addEventListener("click",handler);parent.appendChild(b);return b;}
async function refreshList(){
 $("cert-list").replaceChildren();
 try{
  const data=await invoke({action:"list"});
  for(const c of data.certificates||[]){
   const tr=document.createElement("tr");
   const id=document.createElement("td");id.textContent=c.certificate_id;id.className="mono";tr.appendChild(id);
   const status=document.createElement("td");status.textContent=c.status;tr.appendChild(status);
   const version=document.createElement("td");version.textContent=String(c.version||1);tr.appendChild(version);
   const hash=document.createElement("td");hash.textContent=c.document_hash;hash.className="mono";tr.appendChild(hash);
   const actions=document.createElement("td");
   addActionButton(actions,"Descargar","secondary",async()=>{try{const d=await invoke({action:"download",certificateId:c.certificate_id});const a=document.createElement("a");a.href=d.downloadUrl;a.target="_blank";a.rel="noopener noreferrer";a.click();setStatus("Enlace de descarga válido por 5 minutos.","ok");}catch(e){setStatus(e.message,"error");}});
   addActionButton(actions,"Historial","secondary",async()=>{try{const d=await invoke({action:"history",certificateId:c.certificate_id});setStatus(JSON.stringify(d.history,null,2),"");}catch(e){setStatus(e.message,"error");}});
   if(c.status!=="revoked")addActionButton(actions,"Revocar","danger",async()=>{if(!confirm("¿Revocar este certificado? No se borrará: quedará archivado y el QR dejará de marcarlo como válido."))return;try{await invoke({action:"revoke",certificateId:c.certificate_id});setStatus("Certificado revocado y archivado.","ok");await refreshList();}catch(e){setStatus(e.message,"error");}});
   tr.appendChild(actions);$("cert-list").appendChild(tr);
  }
  if(!(data.certificates||[]).length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=5;td.textContent="No hay certificados registrados.";tr.appendChild(td);$("cert-list").appendChild(tr);}
 }catch(e){setStatus(e.message,"error");}
}
async function showPanel(){
 $("login-card").classList.add("hidden");$("panel").classList.remove("hidden");
 setStatus("Sesión iniciada. Comprobando permisos…");
 await refreshList();
}
if(!supabase){$("status").textContent="Supabase no está configurado. Añade las variables VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY a Netlify y vuelve a desplegar.";}
$("login-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const button=$("login-form").querySelector('button[type="submit"]');
 const loginStatus=$("login-status");
 const loginMessage=(message,type="")=>{loginStatus.textContent=message;loginStatus.className="status "+type;};
 if(!supabase){loginMessage("Supabase no está configurado.","error");return;}
 button.disabled=true;loginMessage("Validando acceso…");
 try{const {error}=await supabase.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;loginMessage("Acceso confirmado. Cargando panel…","ok");await showPanel();}
 catch(err){loginMessage(err.message||"No se pudo iniciar sesión. Verifica la cuenta de Supabase Auth.","error");}
 finally{button.disabled=false;}
});
$("logout").addEventListener("click",async()=>{await supabase?.auth.signOut();$("panel").classList.add("hidden");$("login-card").classList.remove("hidden");setStatus("Sesión cerrada.");});
$("refresh").addEventListener("click",refreshList);
$("generate-id").addEventListener("click",()=>{$("cert-id").value=randomId();});
$("cert-file").addEventListener("change",async()=>{
 const file=$("cert-file").files?.[0];selectedPdfBase64="";selectedHash="";
 if(!file){$("hash-preview").textContent="Selecciona un PDF para calcular la huella SHA-256.";return;}
 if((file.type&&file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf"))||file.size>1000000){$("hash-preview").textContent="Selecciona un PDF válido de máximo 1 MB.";return;}
 try{const bytes=new Uint8Array(await file.arrayBuffer());if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw new Error("El archivo no tiene una cabecera PDF válida.");selectedHash=await sha256(bytes);selectedPdfBase64=bytesToBase64(bytes);$("hash-preview").textContent="SHA-256: "+selectedHash+"\nTamaño: "+file.size+" bytes. Confirma en ME Pass una transacción de 0.000001 ME con esta huella.";}
 catch(err){selectedPdfBase64="";selectedHash="";$("hash-preview").textContent="PDF inválido: "+err.message;}
});
$("upload-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const certificateId=$("cert-id").value.trim(),mode=$("mode").value;
 if(mode==="update"){setStatus("La emisión con Wallet de servidor está habilitada para nuevos certificados. La actualización versionada se habilitará tras completar la prueba de emisión.","error");return;}
 if(!/^[A-Za-z0-9_-]{20,160}$/.test(certificateId)){setStatus("El ID debe tener entre 20 y 160 caracteres (letras, números, _ o -).","error");return;}
 if(!selectedPdfBase64||!selectedHash){setStatus("Selecciona un PDF válido.","error");return;}
 const button=$("save-certificate");button.disabled=true;
 try{
  setStatus("CAUSA valida el PDF y registra la huella desde la Wallet segura del servidor…");
  const certificateData={certificateId,certificateType:"PDF de demostración cargado por administrador",businessName:"Documento CAUSA",issuer:"Entidad de prueba CAUSA",status:"DEMO_APPROVED",approvalMode:"demo",approvedAt:new Date().toISOString()};
  const {data,error}=await supabase.functions.invoke("causa-issue-certificate",{body:{certificateId,documentHash:selectedHash,certificatePdfBase64:selectedPdfBase64,certificateData}});
  if(error)throw new Error(error.message||"No se pudo contactar al servicio de emisión.");
  if(!data?.issued)throw new Error(data?.error||"El servidor no confirmó la emisión.");
  setStatus("Certificado demo registrado y verificado. TX: "+data.txHash+" · Contrato: "+data.contractTxHash,"ok");
  $("cert-file").value="";selectedPdfBase64="";selectedHash="";$("hash-preview").textContent="Selecciona un PDF para calcular la huella SHA-256.";
  await refreshList();
 }catch(err){setStatus(err.message||"No se pudo emitir el certificado.","error");}
 finally{button.disabled=false;}
});
$("deploy-registry").addEventListener("click",async()=>{
 const button=$("deploy-registry");button.disabled=true;
 try{
  setStatus("Desplegando contrato desde la Wallet segura CAUSA en ME Hub Testnet. Espera la confirmación del servidor…");
  const {data,error}=await supabase.functions.invoke("causa-deploy-registry",{body:{}});
  if(error)throw new Error(error.message||"No se pudo llamar al despliegue.");
  if(!data?.deployed)throw new Error(data?.error||"El despliegue no fue confirmado.");
  setStatus("Contrato CAUSA desplegado y dirección guardada en Supabase.\\nDirección: "+data.registryAddress+"\\nTX: "+(data.deploymentTx||"ya desplegado")+"\\nWallet: "+data.walletAddress+"\\nEmisor autorizado: "+data.issuerAuthorized,"ok");
 }catch(err){setStatus(err.message||"No se pudo desplegar el contrato.","error");}
 finally{button.disabled=false;}
});
supabase?.auth.getSession().then(({data})=>{if(data?.session)showPanel().catch(e=>setStatus(e.message,"error"));});
