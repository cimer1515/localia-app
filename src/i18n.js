const en={
"GESTIÓN DIGITAL DE CERTIFICADOS":"DIGITAL CERTIFICATE MANAGEMENT","UNA SOLA PANTALLA":"ONE SIMPLE WORKFLOW","Expediente":"Application","Certificados y PDF":"Certificates & PDF","GESTIÓN DIGITAL DE EXPEDIENTES":"DIGITAL APPLICATION MANAGEMENT","Completa tu negocio,":"Complete your business,","revisa y envía.":"review and submit.","Datos del negocio":"Business details","Completa los datos del establecimiento y del solicitante.":"Enter the business and applicant details.","Nombre comercial":"Business name","Tipo de negocio *":"Business type *","Cafetería / restaurante":"Café / restaurant","Tienda comercial":"Retail shop","Oficina / servicios":"Office / services","Otra actividad":"Other activity","Actividad específica":"Specific activity","Ciudad / cantón":"City / county","Dirección del local":"Business address","Responsable del trámite":"Applicant / responsible person","Área aproximada (m²)":"Approximate area (m²)","Correo de contacto (opcional)":"Contact email (optional)","Datos y formatos para los certificados":"Certificate details and supporting information","Registra los datos de respaldo del responsable y la ubicación. Los permisos del negocio se tramitan después de registrar el establecimiento.":"Enter supporting references for the responsible person and location. Business permits are handled after the establishment is registered.","Identificación del responsable (referencia ficticia)":"Applicant ID reference (demo data)","Comprobante de dirección (referencia)":"Address proof reference","Observaciones o datos adicionales":"Additional notes","Distribución del local y señalética":"Business layout and signage","Selecciona las áreas que existen. Toca las celdas del plano para colocar o mover cada área.":"Select the areas in your premises. Tap and drag on the grid to place or move each area.","Área o elemento que vas a dibujar":"Area or item to draw","Borrar área":"Erase area","Toca y arrastra sobre los cuadritos para formar un rectángulo. En el celular, mantén presionado y desliza.":"Tap and drag across the grid to create a rectangle. On mobile, press and slide.","Imagen de distribución y seguridad":"Layout and safety image","Descargar imagen del plano (PNG)":"Download layout image (PNG)","Describe entradas, flujo, adaptaciones o señalética requerida *":"Describe entrances, circulation, accessibility or required signage *","Croquis ilustrativo de preparación. No es un plano técnico ni reemplaza la revisión profesional.":"Illustrative layout only. It is not a technical plan or a substitute for professional review.","Certificados y formatos generados":"Generated certificates and forms","Enviar expediente":"Submit application","La entidad revisora examinará los datos y podrá solicitar correcciones o aprobar el expediente.":"The reviewer will examine the information and may request corrections or approve the application.","He leído y acepto los":"I have read and accept the","Términos de uso":"Terms of Use","y he sido informado sobre el":"and have been informed about","tratamiento de datos":"data processing","Enviar expediente a entidad revisora":"Submit to reviewer","Corregir y reenviar expediente":"Correct and resubmit application","Estado de revisión":"Review status","Certificados y emisión":"Certificates and issuance","Legal y privacidad":"Legal & privacy","Administración de certificados":"Certificate administration","Borrador":"Draft","Enviada":"Submitted","Correcciones":"Corrections","Reenviada":"Resubmitted","Aprobada":"Approved","Rechazada":"Rejected","Expediente listo. Revisa los borradores y envíalo.":"Application ready. Review the drafts and submit.","Completa los campos obligatorios para habilitar el envío.":"Complete the required fields to enable submission.","En revisión por la entidad revisora.":"Under review by the reviewer.",
"Expediente enviado. La entidad revisora recibió un correo seguro.":"Application submitted. The reviewer received a secure email.",
"La entidad revisora rechazó el expediente. Revisa las observaciones recibidas.":"The reviewer rejected the application. Review the notes received.",
"Expediente aprobado. Preparando certificados.":"Application approved. Preparing certificates.",
"Certificados registrados en blockchain y disponibles para imprimir.":"Certificates registered on blockchain and ready to print.","Expediente aprobado. Las constancias estarán disponibles abajo.":"Application approved. Certificates will appear below.","El expediente aparecerá aquí después de enviarlo.":"Your application status will appear here after submission.","El expediente aún no está aprobado por la entidad revisora. Cuando se apruebe, aquí aparecerán las constancias.":"The application has not yet been approved. Certificates will appear here after approval."
};
const originals=new WeakMap();
let languageObserver=null;
Object.assign(en,{
"GESTIÓN DIGITAL DE CERTIFICADOS":"DIGITAL CERTIFICATE MANAGEMENT",
"GESTIÓN DIGITAL DE EXPEDIENTES":"DIGITAL APPLICATION MANAGEMENT",
"Expediente":"Application","Certificados y PDF":"Certificates & PDF",
"Constancia digital CAUSA":"CAUSA digital certificate",
"CONSTANCIA DIGITAL CAUSA":"CAUSA DIGITAL CERTIFICATE",
"BORRADOR DE CONSTANCIA":"DRAFT CERTIFICATE",
"BORRADOR":"DRAFT","NO APROBADO":"NOT APPROVED",
"APROBADO":"APPROVED","EXPEDIENTE REVISADO":"APPLICATION REVIEWED",
"Vista previa generada con los datos ingresados. No es válido como permiso ni certificado oficial.":"Preview generated from the information entered. It is not an official permit or certificate.",
"Completa nombre, actividad, ciudad, dirección, responsable y área para ver los formatos personalizados.":"Enter the business name, activity, city, address, responsible person and area to preview the forms.",
"Expediente aprobado. Las constancias estarán disponibles abajo.":"Application approved. Certificates will appear below.",
"Correcciones enviadas. El expediente vuelve a revisión y espera la decisión de la entidad.":"Corrections submitted. The application is back under review.",
"OBSERVACIÓN DE LA ENTIDAD:":"REVIEWER NOTE:",
"Corrige los datos del expediente y luego pulsa “Corregir y reenviar expediente”.":"Correct the application details and select “Correct and resubmit”.",
"Expediente listo. Revisa los borradores y envíalo.":"Application ready. Review the drafts and submit.",
"Completa los campos obligatorios para habilitar el envío.":"Complete required fields to enable submission.",
"Constancia de seguridad y señalética":"Safety and signage certificate",
"Constancia de revisión sanitaria y actividad":"Sanitary and activity review certificate",
"Imprimir":"Print","Descargar / imprimir PDF":"Download / print PDF",
"PDF guardado en Supabase y registro blockchain confirmado.":"PDF saved in Supabase and blockchain registration confirmed.",
"Registro y almacenamiento pendientes.":"Registration and storage pending.",
"Preparando certificado…":"Preparing certificate…",
"Escanea para verificar":"Scan to verify",
"El expediente aparecerá aquí después de enviarlo.":"Your application status will appear here after submission."
});

