import { supabase } from "./supabase.js";

const $ = (id) => document.getElementById(id);
const certificateId = new URLSearchParams(location.search).get("id");

function addField(parent, label, value) {
  const dt = document.createElement("dt");
  dt.textContent = label;
  const dd = document.createElement("dd");
  dd.textContent = value == null || value === "" ? "—" : String(value);
  parent.append(dt, dd);
}

function addTransactionLink(parent, txHash) {
  if (!/^0x[a-f0-9]{64}$/i.test(String(txHash || ""))) return;
  const dt = document.createElement("dt");
  dt.textContent = "Transacción";
  const dd = document.createElement("dd");
  const link = document.createElement("a");
  link.href = "https://explorer.mec.me/en-US/transactions/" + txHash;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = txHash;
  dd.append(link);
  parent.append(dt, dd);
}

function showError(message) {
  $("verify-title").textContent = "No se pudo verificar";
  $("verify-title").className = "status-bad";
  $("verify-message").textContent = message || "No se pudo completar la verificación.";
}

async function verify() {
  if (!certificateId) throw new Error("El QR no contiene un identificador de certificado.");
  if (!supabase) throw new Error("La conexión de CAUSA no está configurada.");

  const { data, error } = await supabase.functions.invoke("verify-certificate", {
    body: { certificateId }
  });
  if (error) throw new Error(error.message || "No se pudo consultar el servicio de verificación.");
  if (!data) throw new Error("El servicio no devolvió un resultado de verificación.");

  const checks = data.checks || {};
  const blockchainOk = Boolean(data.blockchainRegistered && checks.blockchainRegistered);
  const fullyVerified = Boolean(data.verified && checks.storedFileHashMatches && checks.validPdf &&
    checks.notRevoked && blockchainOk);

  $("verify-title").textContent = fullyVerified
    ? "Certificado verificado en blockchain"
    : "Verificación incompleta";
  $("verify-title").className = fullyVerified ? "status-ok" : "status-bad";
  $("verify-message").textContent = fullyVerified
    ? "El PDF almacenado coincide con su SHA-256 y la credencial correspondiente está registrada y vigente en el contrato de CAUSA en ME Hub Mainnet."
    : (data.blockchainError
      ? "No se pudo confirmar el registro en blockchain: " + data.blockchainError
      : "No se cumplen todas las comprobaciones de integridad, vigencia y registro en blockchain. No presentes este documento como verificado.");

  const cert = data.certificate || {};
  const section = $("certificate");
  section.hidden = false;
  section.replaceChildren();
  const heading = document.createElement("h2");
  heading.textContent = "Datos de la constancia";
  section.append(heading);
  const dl = document.createElement("dl");
  addField(dl, "Identificador", data.certificateId || certificateId);
  addField(dl, "Tipo", cert.certificateType);
  addField(dl, "Establecimiento", cert.businessName);
  addField(dl, "Actividad", cert.activity);
  addField(dl, "Responsable", cert.owner);
  addField(dl, "Dirección", cert.address);
  addField(dl, "Área", cert.area ? cert.area + " m²" : "—");
  addField(dl, "Ciudad", cert.city);
  addField(dl, "Plataforma emisora", cert.issuer || "CAUSA");
  addField(dl, "Estado de verificación", fullyVerified ? "Válido · registrado en ME Hub Mainnet" : "No verificado completamente");
  addField(dl, "Fecha de emisión", cert.approvedAt || data.createdAt);
  section.append(dl);

  const proof = $("proof");
  proof.hidden = false;
  proof.replaceChildren();
  const proofHeading = document.createElement("h2");
  proofHeading.textContent = "Integridad y prueba blockchain";
  proof.append(proofHeading);
  const proofDl = document.createElement("dl");
  addField(proofDl, "SHA-256 del PDF", data.documentHash);
  addField(proofDl, "El archivo coincide con el hash", checks.storedFileHashMatches ? "Sí" : "No");
  addField(proofDl, "PDF válido", checks.validPdf ? "Sí" : "No");
  addField(proofDl, "No revocado", checks.notRevoked ? "Sí" : "No");
  addField(proofDl, "Registro en blockchain", blockchainOk ? "Confirmado" : "No confirmado");
  addField(proofDl, "Red", data.blockchain?.network || "ME Hub Mainnet");
  addField(proofDl, "Chain ID", data.blockchain?.chainId || data.chainId || 2404);
  addField(proofDl, "Contrato de registro", data.blockchain?.registryAddress);
  addField(proofDl, "ID de credencial", data.blockchain?.credentialId);
  addField(proofDl, "Wallet emisora", data.blockchain?.issuerWallet);
  if (data.blockchain?.issuedAt) {
    addField(proofDl, "Fecha de registro en blockchain", new Date(Number(data.blockchain.issuedAt) * 1000).toLocaleString());
  }
  addTransactionLink(proofDl, data.blockchain?.contractTxHash);
  proof.append(proofDl);

  if (data.downloadUrl && fullyVerified) {
    $("download").href = data.downloadUrl;
    $("download").hidden = false;
    $("download").textContent = "Descargar constancia verificada";
  }
}

verify().catch((error) => showError(error.message || "No se pudo completar la verificación."));
