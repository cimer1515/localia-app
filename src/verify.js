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
    $("verify-message").textContent = data?.error || "El documento o la transacción no coinciden con el registro.";
    return;
  }
  $("verify-title").textContent = data.demoOnly ? "Certificado de demostración verificado" : "Certificado verificado";
  $("verify-title").className = "status-ok";
  $("verify-message").textContent = data.demoOnly ? "La huella SHA-256 del PDF coincide con el archivo privado de Supabase; también se verificaron la transferencia mínima, la llamada al contrato CAUSA y el estado de la credencial en ME Network. Este certificado es de demostración, no oficial." : "La huella del documento coincide con el archivo almacenado y con los datos de la transacción consultada en ME Network.";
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
  proof.innerHTML = "<h2>Prueba en ME Network</h2>";
  const proofDl = document.createElement("dl");
  addField(proofDl, "SHA-256", data.documentHash);
  addField(proofDl, "TxHash · transferencia mínima", data.txHash);
  addField(proofDl, "TxHash · contrato CAUSA", data.contractTxHash);
  addField(proofDl, "Credential ID on-chain", data.credentialId);
  addField(proofDl, "Contrato CAUSA", data.registryAddress);
  addField(proofDl, "Chain ID", data.chainId);
  addField(proofDl, "Wallet emisora", data.issuerWallet);
  addField(proofDl, "Archivo coincide", data.checks?.storedFileHashMatches ? "Sí" : "No");
  addField(proofDl, "Transferencia coincide", data.checks?.selfTransferMatches ? "Sí" : "No");
  addField(proofDl, "Llamada al contrato coincide", data.checks?.contractTransactionMatches ? "Sí" : "No");
  addField(proofDl, "Estado del contrato coincide", data.checks?.registryStateMatches ? "Sí" : "No");
  addField(proofDl, "Archivo", data.fileMimeType || "—");
  addField(proofDl, "Estado de revocación", data.checks?.notRevoked ? "No revocado" : "Revocado");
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
