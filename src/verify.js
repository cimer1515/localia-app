import { supabase } from "./supabase.js";

const $ = (id) => document.getElementById(id);
const certificateId = new URLSearchParams(location.search).get("id");

function addField(parent, label, value) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value == null ? "—" : String(value);
  parent.append(dt, dd);
}

async function verify() {
  if (!certificateId) throw new Error("El QR no contiene un identificador de certificado.");
  if (!supabase) throw new Error("La conexión de CAUSA no está configurada.");
  const { data, error } = await supabase.functions.invoke("verify-certificate", { body: { certificateId } });
  if (error) throw new Error(error.message || "No se pudo consultar el servicio de verificación.");
  if (!data?.verified) {
    $("verify-title").textContent = "No se pudo verificar";
    $("verify-title").className = "status-bad";
    $("verify-message").textContent = data?.error || "El PDF no coincide con la huella SHA-256 registrada.";
    return;
  }
  $("verify-title").textContent = data.demoOnly ? "Certificado de demostración verificado" : "Certificado verificado";
  $("verify-title").className = "status-ok";
  $("verify-message").textContent = "El PDF coincide con su huella SHA-256. " + (data.blockchainRegistered ? "El registro también está confirmado en ME Hub Mainnet." : "No se encontró una prueba blockchain para este certificado.") + " Este certificado es de demostración, no oficial.";
  const cert = data.certificate || {};
  const section = $("certificate");
  section.hidden = false;
  section.innerHTML = "<h2>Datos del certificado</h2>";
  const dl = document.createElement("dl");
  addField(dl, "ID", cert.certificateId || certificateId);
  addField(dl, "Tipo", cert.certificateType);
  addField(dl, "Establecimiento", cert.businessName);
  addField(dl, "Actividad", cert.activity);
  addField(dl, "Responsable", cert.owner);
  addField(dl, "Dirección", cert.address);
  addField(dl, "Área", cert.area ? cert.area + " m²" : "—");
  addField(dl, "Ciudad", cert.city);
  addField(dl, "Entidad emisora", cert.issuer);
  addField(dl, "Estado", cert.status);
  addField(dl, "Fecha", cert.approvedAt);
  section.append(dl);

  const proof = $("proof");
  proof.hidden = false;
  proof.innerHTML = "<h2>Prueba de integridad del PDF</h2>";
  const proofDl = document.createElement("dl");
  addField(proofDl, "SHA-256", data.documentHash);
  addField(proofDl, "Archivo coincide con el hash", data.checks?.storedFileHashMatches ? "Sí" : "No");
  addField(proofDl, "PDF válido", data.checks?.validPdf ? "Sí" : "No");
  addField(proofDl, "Estado de revocación", data.checks?.notRevoked ? "No revocado" : "Revocado");
  addField(proofDl, "Registro en ME Hub Mainnet", data.blockchainRegistered ? "Confirmado" : "No registrado");
  if (data.blockchain) {
    addField(proofDl, "Chain ID", data.blockchain.chainId);
    addField(proofDl, "Contrato Registry", data.blockchain.registryAddress);
    addField(proofDl, "Transacción", data.blockchain.contractTxHash);
    addField(proofDl, "Billetera emisora", data.blockchain.issuerWallet);
    const tx = data.blockchain.contractTxHash;
    if (tx) { const link=document.createElement("a"); link.href="https://explorer.mec.me/en-US/transactions/"+encodeURIComponent(tx); link.target="_blank"; link.rel="noopener noreferrer"; link.textContent="Ver transacción en ME Explorer"; proof.append(link); }
  }
  addField(proofDl, "Modo", data.blockchainRegistered ? "SHA-256 + ME Hub Mainnet" : "SHA-256");
  addField(proofDl, "Archivo", data.fileMimeType || "—");
  proof.append(proofDl);
  if (data.downloadUrl) {
    $("download").href = data.downloadUrl;
    $("download").hidden = false;
    $("download").textContent = "Descargar certificado";
  }
}

verify().catch((error) => {
  $("verify-title").textContent = "Verificación no disponible";
  $("verify-title").className = "status-bad";
  $("verify-message").textContent = error.message || "No se pudo completar la verificación.";
});