Object.assign(en,{
"UNA SOLA PANTALLA":"ONE SIMPLE WORKFLOW","UNA SOLA PANTALLA":"ONE SIMPLE WORKFLOW",
"GESTIÓN DIGITAL DE EXPEDIENTES":"DIGITAL APPLICATION MANAGEMENT","Expediente listo. Revisa los borradores y envíalo.":"Application ready. Review the drafts and submit.",
"Completa los campos obligatorios para habilitar el envío.":"Complete required fields to enable submission.",
"El expediente aún no está aprobado por la entidad revisora. Cuando se apruebe, aquí aparecerán las constancias.":"Your application is not approved yet. Certificates will appear here after approval.",
"El QR permite verificar la integridad y el registro.":"The QR code verifies document integrity and its blockchain record.",
"Entorno de validación:":"Demo validation environment:","utiliza datos de ejemplo.":"use sample data.",
"Completa los datos una sola vez.":"Enter your information once.","Distribución del local y señalética":"Premises layout and signage",
"Datos del negocio":"Business details","Certificados y emisión":"Certificates and issuance",
"Expediente enviado a la entidad revisora.":"Application submitted to the reviewer.",
"Lee y acepta los términos y el aviso de privacidad antes de continuar.":"Please accept the Terms of Use and Privacy Notice before continuing.",
"Completa los datos obligatorios, un correo de contacto válido, las referencias y al menos dos áreas del plano.":"Complete all required fields, a valid contact email, supporting references and at least two layout areas.",
"El estado aparecerá aquí después de enviar tu solicitud.":"Your status will appear here after you submit your application.",
"Descargar imagen del plano (PNG)":"Download layout image (PNG)",
"Revisión del expediente":"Application review",
"GESTIÓN DIGITAL DE CERTIFICADOS":"DIGITAL CERTIFICATE MANAGEMENT",
"Completa tu negocio,":"Complete your business,","revisa y envía.":"review and submit.",
"Datos del negocio":"Business details","Datos y formatos para los certificados":"Certificate details and supporting information",
"Documentación:":"Documents:","Observaciones de la entidad":"Reviewer notes",
"Describe entradas, flujo, adaptaciones o señalética requerida *":"Describe entrances, circulation, accessibility or required signage *",
"El expediente vuelve a revisión y espera la decisión de la entidad.":"The application is back under review and awaiting the reviewer's decision.",
"Las constancias estarán disponibles abajo.":"Certificates will be available below.",
"Constancias aprobadas":"Approved certificates","Constancia emitida en entorno de validación técnica. No sustituye permisos ni autorizaciones de la autoridad competente.":"Certificate issued in a technical validation environment. It does not replace permits or authorizations from the competent authority.",
"CONSTANCIA DE VALIDACIÓN · NO SUSTITUYE AUTORIZACIONES OFICIALES":"VALIDATION CERTIFICATE · NOT AN OFFICIAL AUTHORIZATION",
"ESCANEA PARA":"SCAN TO","VERIFICAR":"VERIFY",
"Establecimiento":"Business","Actividad":"Activity","Responsable":"Responsible person","Ciudad / dirección":"City / address","Área":"Area",
"Expediente enviado. La entidad revisora recibió un correo seguro.":"Application submitted. The reviewer received a secure email.",
"Expediente guardado, pero no se pudo notificar al revisor:":"Application saved, but the reviewer could not be notified:",
"El PDF aún no está disponible. Actualiza el estado del expediente.":"The PDF is not available yet. Refresh the application status.",
"Registro blockchain pendiente:":"Blockchain registration pending:",
"Revisa los datos del expediente.":"Review the application details.",
"Expediente aprobado. Preparando certificados.":"Application approved. Preparing certificates.",
"Certificados registrados en blockchain y disponibles para imprimir.":"Certificates registered on blockchain and ready to print.",
"Constancia de seguridad y señalética":"Safety and signage certificate","Constancia de revisión sanitaria y actividad":"Sanitary and activity review certificate"
});
export function getLanguage(){return localStorage.getItem("causa.language")==="en"?"en":"es";}
export function setLanguage(lang){localStorage.setItem("causa.language",lang==="en"?"en":"es");applyLanguage();}
export function applyLanguage(){
 const lang=getLanguage();document.documentElement.lang=lang;
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 for(const node of nodes){let rec=originals.get(node);if(!rec){rec={original:node.nodeValue,lastApplied:null};originals.set(node,rec);}else if(rec.lastApplied!==null&&node.nodeValue!==rec.lastApplied){rec.original=node.nodeValue;}const trim=rec.original.trim(),translated=lang==="en"?(en[trim]||trim):trim;rec.lastApplied=rec.original.replace(trim,translated);if(node.nodeValue!==rec.lastApplied)node.nodeValue=rec.lastApplied;}
 document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>{const key=el.getAttribute("data-i18n-placeholder");if(lang==="en"&&en[key])el.setAttribute("placeholder",en[key]);});
}
export function mountLanguageSelector(container){
 if(!container||container.querySelector("#causa-language"))return;
 const wrap=document.createElement("label");wrap.className="language-control";wrap.innerHTML='<span>Idioma / Language</span><select id="causa-language" aria-label="Language"><option value="es">Español</option><option value="en">English</option></select>';
 container.appendChild(wrap);const select=wrap.querySelector("select");select.value=getLanguage();select.addEventListener("change",()=>setLanguage(select.value));
 applyLanguage();if(!languageObserver){languageObserver=new MutationObserver(()=>applyLanguage());languageObserver.observe(document.body,{subtree:true,childList:true,characterData:true});}
}
