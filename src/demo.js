import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { supabase, createCertificateVerificationUrl } from "./supabase.js";
import "./demo.css";
import { mountLanguageSelector, getLanguage } from "./i18n.js";

const root=document.querySelector("#causa-demo");
const STORAGE="causa.single-flow.demo.v2";
const LEGACY_STORAGE="localia.single-flow.demo.v1";
const BUSINESS_AREAS = {
 cafeteria:["Cocina","Baño","Bodega","Caja / atención","Área de clientes","Entrada","Salida","Extintor","Primeros auxilios","Accesibilidad"],
 tienda:["Área de ventas","Almacén","Caja / atención","Baño","Entrada","Salida","Extintor","Primeros auxilios","Accesibilidad"],
 oficina:["Puestos de trabajo","Sala de reuniones","Recepción","Archivo","Baño","Entrada","Salida","Extintor","Primeros auxilios","Accesibilidad"],
 otro:["Área principal","Almacenamiento","Atención","Baño","Entrada","Salida","Extintor","Primeros auxilios","Accesibilidad"]
};
function getBusinessAreas(){return BUSINESS_AREAS[state?.business?.businessType]||BUSINESS_AREAS.cafeteria;}
const certTypes=[
 {key:"safety",title:"Constancia de seguridad y señalética",scope:"Distribución, señalización y circulación del local"},
 {key:"sanitary",title:"Constancia de revisión sanitaria y actividad",scope:"Actividad declarada y preparación del establecimiento"}
];
const initial={business:{businessName:"",businessType:"cafeteria",activity:"",city:"Riobamba",address:"",owner:"",area:"48",email:""},docs:{registration:"",ownerId:"",addressProof:"",notes:""},selectedAreas:[],planCells:{},planNotes:"",stage:"draft",reviewNote:"",correction:"",reviewedAt:null,issued:{},pendingIssues:{}};
// Cada apertura inicia un expediente nuevo. Solo se limpia el borrador local;
// los certificados históricos de Supabase y los registros de blockchain permanecen intactos.
localStorage.removeItem(STORAGE);
localStorage.removeItem(LEGACY_STORAGE);
let state=structuredClone(initial);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=s=>document.querySelector(s);
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state));}catch{setNotice("No se pudo guardar en este navegador. Exporta o imprime el resumen de tu expediente.");}}
function setNotice(msg){const n=$("#notice");if(n)n.textContent=msg;}
function validBusiness(){const b=state.business;return !!(b.businessName.trim()&&b.activity.trim()&&b.city.trim()&&b.address.trim()&&b.owner.trim()&&Number(b.area)>=8);}
function validDocs(){return !!(state.docs.ownerId.trim()&&state.docs.addressProof.trim()&&state.planNotes.trim()&&Object.values(state.planCells).length>=2);}
function canSubmit(){return validBusiness()&&validDocs();}
function render(){
root.innerHTML=`<div class="demo-wrap single-flow">
<header class="demo-nav"><div class="demo-brand">CAUSA<small>GESTIÓN DIGITAL DE CERTIFICADOS</small></div><nav class="demo-nav-links"><a href="#business-panel">Expediente</a><a href="#certificates-panel">Certificados y PDF</a></nav><span class="demo-chip">UNA SOLA PANTALLA</span></header>
<section class="demo-hero"><span class="demo-tag">GESTIÓN DIGITAL DE EXPEDIENTES</span><h1>Completa tu negocio,<br><em>revisa y envía.</em></h1><p>Ingresa los datos una sola vez. CAUSA prepara las constancias. La entidad revisora podrá solicitar correcciones o aprobar el expediente. Después, registra cada SHA-256 en ME Hub Mainnet con el botón correspondiente e imprime el documento.</p></section>
<div class="demo-alert"><b>Entorno de validación:</b> utiliza datos de ejemplo. Tras la aprobación, CAUSA genera los PDF y calcula sus SHA-256. Pulsa «Guardar registro en blockchain» en cada certificado: CAUSA registra la huella en ME Hub Mainnet y guarda el PDF en Supabase. Después podrás imprimirlo. El QR permite verificar la integridad y el registro. Estas constancias no sustituyen permisos ni autorizaciones de una autoridad competente.</div>
<div class="flow-status" id="flow-status"></div><div class="correction-alert" id="correction-alert" hidden></div>
<form id="applicant-form" class="single-form">
<section class="demo-panel" id="business-panel"><div class="panel-heading"><span>01</span><div><h2>Datos del negocio</h2><p>Completa los datos del establecimiento y del solicitante.</p></div></div>
<div class="demo-form">
${field("businessName","Nombre comercial",state.business.businessName)}
<label class="demo-field"><span>Tipo de negocio *</span><select name="businessType"><option value="cafeteria" ${state.business.businessType==="cafeteria"?"selected":""}>Cafetería / restaurante</option><option value="tienda" ${state.business.businessType==="tienda"?"selected":""}>Tienda comercial</option><option value="oficina" ${state.business.businessType==="oficina"?"selected":""}>Oficina / servicios</option><option value="otro" ${state.business.businessType==="otro"?"selected":""}>Otra actividad</option></select></label>
${field("activity","Actividad específica",state.business.activity)}
${field("city","Ciudad / cantón",state.business.city)}
${field("address","Dirección del local",state.business.address)}
${field("owner","Responsable del trámite",state.business.owner)}
${field("area","Área aproximada (m²)",state.business.area,"number")}
${field("email","Correo de contacto (opcional)",state.business.email,"email",false)}
</div></section>
<section class="demo-panel"><div class="panel-heading"><span>02</span><div><h2>Datos y formatos para los certificados</h2><p>Registra los datos de respaldo del responsable y la ubicación. Los permisos del negocio se tramitan después de registrar el establecimiento.</p></div></div>
<div class="demo-form">
${field("ownerId","Identificación del responsable (referencia ficticia)",state.docs.ownerId)}
${field("addressProof","Comprobante de dirección (referencia)",state.docs.addressProof)}
<label class="demo-field wide"><span>Observaciones o datos adicionales</span><textarea name="notes" rows="3">${esc(state.docs.notes)}</textarea></label>

</div></section>
<section class="demo-panel"><div class="panel-heading"><span>03</span><div><h2>Distribución del local y señalética</h2><p>Selecciona las áreas que existen. Toca las celdas del plano para colocar o mover cada área.</p></div></div>
<div class="plan-editor"><label class="demo-field"><span>Área o elemento que vas a dibujar</span><select id="area-tool">${getBusinessAreas().map(a=>'<option>'+esc(a)+'</option>').join("")}<option value="__ERASE__">Borrar área</option></select></label><p class="plan-help">Toca y arrastra sobre los cuadritos para formar un rectángulo. En el celular, mantén presionado y desliza.</p><div id="area-grid" class="area-grid" aria-label="Plano cuadriculado interactivo"></div><div class="plan-legend"><span>🟦 Área seleccionada</span><span>🟩 Ruta de circulación sugerida</span><span>🟥 Señalética referencial</span></div><div class="plan-image-panel"><h3>Imagen de distribución y seguridad</h3><p>CAUSA propone ubicación de señales, extintor y botiquín según las áreas marcadas.</p><div id="plan-image"></div><button type="button" class="demo-btn primary" id="download-plan">Descargar imagen del plano (PNG)</button></div></div>
<label class="demo-field wide"><span>Describe entradas, flujo, adaptaciones o señalética requerida *</span><textarea name="planNotes" rows="3" required>${esc(state.planNotes)}</textarea></label><p class="plan-caution">Croquis ilustrativo de preparación. No es un plano técnico ni reemplaza la revisión profesional.</p></section>
<section class="demo-panel"><div class="panel-heading"><span>04</span><div><h2>Certificados y formatos generados</h2><p>CAUSA prepara las constancias con los datos ingresados. Tras la aprobación, registra cada constancia en ME Hub Mainnet y guarda el PDF en Supabase mediante el botón correspondiente.</p></div></div><div id="draft-certs" class="cert-grid"><p>Completa los campos obligatorios para generar la vista previa personalizada.</p></div></section>
<section class="demo-panel submission-panel"><div class="panel-heading"><span>05</span><div><h2>Enviar expediente</h2><p>La entidad revisora examinará los datos y podrá solicitar correcciones o aprobar el expediente.</p></div></div><div id="submission-message" class="demo-feedback"></div><label class="demo-consent"><input id="legal-accept" type="checkbox" required><span>He leído y acepto los <a href="/legal.html#terms" target="_blank" rel="noopener">Términos de uso</a> y he sido informado sobre el <a href="/legal.html#privacy" target="_blank" rel="noopener">tratamiento de datos</a>. En este entorno utilizaré únicamente datos de ejemplo.</span></label><button class="demo-btn primary full" id="send-case" type="button">Enviar expediente a entidad revisora</button><button class="demo-btn full" id="resend-case" type="button" hidden>Corregir y reenviar expediente</button><p id="notice" class="demo-feedback" aria-live="polite"></p></section>
<section class="demo-panel"><div class="panel-heading"><span>06</span><div><h2>Entidad revisora</h2><p>Panel de validación del expediente. La aprobación no sustituye la autorización de una autoridad competente.</p></div></div><div class="reviewer-note" id="reviewer-note">El expediente aparecerá aquí después de enviarlo.</div><div class="demo-actions" id="reviewer-actions"></div></section>
<section class="demo-panel" id="certificates-panel"><div class="panel-heading"><span>07</span><div><h2>Certificados y emisión</h2><p>Cuando la entidad revisora apruebe el expediente, cada certificado mostrará dos acciones: guardar su registro en blockchain e imprimirlo. El QR permitirá verificarlo.</p></div></div><div id="approved-certs" class="cert-grid"><p class="cert-placeholder">Los certificados aparecerán aquí cuando el expediente sea aprobado.</p></div></section>
</form>
<footer class="demo-footer">CAUSA · Gestión digital de expedientes · Verificación SHA-256 y ME Hub Mainnet · <a href="/legal.html">Legal y privacidad</a> · <a href="/admin.html">Administración de certificados</a></footer></div>`;
bind();drawGrid();updatePreview();renderStatus();renderReviewer();renderApproved().catch(e=>setNotice("Error al preparar certificados: "+e.message));
 mountLanguageSelector(document.querySelector(".demo-nav"));
}
function field(name,label,value,type="text",required=true){return '<label class="demo-field"><span>'+label+(required?' *':'')+'</span><input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';}
function bind(){
$("#applicant-form").addEventListener("submit",e=>e.preventDefault());
$("#applicant-form").addEventListener("change",e=>{
 if(e.target.name!=="businessType")return;
 state.business.businessType=e.target.value;
 state.planCells={};
 state.selectedAreas=[];
 const tool=$("#area-tool");
 tool.innerHTML=getBusinessAreas().map(a=>'<option>'+esc(a)+'</option>').join("")+'<option value="__ERASE__">Borrar área</option>';
 drawGrid();
 updatePreview();
 save();
});
$("#applicant-form").addEventListener("input",e=>{if(e.target.name){if(["businessName","businessType","activity","city","address","owner","area","email"].includes(e.target.name))state.business[e.target.name]=e.target.value;else if(["ownerId","addressProof","notes"].includes(e.target.name))state.docs[e.target.name]=e.target.value;else if(e.target.name==="planNotes")state.planNotes=e.target.value;save();updatePreview();renderStatus();}});

$("#send-case").addEventListener("click",()=>{readForm();if(!$("#legal-accept").checked){setNotice("Lee y acepta los términos y el aviso de privacidad antes de continuar.");$("#legal-accept").focus();return;}state.legalAcceptance={version:"0.1-draft",acceptedAt:new Date().toISOString(),demoOnly:true};if(!canSubmit()){setNotice("Completa los datos obligatorios, las referencias del responsable y la ubicación, selecciona al menos 2 áreas y describe la distribución.");document.querySelector("#business-panel").scrollIntoView({behavior:"smooth"});return;}if(state.stage==="corrections"){state.stage="resubmitted";}else state.stage="submitted";state.reviewNote="";save();renderStatus();renderReviewer();setNotice("Expediente enviado a la entidad revisora.");$("#reviewer-note").scrollIntoView({behavior:"smooth",block:"center"});});
$("#resend-case").addEventListener("click",()=>{$("#send-case").click();});
$("#area-tool").addEventListener("change",drawGrid);
}
function readForm(){const f=new FormData($("#applicant-form"));for(const k of ["businessName","businessType","activity","city","address","owner","area","email"])state.business[k]=f.get(k)||"";for(const k of ["ownerId","addressProof","notes"])state.docs[k]=f.get(k)||"";state.planNotes=f.get("planNotes")||"";}
let dragStart=null,dragCurrent=null,dragging=false;
function drawGrid(){
 const grid=$("#area-grid");if(!grid)return;grid.innerHTML="";
 for(let i=0;i<60;i++){
  const a=state.planCells[i],btn=document.createElement("button");btn.type="button";btn.dataset.cell=String(i);
  btn.className="area-cell"+(a?" occupied":"");btn.textContent=a?areaShort(a):"";btn.title=(a||"Celda libre")+" · celda "+(i+1);
  grid.appendChild(btn);
 }
 grid.onpointerdown=e=>{const cell=e.target.closest("[data-cell]");if(!cell)return;e.preventDefault();if(grid.setPointerCapture)grid.setPointerCapture(e.pointerId);dragStart=Number(cell.dataset.cell);dragCurrent=dragStart;dragging=true;paintRange();};
 grid.onpointermove=e=>{if(!dragging)return;const el=document.elementFromPoint(e.clientX,e.clientY),cell=el&&el.closest("[data-cell]");if(cell){dragCurrent=Number(cell.dataset.cell);paintRange();}};
 const finish=e=>{if(!dragging)return;const el=document.elementFromPoint(e.clientX,e.clientY),cell=el&&el.closest("[data-cell]");if(cell)dragCurrent=Number(cell.dataset.cell);applyRange();dragging=false;dragStart=null;dragCurrent=null;drawGrid();updatePlanImage();updatePreview();renderStatus();};
 grid.onpointerup=finish;grid.onpointercancel=()=>{dragging=false;dragStart=null;dragCurrent=null;paintRange();};
 $("#download-plan").onclick=downloadPlanImage;
 updatePlanImage();
}
function paintRange(){
 const grid=$("#area-grid");if(!grid)return;grid.querySelectorAll(".area-cell").forEach(el=>el.classList.remove("range-preview"));
 if(!dragging||dragStart===null||dragCurrent===null)return;
 const a=dragStart%10,b=Math.floor(dragStart/10),x=dragCurrent%10,y=Math.floor(dragCurrent/10);
 for(let row=Math.min(b,y);row<=Math.max(b,y);row++)for(let col=Math.min(a,x);col<=Math.max(a,x);col++){const el=grid.querySelector('[data-cell="'+(row*10+col)+'"]');if(el)el.classList.add("range-preview");}
}
function applyRange(){
 if(dragStart===null||dragCurrent===null)return;const tool=$("#area-tool").value;
 const x1=dragStart%10,y1=Math.floor(dragStart/10),x2=dragCurrent%10,y2=Math.floor(dragCurrent/10);
 for(let y=Math.min(y1,y2);y<=Math.max(y1,y2);y++)for(let x=Math.min(x1,x2);x<=Math.max(x1,x2);x++){const key=String(y*10+x);if(tool==="__ERASE__")delete state.planCells[key];else state.planCells[key]=tool;}
 state.selectedAreas=Array.from(new Set(Object.values(state.planCells)));save();
}
function planSvg(){
 const W=1000,H=760,ox=70,oy=105,cw=86,ch=62,gw=10*cw,gh=6*ch;
 const palette={"Cocina":"#fff0df","Baño":"#e8f2ff","Bodega":"#eee8fa","Caja / atención":"#fff4c9","Área de clientes":"#e4f4e9","Entrada":"#e1f4e9","Salida":"#d7f1e3","Extintor":"#ffe1df","Primeros auxilios":"#def3e7","Accesibilidad":"#e5eaff","Área de ventas":"#e2f1e9","Almacén":"#e6edf5","Puestos de trabajo":"#dce8fa","Sala de reuniones":"#e8e2f8","Recepción":"#dce8fa","Archivo":"#e6edf5","Área principal":"#e2f1e8","Almacenamiento":"#e6edf5","Atención":"#dce8fa"};
 const cells=state.planCells||{},centers={};Object.entries(cells).forEach(([k,a])=>{if(!centers[a])centers[a]=[];const n=+k;centers[a].push({x:n%10,y:Math.floor(n/10)});});
 const center=a=>{const arr=centers[a]||[];if(!arr.length)return null;return{x:ox+(arr.reduce((s,p)=>s+p.x+.5,0)/arr.length)*cw,y:oy+(arr.reduce((s,p)=>s+p.y+.5,0)/arr.length)*ch};};
 let s='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><defs><marker id="localiaArrow" markerWidth="12" markerHeight="12" refX="9" refY="6" orient="auto"><path d="M0 1 L0 11 L10 6 z" fill="#15845b"/></marker></defs><rect width="100%" height="100%" fill="#f7f9fc"/><text x="55" y="40" font-family="Arial" font-size="27" font-weight="800" fill="#183654">CAUSA · PLANO ARQUITECTÓNICO</text><text x="55" y="69" font-family="Arial" font-size="16" fill="#6c7d92">Distribución personalizada del establecimiento</text>';
 // Draw area blocks as room surfaces, not as a visible spreadsheet grid.
 for(let i=0;i<60;i++){const x=i%10,y=Math.floor(i/10),a=cells[i];if(a)s+='<rect x="'+(ox+x*cw+2)+'" y="'+(oy+y*ch+2)+'" width="'+(cw-4)+'" height="'+(ch-4)+'" rx="2" fill="'+(palette[a]||"#f4f7fa")+'"/>';}
 // Interior walls between different named areas and the outside wall.
 for(let i=0;i<60;i++){const x=i%10,y=Math.floor(i/10),a=cells[i]||"";if(x<9){const b=cells[i+1]||"";if(a&&b&&a!==b)s+='<path d="M'+(ox+(x+1)*cw)+' '+(oy+y*ch)+' v'+ch+'" stroke="#263f59" stroke-width="7"/>';}if(y<5){const b=cells[i+10]||"";if(a&&b&&a!==b)s+='<path d="M'+(ox+x*cw)+' '+(oy+(y+1)*ch)+' h'+cw+'" stroke="#263f59" stroke-width="7"/>';}}
 s+='<rect x="'+ox+'" y="'+oy+'" width="'+gw+'" height="'+gh+'" fill="none" stroke="#183654" stroke-width="14"/>';
 // Room labels and architectural fixtures.
 Object.keys(centers).forEach(a=>{const p=center(a);if(!p)return;s+='<text x="'+p.x+'" y="'+(p.y-20)+'" text-anchor="middle" font-family="Arial" font-size="15" font-weight="800" fill="#29445e" stroke="#fff" stroke-width="5" paint-order="stroke">'+svgEsc(areaShort(a))+'</text>';});
 function fixture(a,shape){const p=center(a);if(!p)return "";const x=p.x,y=p.y+7;const st=' stroke="#8b9caf" stroke-width="3" fill="#fff" ';if(shape==="kitchen")return '<g'+st+'><rect x="'+(x-31)+'" y="'+(y-13)+'" width="62" height="28" rx="3"/><path d="M'+(x-15)+' '+(y-13)+' v28 M'+x+' '+(y-13)+' v28 M'+(x+15)+' '+(y-13)+' v28"/></g>';if(shape==="bath")return '<g'+st+'><rect x="'+(x-27)+'" y="'+(y-23)+'" width="23" height="18" rx="3"/><ellipse cx="'+(x+10)+'" cy="'+(y+8)+'" rx="17" ry="21"/><ellipse cx="'+(x+10)+'" cy="'+(y+8)+'" rx="9" ry="12" fill="#e8f2ff"/></g>';if(shape==="cash")return '<g'+st+'><rect x="'+(x-34)+'" y="'+(y-15)+'" width="68" height="30" rx="4"/><path d="M'+(x-22)+' '+(y-4)+' h44"/></g>';if(shape==="storage")return '<g'+st+'><rect x="'+(x-30)+'" y="'+(y-20)+'" width="60" height="40"/><path d="M'+(x-30)+' '+y+' h60 M'+(x-10)+' '+(y-20)+' v40 M'+(x+10)+' '+(y-20)+' v40"/></g>';if(shape==="clients")return '<g'+st+'><rect x="'+(x-24)+'" y="'+(y-10)+'" width="48" height="20" rx="4"/><circle cx="'+(x-25)+'" cy="'+(y-18)+'" r="7"/><circle cx="'+(x+25)+'" cy="'+(y-18)+'" r="7"/><circle cx="'+(x-25)+'" cy="'+(y+18)+'" r="7"/><circle cx="'+(x+25)+'" cy="'+(y+18)+'" r="7"/></g>';return "";}
 s+=fixture("Cocina","kitchen")+fixture("Baño","bath")+fixture("Caja / atención","cash")+fixture("Bodega","storage")+fixture("Área de clientes","clients");
 function marker(a,label,color){const p=center(a);if(!p)return "";return '<g><circle cx="'+p.x+'" cy="'+p.y+'" r="24" fill="'+color+'" stroke="#fff" stroke-width="4"/><text x="'+p.x+'" y="'+(p.y+5)+'" text-anchor="middle" font-family="Arial" font-size="13" font-weight="900" fill="#fff">'+label+'</text></g>';}
 // Mark exit and entrance at the corresponding user-selected areas.
 const ent=center("Entrada")||{x:ox+gw-cw/2,y:oy+gh-ch/2},out=center("Salida")||ent;
 s+='<path d="M'+(ent.x-32)+' '+(oy+gh)+' h64" stroke="#fff" stroke-width="15"/><path d="M'+(ent.x-32)+' '+(oy+gh)+' h64" stroke="#183654" stroke-width="5"/><text x="'+ent.x+'" y="'+(oy+gh+27)+'" text-anchor="middle" font-family="Arial" font-size="16" font-weight="800" fill="#183654">ENTRADA</text>';
 s+='<path d="M'+(ox+cw/2)+' '+(oy+gh-ch/2)+' L'+(ox+cw/2)+' '+(oy+gh-18)+' L'+out.x+' '+(oy+gh-18)+' L'+out.x+' '+out.y+'" fill="none" stroke="#15845b" stroke-width="7" stroke-dasharray="13 9" marker-end="url(#localiaArrow)"/>';
 s+=marker("Salida","SAL","#15845b");s+=marker("Extintor","EXT","#d83232");s+=marker("Primeros auxilios","PA","#15845b");if(center("Accesibilidad")||center("Baño"))s+=marker("Accesibilidad","ACC","#4268c9");
 s+='<rect x="55" y="535" width="890" height="165" rx="14" fill="#fff" stroke="#d9e2ec" stroke-width="2"/><text x="80" y="570" font-family="Arial" font-size="20" font-weight="800" fill="#183654">LEYENDA DE SEGURIDAD</text><g font-family="Arial" font-size="16" fill="#304963"><circle cx="95" cy="607" r="16" fill="#15845b"/><text x="95" y="612" text-anchor="middle" fill="#fff" font-weight="800">SAL</text><text x="125" y="613">Salida / evacuación</text><circle cx="95" cy="650" r="16" fill="#d83232"/><text x="95" y="655" text-anchor="middle" fill="#fff" font-weight="800">EXT</text><text x="125" y="656">Extintor propuesto</text><circle cx="390" cy="607" r="16" fill="#15845b"/><text x="390" y="612" text-anchor="middle" fill="#fff" font-weight="800">PA</text><text x="420" y="613">Botiquín / primeros auxilios</text><circle cx="390" cy="650" r="16" fill="#4268c9"/><text x="390" y="655" text-anchor="middle" fill="#fff" font-weight="800">ACC</text><text x="420" y="656">Accesibilidad</text><path d="M730 607 h75" stroke="#15845b" stroke-width="6" stroke-dasharray="12 8" marker-end="url(#localiaArrow)"/><text x="730" y="638">Ruta sugerida</text></g><text x="80" y="682" font-family="Arial" font-size="13" fill="#7b899b">Esquema de referencia · verificar recorridos y equipos con un técnico competente.</text></svg>';
 return s;
}
function svgEsc(v){return String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
function updatePlanImage(){const target=$("#plan-image");if(!target)return;const svg=planSvg();const uri="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);target.innerHTML='<img class="plan-generated-image" alt="Croquis generado con áreas y señalética propuesta" src="'+uri+'">';}
async function downloadPlanImage(){const svg=planSvg(),blob=new Blob([svg],{type:"image/svg+xml"}),url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{const canvas=document.createElement("canvas");canvas.width=900;canvas.height=590;canvas.getContext("2d").drawImage(img,0,0);URL.revokeObjectURL(url);canvas.toBlob(png=>{const a=document.createElement("a");a.href=URL.createObjectURL(png);a.download="CAUSA-croquis-senaletica.png";a.click();URL.revokeObjectURL(a.href);},"image/png");};img.onerror=()=>{URL.revokeObjectURL(url);setNotice("No se pudo exportar el plano; puedes guardar la imagen mostrada.");};img.src=url;
}
function areaShort(a){return ({ "Cocina":"COC","Baño":"BAÑ","Bodega":"BOD","Caja / atención":"CAJ","Área de clientes":"CLI","Entrada":"ENT","Salida":"SAL","Extintor":"EXT","Primeros auxilios":"PA","Accesibilidad":"ACC","Área de ventas":"VEN","Almacén":"ALM","Puestos de trabajo":"TRA","Sala de reuniones":"REU","Recepción":"REC","Archivo":"ARC","Área principal":"PRI","Almacenamiento":"ALM","Atención":"ATE"})[a]||a.slice(0,3).toUpperCase();}
function renderStatus(){const labels=["Borrador","Enviada","Correcciones","Reenviada","Aprobada"];const idx=({draft:0,submitted:1,corrections:2,resubmitted:3,approved:4})[state.stage]||0;$("#flow-status").innerHTML=labels.map((x,i)=>'<span class="flow-pill '+(i<=idx?"active":"")+'">'+(i+1)+" · "+x+"</span>").join("");$("#send-case").disabled=!canSubmit()||["submitted","resubmitted","approved"].includes(state.stage);$("#resend-case").hidden=state.stage!=="corrections";$("#submission-message").textContent=state.stage==="submitted"?"En revisión por la entidad revisora.":state.stage==="resubmitted"?"Correcciones enviadas. El expediente vuelve a revisión y espera la decisión de la entidad.":state.stage==="corrections"?"OBSERVACIÓN DE LA ENTIDAD: "+(state.correction||"Revisa la información señalada.")+" Corrige los campos o referencias y pulsa “Corregir y reenviar expediente”.":state.stage==="approved"?"Expediente aprobado. Las constancias estarán disponibles abajo.":canSubmit()?"Expediente listo. Revisa los borradores y envíalo.":"Completa los campos obligatorios para habilitar el envío.";const alert=$("#correction-alert");if(alert){alert.hidden=state.stage!=="corrections";alert.innerHTML=state.stage==="corrections"?'<strong>La entidad solicita una corrección</strong><p>'+esc(state.correction||"Revisa la información observada.")+'</p><span>Corrige los datos del expediente y luego pulsa “Corregir y reenviar expediente”. Tu solicitud volverá a la entidad y quedará pendiente de aprobación.</span>':"";}}
function updatePreview(){const target=$("#draft-certs");if(!target)return;if(!validBusiness()){target.innerHTML='<p class="cert-placeholder">Completa nombre, actividad, ciudad, dirección, responsable y área para ver los formatos personalizados.</p>';return;}target.innerHTML=certTypes.map(t=>'<article class="certificate-card draft"><div class="cert-head"><div class="cert-brand">CAUSA<small>BORRADOR DE CONSTANCIA</small></div><div class="cert-stamp">BORRADOR<br>NO APROBADO</div></div><h3 class="cert-title">'+esc(t.title)+'</h3><p class="cert-notice">Vista previa generada con los datos ingresados. No es válido como permiso ni certificado oficial.</p><div class="cert-fields">'+certFields(t)+'</div><div class="draft-mark">VISTA PREVIA · AÚN NO ENVIADO</div></article>').join("");}
function certFields(t){const b=state.business,d=state.docs;return '<div><small>Negocio</small><b>'+esc(b.businessName)+'</b></div><div><small>Actividad</small><b>'+esc(b.activity)+'</b></div><div><small>Responsable</small><b>'+esc(b.owner)+'</b></div><div><small>Ciudad / dirección</small><b>'+esc(b.city)+' · '+esc(b.address)+'</b></div><div><small>Área</small><b>'+esc(b.area)+' m²</b></div><div><small>Datos / referencia</small><b>'+esc(t.key==="municipal"?d.registration:t.key==="safety"?Object.values(state.planCells).join(", "):d.ownerId+" · "+d.addressProof)+'</b></div><div><small>Alcance</small><b>'+esc(t.scope)+'</b></div>';}
function renderReviewer(){const n=$("#reviewer-note"),actions=$("#reviewer-actions");if(!n||!actions)return;if(!["submitted","resubmitted","corrections"].includes(state.stage)){n.textContent=state.stage==="approved"?"Entidad revisora: expediente aprobado.": "El expediente aparecerá aquí después de enviarlo.";actions.innerHTML="";return;}n.innerHTML='<div class="review-record"><b>Expediente de revisión</b><p>Negocio: '+esc(state.business.businessName)+' · Responsable: '+esc(state.business.owner)+'</p><p>Formatos recibidos: '+certTypes.length+' · Áreas: '+esc(Object.values(state.planCells).join(", ")||state.selectedAreas.join(", "))+'</p><p>Documentación: '+esc(state.docs.registration)+', '+esc(state.docs.ownerId)+', '+esc(state.docs.addressProof)+'</p></div>'+(["corrections","resubmitted"].includes(state.stage)&&state.correction?'<div class="correction-note"><b>Observación / última corrección:</b> '+esc(state.correction)+'</div>':"");actions.innerHTML='<label class="demo-field correction-entry"><span>Observación para el solicitante</span><textarea id="demo-correction-note" rows="3" placeholder="Ej.: falta la referencia del documento de uso del local."></textarea></label><button class="demo-btn" id="demo-correction">Solicitar corrección</button><button class="demo-btn primary" id="demo-approve">Aprobar expediente</button>';$("#demo-correction").addEventListener("click",()=>{const note=$("#demo-correction-note").value.trim();if(!note){setNotice("Escribe qué dato o documento debe corregir el solicitante.");$("#demo-correction-note").focus();return;}state.stage="corrections";state.correction=note;save();renderStatus();renderReviewer();setNotice("Observación enviada al solicitante. El expediente no está aprobado.");$("#correction-alert").scrollIntoView({behavior:"smooth",block:"start"});});$("#demo-approve").addEventListener("click",async()=>{
 const {data:sessionData,error:sessionError}=await supabase?.auth.getSession()||{};
 if(sessionError||!sessionData?.session){
  setNotice("Para registrar automáticamente los dos certificados en ME Hub Mainnet, inicia sesión primero en /admin.html con la cuenta administradora de CAUSA y vuelve a aprobar el expediente.");
  return;
 }
 state.stage="approved";state.reviewedAt=new Date().toISOString();save();renderStatus();renderReviewer();
 try{
  await renderApproved();
  for(const type of certTypes){
   await issueDemoCertificate(type,type.key);
   if(!state.pendingIssues[type.key]&&!state.issued[type.key]) throw new Error("No se pudo preparar "+type.title+". Revisa el estado antes de continuar.");
  }
  setNotice("Las constancias están preparadas. En cada una, pulsa «Guardar registro en blockchain» para registrar su SHA-256 en ME Hub Mainnet y guardar el PDF en Supabase. Después podrás imprimirla.");
 }catch(e){setNotice("Aprobación guardada. Registro blockchain pendiente: "+(e.message||"Error desconocido")+". El certificado pendiente conserva su ID para reintentar sin duplicar.");}
 $("#approved-certs").scrollIntoView({behavior:"smooth",block:"start"});
});}
function randomCertificateId(){return "CAUSA-CERT-"+Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,"0")).join("");}
function bytesToBase64(bytes){let binary="";for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);}
async function hashPdf(bytes){const digest=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");}
function pdfSafeText(value){return String(value??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\xFF]/g," ");}
function drawPdfText(page,text,options){return page.drawText(pdfSafeText(text),options);}
function drawWrapped(page,text,x,y,font,size,maxWidth,color){const words=pdfSafeText(text||"—").split(/\s+/);let lines=[],line="";for(const word of words){const next=line?line+" "+word:word;if(font.widthOfTextAtSize(next,size)>maxWidth&&line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);for(const l of lines){drawPdfText(page,l,{x,y,font,size,color});y-=size+5;}return y;}
async function createCertificatePdf(type,certificateData){
 const pdf=await PDFDocument.create(),page=pdf.addPage([595.28,841.89]),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 page.drawRectangle({x:0,y:700,width:595.28,height:141.89,color:rgb(0.04,0.12,0.23)});
 drawPdfText(page,"CAUSA",{x:42,y:786,size:27,font:bold,color:rgb(1,1,1)});
 drawPdfText(page,getLanguage()==="en"?"CAUSA DIGITAL CERTIFICATE":"CONSTANCIA DIGITAL CAUSA",{x:42,y:759,size:10,font:bold,color:rgb(0.72,0.84,1)});
 drawPdfText(page,getLanguage()==="en"?"APPLICATION REVIEW RECORDED":"REVISIÓN DEL EXPEDIENTE REGISTRADA",{x:42,y:731,size:10,font:bold,color:rgb(1,0.82,0.54)});
 drawPdfText(page,getLanguage()==="en"?(type.key==="safety"?"Safety and signage certificate":"Sanitary and activity review certificate"):type.title,{x:42,y:666,size:17,font:bold,color:rgb(0.07,0.18,0.31),maxWidth:510});
 drawPdfText(page,getLanguage()==="en"?"Certificate issued in a technical validation environment. It does not replace permits or authorizations from the competent authority.":"Constancia emitida en entorno de validación técnica. No sustituye permisos ni autorizaciones de la autoridad competente.",{x:42,y:642,size:9,font,color:rgb(0.65,0.25,0.16)});
 let y=604;const fields=getLanguage()==="en"?[["BUSINESS",certificateData.businessName],["ACTIVITY",certificateData.activity],["RESPONSIBLE PERSON",certificateData.owner],["CITY",certificateData.city],["ADDRESS",certificateData.address],["DECLARED AREA",certificateData.area+" m²"],["DECLARED REFERENCES",certificateData.references],["NOTES",certificateData.notes]]:[["Establecimiento",certificateData.businessName],["Actividad",certificateData.activity],["Responsable",certificateData.owner],["Ciudad",certificateData.city],["Dirección",certificateData.address],["Área declarada",certificateData.area+" m²"],["Referencias declaradas",certificateData.references],["Observaciones",certificateData.notes]];
 for(const [label,value] of fields){drawPdfText(page,label.toUpperCase(),{x:42,y,size:8,font:bold,color:rgb(0.42,0.5,0.6)});y-=15;y=drawWrapped(page,value,42,y,font,11,350,rgb(0.12,0.2,0.3))-15;}
 const qrData=await QRCode.toDataURL(createCertificateVerificationUrl(certificateData.certificateId),{width:300,margin:1,errorCorrectionLevel:"M"});
 const qrBase64=qrData.slice(qrData.indexOf(",")+1),qrBinary=atob(qrBase64),qrBytes=new Uint8Array(qrBinary.length);for(let i=0;i<qrBinary.length;i++)qrBytes[i]=qrBinary.charCodeAt(i);const qr=await pdf.embedPng(qrBytes);
 page.drawImage(qr,{x:410,y:220,width:135,height:135});
 drawPdfText(page,getLanguage()==="en"?"SCAN TO":"ESCANEA PARA",{x:422,y:205,size:8,font:bold,color:rgb(0.1,0.2,0.3)});
 drawPdfText(page,getLanguage()==="en"?"VERIFY":"VERIFICAR",{x:433,y:192,size:8,font:bold,color:rgb(0.1,0.2,0.3)});
 drawPdfText(page,"ID: "+certificateData.certificateId,{x:42,y:125,size:8,font,color:rgb(0.35,0.42,0.52)});
 drawPdfText(page,getLanguage()==="en"?"The SHA-256 fingerprint and blockchain status can be checked by scanning the QR code.":"La huella SHA-256 y el estado blockchain se consultan al escanear el QR.",{x:42,y:108,size:8,font,color:rgb(0.35,0.42,0.52)});
 page.drawRectangle({x:30,y:40,width:535,height:42,borderColor:rgb(0.78,0.28,0.22),borderWidth:1});
 drawPdfText(page,getLanguage()==="en"?"VALIDATION CERTIFICATE · NOT AN OFFICIAL AUTHORIZATION":"CONSTANCIA DE VALIDACIÓN · NO SUSTITUYE AUTORIZACIONES OFICIALES",{x:47,y:57,size:9,font:bold,color:rgb(0.65,0.2,0.16)});
 return new Uint8Array(await pdf.save());
}
async function savePendingIssue(id){
 const pending=state.pendingIssues[id];if(!pending)throw new Error("No existe un certificado pendiente.");
 if(!supabase)throw new Error("Supabase no está conectado en esta app.");
 setNotice("Registrando el SHA-256 en el contrato de ME Hub Mainnet y guardando el PDF en Supabase…");
 const {data,error}=await supabase.functions.invoke("register-certificate",{body:{
  certificateId:pending.certificateId,
  documentHash:pending.documentHash,
  certificatePdfBase64:pending.pdfBase64,
  certificateData:pending.certificateData
 }});
 if(error){
  let message=error.message||"No se pudo guardar el certificado en Supabase.";
  try{const response=error.context;if(response&&typeof response.clone==="function"){const detail=await response.clone().json();if(detail?.error)message=detail.error;else if(response.status)message+=" (HTTP "+response.status+")";}}catch{}
  throw new Error(message);
 }
 if(!data?.stored)throw new Error(data?.error||"Supabase no confirmó el almacenamiento del certificado.");
 state.issued[id]={certificateId:pending.certificateId,documentHash:pending.documentHash,pdfBase64:pending.pdfBase64,certificateData:pending.certificateData,stored:true,storagePath:data.storagePath};
 delete state.pendingIssues[id];save();
 setNotice("Confirmado: SHA-256 registrado en ME Hub Mainnet y PDF guardado en Supabase. Ya puedes imprimirlo; el QR permite verificarlo.");
}

function downloadPdfBase64(pdfBase64,certificateId){
 const binary=atob(pdfBase64),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const blob=new Blob([bytes],{type:"application/pdf"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="CAUSA-"+certificateId+".pdf";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

async function issueDemoCertificate(type,id){
 const card=document.querySelector('[data-issue-card="'+id+'"]'),status=card?.querySelector(".issue-status"),button=card?.querySelector("[data-generate-pdf]");
 const setCardStatus=m=>{if(status)status.textContent=m;};
 if(state.issued[id]){setCardStatus("El PDF ya está registrado en Supabase.");return;}
 if(state.pendingIssues[id]){setCardStatus("El PDF ya está generado. CAUSA continuará con el registro y almacenamiento automático.");return;}
 if(button)button.disabled=true;
 try{
  const certificateId=randomCertificateId(),approvedAt=state.reviewedAt||new Date().toISOString();
  const certificateData={certificateId,certificateType:type.title,businessName:state.business.businessName,activity:state.business.activity,owner:state.business.owner,city:state.business.city,address:state.business.address,area:state.business.area,references:[state.docs.registration,state.docs.ownerId,state.docs.addressProof].filter(Boolean).join(" | "),notes:state.docs.notes||state.planNotes,issuer:"CAUSA · Plataforma de gestión documental",status:"DEMO_APPROVED",approvedAt,approvalMode:"demo"};
  const pdfBytes=await createCertificatePdf(type,certificateData),documentHash=await hashPdf(pdfBytes);
  state.pendingIssues[id]={certificateId,documentHash,pdfBase64:bytesToBase64(pdfBytes),certificateData};
  save();
  setNotice("PDF generado. CAUSA continuará automáticamente con el registro blockchain y el almacenamiento en Supabase.");
  await renderApproved();
 }catch(e){
  setCardStatus("No se pudo generar el PDF: "+(e.message||"Error desconocido."));
  if(button)button.disabled=false;
 }
}

async function storeDemoCertificate(id){
 const card=document.querySelector('[data-issue-card="'+id+'"]'),status=card?.querySelector(".issue-status"),button=card?.querySelector("[data-save-supabase]");
 if(!state.pendingIssues[id]){if(status)status.textContent="Primero genera el PDF.";return;}
 if(button){button.disabled=true;button.textContent="Registrando en ME Hub Mainnet…";}
 try{
  await savePendingIssue(id);
  await renderApproved();
 }catch(e){
  if(status)status.textContent="No se confirmó el registro en ME Hub Mainnet: "+(e.message||"Error desconocido")+". Puedes reintentar sin generar otro certificado.";
  if(button){button.disabled=false;button.textContent="Reintentar registro en blockchain";}
 }
}

function printDemoCertificate(id){
 const item=state.issued[id];
 if(!item?.pdfBase64){setNotice("Primero registra el certificado en ME Hub Mainnet. Después podrás imprimirlo.");return;}
 try{
  const binary=atob(item.pdfBase64),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const opened=window.open(url,"_blank");
  if(!opened){URL.revokeObjectURL(url);setNotice("El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para abrir el PDF.");return;}
  setTimeout(()=>URL.revokeObjectURL(url),120000);
  setNotice("PDF abierto. Usa la opción Imprimir del visor para imprimir la constancia.");
 }catch(error){setNotice("No se pudo abrir el PDF para imprimir: "+(error.message||"Error desconocido"));}
}

async function renderApproved(){
 const target=$("#approved-certs");if(!target)return;target.replaceChildren();if(state.stage!=="approved"){target.innerHTML='<p class="cert-placeholder">El expediente aún no está aprobado por la entidad revisora. Cuando se apruebe, aquí aparecerán las constancias.</p>';return;}
 for(const t of certTypes){
  const id=t.key,issued=state.issued?.[id],pending=state.pendingIssues?.[id],card=document.createElement("article");card.className="certificate-card approved";card.dataset.issueCard=id;
  const title=t.title;
  const qrPreview=issued?await QRCode.toDataURL(createCertificateVerificationUrl(issued.certificateId),{width:180,margin:1}):"";
  const statusText=issued?"PDF guardado en Supabase.":pending?"Registro y almacenamiento pendientes.":"La entidad debe aprobar el expediente para iniciar la emisión automática.";
  let actions="";
  if(issued){
   actions='<button type="button" class="demo-btn primary" disabled>Registro guardado en blockchain</button><button type="button" class="demo-btn" data-print-pdf>Imprimir</button>';
  }else if(pending){
   actions='<button type="button" class="demo-btn primary" data-save-supabase>Guardar registro en blockchain</button><button type="button" class="demo-btn" data-print-pdf disabled>Imprimir</button>';
  }else{
   actions='<button type="button" class="demo-btn primary" disabled>Preparando certificado…</button><button type="button" class="demo-btn" data-print-pdf disabled>Imprimir</button>';
  }
  card.innerHTML='<div class="cert-head"><div class="cert-brand">CAUSA<small>CONSTANCIA DIGITAL CAUSA</small></div><div class="cert-stamp approved-stamp">APROBADO<br>EXPEDIENTE REVISADO</div></div><h3 class="cert-title">'+esc(title)+'</h3><p class="cert-notice">Constancia del entorno de validación. No sustituye permisos ni autorizaciones emitidos por la autoridad competente.</p><div class="cert-fields">'+certFields(t)+'</div>'+(issued?'<div class="issued-proof"><img alt="QR de verificación del certificado" src="'+qrPreview+'"><div><small>SHA-256</small><code>'+issued.documentHash+'</code><small>PDF guardado en Supabase</small></div></div>':'')+'<p class="issue-status" aria-live="polite">'+statusText+'</p><div class="cert-actions">'+actions+'</div>';
  target.appendChild(card);
  const store=card.querySelector("[data-save-supabase]");
  if(store&&!store.disabled)store.addEventListener("click",()=>storeDemoCertificate(id));
  const print=card.querySelector("[data-print-pdf]");
  if(print&&!print.disabled)print.addEventListener("click",()=>printDemoCertificate(id));
 }
}
window.addEventListener("afterprint",()=>document.querySelectorAll(".certificate-card").forEach(c=>c.removeAttribute("data-print-selected")));
render();
mountLanguageSelector(document.querySelector(".demo-nav"));