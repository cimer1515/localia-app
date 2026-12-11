import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { supabase, createCertificateVerificationUrl } from "./supabase.js";
import "./review.css";
const $=s=>document.querySelector(s),root=$("#review-root"),caseId=new URLSearchParams(location.search).get("case");
const types=[
 {key:"safety",title:"Constancia de seguridad y señalética",titleEn:"Safety and signage certificate",scope:"Distribución, señalización y circulación del local"},
 {key:"sanitary",title:"Constancia de revisión sanitaria y actividad",titleEn:"Sanitary and activity review certificate",scope:"Actividad declarada y preparación del establecimiento"}
];
const esc=v=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const say=(m,error=false)=>{const n=$("#review-notice");n.textContent=m;n.className="notice"+(error?" error":"");};
async function id(type){const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(caseId+"|"+type)));return "CAUSA-CERT-"+Array.from(digest.slice(0,18),x=>x.toString(16).padStart(2,"0")).join("");}
function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);}
async function makePdf(type,row,certificateId){
 const b=row.business_data||{},d=row.supporting_data||{},lang=b.language==="en"?"en":"es",pdf=await PDFDocument.create(),page=pdf.addPage([595.28,841.89]);
 const stableDate=new Date(row.reviewed_at||"2026-01-01T00:00:00.000Z");
 pdf.setCreationDate(stableDate);pdf.setModificationDate(stableDate);pdf.setCreator("CAUSA");pdf.setProducer("CAUSA");pdf.setTitle(type.title);pdf.setSubject("Constancia de expediente aprobado por la entidad revisora");
 const font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 page.drawRectangle({x:0,y:700,width:595.28,height:141.89,color:rgb(.04,.12,.23)});
 page.drawText("CAUSA",{x:42,y:786,size:27,font:bold,color:rgb(1,1,1)});
 page.drawText(lang==="en"?"CAUSA DIGITAL CERTIFICATE":"CONSTANCIA DIGITAL CAUSA",{x:42,y:759,size:10,font:bold,color:rgb(.72,.84,1)});
 page.drawText(lang==="en"?"APPLICATION REVIEW RECORDED":"REVISIÓN DEL EXPEDIENTE REGISTRADA",{x:42,y:731,size:10,font:bold,color:rgb(1,.82,.54)});
 page.drawText(lang==="en"?type.titleEn:type.title,{x:42,y:666,size:16,font:bold,color:rgb(.07,.18,.31)});
 page.drawText(lang==="en"?"Certificate issued in a technical validation environment. It does not replace official permits.":"Constancia emitida en entorno de validación técnica. No sustituye permisos oficiales.",{x:42,y:642,size:8,font,color:rgb(.65,.25,.16)});
 const fields=lang==="en"?[["BUSINESS",b.businessName],["ACTIVITY",b.activity],["RESPONSIBLE PERSON",b.owner],["CITY",b.city],["ADDRESS",b.address],["DECLARED AREA",String(b.area||"")+" m²"],["REFERENCES",type.key==="safety"?Object.values(row.plan_cells||{}).join(", "):[d.ownerId,d.addressProof].filter(Boolean).join(" · ")],["NOTES",row.plan_notes||""]]:[["ESTABLECIMIENTO",b.businessName],["ACTIVIDAD",b.activity],["RESPONSABLE",b.owner],["CIUDAD",b.city],["DIRECCIÓN",b.address],["ÁREA DECLARADA",String(b.area||"")+" m²"],["REFERENCIAS",type.key==="safety"?Object.values(row.plan_cells||{}).join(", "):[d.ownerId,d.addressProof].filter(Boolean).join(" · ")],["OBSERVACIONES",row.plan_notes||""]];
 let y=604;for(const [label,value] of fields){page.drawText(label,{x:42,y,size:8,font:bold,color:rgb(.42,.5,.6)});y-=15;const words=String(value||"—").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").split(/\s+/);let line="";for(const word of words){const next=line?line+" "+word:word;if(font.widthOfTextAtSize(next,11)>340&&line){page.drawText(line,{x:42,y,size:11,font,color:rgb(.12,.2,.3)});y-=16;line=word;}else line=next;}if(line){page.drawText(line,{x:42,y,size:11,font,color:rgb(.12,.2,.3)});y-=16;}y-=10;}
 const qr=await QRCode.toDataURL(createCertificateVerificationUrl(certificateId),{width:300,margin:1});
 const raw=atob(qr.split(",")[1]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),image=await pdf.embedPng(bytes);
 page.drawImage(image,{x:410,y:220,width:135,height:135});
 page.drawText(lang==="en"?"SCAN TO VERIFY":"ESCANEA PARA VERIFICAR",{x:408,y:203,size:8,font:bold,color:rgb(.1,.2,.3)});
 page.drawText("ID: "+certificateId,{x:42,y:125,size:8,font,color:rgb(.35,.42,.52)});
 page.drawText(lang==="en"?"SHA-256 and blockchain status can be verified by scanning the QR.":"SHA-256 y estado blockchain verificables mediante el QR.",{x:42,y:108,size:8,font,color:rgb(.35,.42,.52)});
 page.drawRectangle({x:30,y:40,width:535,height:42,borderColor:rgb(.78,.28,.22),borderWidth:1});
 page.drawText(lang==="en"?"VALIDATION CERTIFICATE · NOT AN OFFICIAL AUTHORIZATION":"CONSTANCIA DE VALIDACIÓN · NO SUSTITUYE AUTORIZACIONES OFICIALES",{x:47,y:57,size:8,font:bold,color:rgb(.65,.2,.16)});
 return new Uint8Array(await pdf.save());
}
async function buildCertificates(row){
 const list=[];
 for(const type of types){
  const certificateId=await id(type.key),data={certificateId,reviewCaseId:caseId,certificateKey:type.key,certificateType:row.business_data?.language==="en"?type.titleEn:type.title,businessName:row.business_data.businessName,activity:row.business_data.activity,owner:row.business_data.owner,city:row.business_data.city,address:row.business_data.address,area:row.business_data.area,references:type.key==="safety"?Object.values(row.plan_cells||{}).join(", "):[row.supporting_data?.ownerId,row.supporting_data?.addressProof].filter(Boolean).join(" · "),notes:row.plan_notes||"",issuer:"CAUSA · Plataforma de gestión documental",status:"DEMO_APPROVED",approvedAt:row.reviewed_at||new Date().toISOString(),approvalMode:"demo"};
  const bytes=await makePdf(type,row,certificateId),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  list.push({certificateId,documentHash:hash,pdfBase64:b64(bytes),certificateData:data});
 }
 return list;
}
async function loadCase(){
 if(!supabase||!caseId){say("Enlace de revisión incompleto o servicio no disponible.",true);return;}
 const {data:{session}}=await supabase.auth.getSession();
 if(!session){say("Abre el enlace de acceso enviado a tu Gmail. Si expiró, solicita un nuevo enlace desde el acceso administrativo.",true);return;}
 if(String(session.user.email||"").toLowerCase()!=="kevinriera27@gmail.com"){say("Esta cuenta no está autorizada para revisar Causa.",true);return;}
 const {data,error}=await supabase.functions.invoke("review-demo-case",{body:{caseId,action:"get"}});
 if(error||!data?.case){say(data?.error||error?.message||"No se pudo cargar el expediente.",true);return;}
 renderCase(data.case);
}
function renderCase(row){
 const b=row.business_data||{},d=row.supporting_data||{},areas=Object.values(row.plan_cells||{});
 $("#case-data").innerHTML='<div class="record"><b>Estado:</b> '+esc(row.status)+'<br><b>Solicitante:</b> '+esc(row.applicant_email)+'<br><b>Negocio:</b> '+esc(b.businessName)+'<br><b>Actividad:</b> '+esc(b.activity)+'<br><b>Responsable:</b> '+esc(b.owner)+'<br><b>Ciudad:</b> '+esc(b.city)+'<br><b>Dirección:</b> '+esc(b.address)+'<br><b>Área:</b> '+esc(b.area)+' m²<br><b>Identificación:</b> '+esc(d.ownerId)+'<br><b>Referencia de dirección:</b> '+esc(d.addressProof)+'<br><b>Áreas seleccionadas:</b> '+esc(areas.join(", "))+'<br><b>Notas de distribución:</b> '+esc(row.plan_notes)+'</div>';
 if(row.review_note)$("#case-data").insertAdjacentHTML("beforeend",'<p class="notice">'+esc(row.review_note)+'</p>');
 $("#review-actions").hidden=!["pending_review","resubmitted"].includes(row.status);
 $("#retry-issue").hidden=row.status!=="approved";
 $("#issue-result").textContent=row.status==="issued"?"Los certificados ya fueron registrados.":row.status==="approved"?"Aprobación registrada. Si la emisión quedó pendiente, puedes reintentar.":"";
}
async function act(action){
 const {data,error}=await supabase.functions.invoke("review-demo-case",{body:{caseId,action,note:$("#review-note").value.trim()}});
 if(error||!data?.success){say(data?.error||error?.message||"No se pudo guardar la decisión.",true);return null;}
 return data.case;
}
async function approveAndIssue(){
 $("#approve").disabled=true;say("Registrando aprobación segura…");
 const row=await act("approve");if(!row){$("#approve").disabled=false;return;}
 say("Aprobación confirmada. Preparando los dos PDF y sus códigos QR…");
 try{
  const certificates=await buildCertificates(row);
  const {data,error}=await supabase.functions.invoke("issue-approved-demo",{body:{caseId,certificates}});
  if(error||!data?.issued)throw new Error(data?.error||error?.message||"No se confirmó la emisión.");
  $("#issue-result").innerHTML="<b>Dos certificados registrados correctamente.</b><br>"+data.certificates.map(c=>esc(c.certificateId)+" · "+esc(c.txHash||"Registro confirmado")).join("<br>");
  say("Aprobación y registro blockchain completados. El usuario puede consultar su estado y descargar los PDF.");
  $("#review-actions").hidden=true;
 }catch(e){say("La aprobación quedó guardada, pero la emisión requiere reintento: "+e.message,true);$("#retry-issue").hidden=false;}
 $("#approve").disabled=false;
}
async function retryIssue(){
 const {data,error}=await supabase.functions.invoke("review-demo-case",{body:{caseId,action:"get"}});
 if(error||!data?.case){say("No se pudo recuperar el expediente aprobado.",true);return;}
 try{
  const certificates=await buildCertificates(data.case);
  const result=await supabase.functions.invoke("issue-approved-demo",{body:{caseId,certificates}});
  if(result.error||!result.data?.issued)throw new Error(result.data?.error||result.error?.message||"Emisión pendiente.");
  $("#issue-result").textContent="Registro confirmado. "+result.data.certificates.map(c=>c.txHash||"").join(" · ");
  say("Certificados registrados en ME Hub Mainnet.");
 }catch(e){say(e.message,true);}
}
$("#approve").addEventListener("click",approveAndIssue);
$("#corrections").addEventListener("click",async()=>{const note=$("#review-note").value.trim();if(!note){say("Escribe la corrección solicitada.",true);return;}const row=await act("corrections");if(row){say("Corrección enviada al solicitante.");$("#review-actions").hidden=true;}});
$("#reject").addEventListener("click",async()=>{const note=$("#review-note").value.trim();if(!note){say("Indica el motivo del rechazo.",true);return;}const row=await act("reject");if(row){say("Expediente rechazado.");$("#review-actions").hidden=true;}});
$("#retry-issue").addEventListener("click",retryIssue);
loadCase();
