import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { Contract, JsonRpcProvider, Wallet, Interface, keccak256, toUtf8Bytes } from "https://esm.sh/ethers@6.13.5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
const ABI = [
  "function owner() view returns (address)",
  "function authorizedIssuers(address) view returns (bool)",
  "function setIssuer(address issuer,bool authorized)",
  "function registerCredential(bytes32 credentialId,bytes32 documentHash)",
  "function verifyCredential(bytes32 credentialId,bytes32 documentHash) view returns (bool valid,address issuer,uint64 issuedAt,bool revoked)",
];
function decodePdf(base64: string): Uint8Array {
  const raw = atob(base64.replace(/^data:application\/pdf;base64,/, ""));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
async function receiptOrThrow(provider: JsonRpcProvider, hash: string) {
  const receipt = await provider.getTransactionReceipt(hash);
  if (!receipt) throw new Error("Transaction was sent but is not confirmed yet. Retry this same certificate.");
  if (receipt.status !== 1) throw new Error("A CAUSA blockchain transaction reverted.");
  return receipt;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST only." }, 405);
  try {
    const authorization = req.headers.get("Authorization") || "";
    const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!jwt) return reply({ error: "Admin login required." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const privateKey = Deno.env.get("CAUSA_SIGNER_PRIVATE_KEY");
    const rpcUrl = Deno.env.get("ME_EVM_RPC_URL");
    const networkMode = Deno.env.get("ME_EVM_NETWORK") || "";
    const chainIdRaw = Deno.env.get("ME_EVM_CHAIN_ID") || "";
    const chainId = Number(chainIdRaw);
    const issuanceEnabled = Deno.env.get("ME_ISSUANCE_ENABLED") || "";
    const registrySecret = Deno.env.get("ME_CAUSA_REGISTRY_ADDRESS") || "";
    const txValueRaw = Deno.env.get("ME_TX_VALUE_WEI") || "";
    if (networkMode !== "mainnet") return reply({ error: "Mainnet only: set ME_EVM_NETWORK=mainnet. Testnet issuance is disabled." }, 503);
    if (!chainIdRaw || !Number.isSafeInteger(chainId) || chainId <= 0) return reply({ error: "Set the official numeric ME Mainnet EVM Chain ID. No default is allowed." }, 503);
    if (issuanceEnabled !== "YES") return reply({ error: "Blockchain issuance is locked until CAUSA explicitly enables it after Mainnet validation." }, 503);
    if (!txValueRaw || !/^\d+$/.test(txValueRaw) || BigInt(txValueRaw) <= 0n) return reply({ error: "Set an explicitly confirmed positive ME_TX_VALUE_WEI." }, 503);
    const txValue = BigInt(txValueRaw);
    if (!supabaseUrl || !serviceKey || !privateKey || !rpcUrl) {
      return reply({ error: "Server wallet/network secrets are incomplete." }, 503);
    }
    if (!rpcUrl.startsWith("https://")) return reply({ error: "ME_EVM_RPC_URL must be the official HTTPS Mainnet endpoint." }, 503);

    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: registryConfig, error: registryConfigError } = await db.from("causa_network_config").select("value").eq("key", "registry_address").maybeSingle();
    if (registryConfigError) throw new Error("Could not read CAUSA network configuration.");
    const registryAddress = registrySecret || registryConfig?.value;
    if (!registryAddress) return reply({ error: "CAUSA registry has not been deployed. Use the admin deployment action first." }, 503);
    const { data: userData, error: userError } = await db.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user) return reply({ error: "Session invalid or expired." }, 401);
    const { data: admin, error: adminError } = await db.from("causa_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (adminError) throw new Error("Unable to validate admin permissions.");
    if (!admin) return reply({ error: "This account is not authorized as a CAUSA administrator." }, 403);

    const body = await req.json();
    const certificateId = String(body.certificateId || "");
    const documentHash = String(body.documentHash || "").toLowerCase();
    const pdfBase64 = String(body.certificatePdfBase64 || "");
    const certificateData = body.certificateData;
    if (!/^[A-Za-z0-9_-]{20,160}$/.test(certificateId) || !/^[a-f0-9]{64}$/.test(documentHash) ||
        !pdfBase64 || pdfBase64.length > 1500000 || !certificateData ||
        certificateData.approvalMode !== "demo" || certificateData.status !== "DEMO_APPROVED") {
      return reply({ error: "Invalid or non-approved demo certificate payload." }, 400);
    }
    const pdf = decodePdf(pdfBase64);
    if (pdf.length < 100 || pdf.length > 1000000 || new TextDecoder().decode(pdf.slice(0, 5)) !== "%PDF-") {
      return reply({ error: "PDF invalid or exceeds 1 MB." }, 413);
    }
    if (await sha256(pdf) !== documentHash) return reply({ error: "PDF SHA-256 mismatch." }, 400);

    const provider = new JsonRpcProvider(rpcUrl, chainId, { staticNetwork: true });
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== chainId) return reply({ error: "RPC chain ID does not match configured ME Network." }, 409);
    const signer = new Wallet(privateKey.startsWith("0x") ? privateKey : "0x" + privateKey, provider);
    const issuer = signer.address.toLowerCase();
    const registry = new Contract(registryAddress, ABI, signer);
    const code = await provider.getCode(registryAddress);
    if (code === "0x") return reply({ error: "Registry contract is not deployed at configured address." }, 503);

    let { data: job, error: jobReadError } = await db.from("causa_issuance_jobs").select("*").eq("certificate_id", certificateId).maybeSingle();
    if (jobReadError) throw new Error("Could not read issuance job.");
    if (job && (job.document_hash !== documentHash || job.issuer_wallet !== issuer || job.registry_address.toLowerCase() !== registryAddress.toLowerCase())) {
      return reply({ error: "Certificate ID already exists with different data." }, 409);
    }
    if (!job) {
      const credentialId = keccak256(toUtf8Bytes("CAUSA|" + certificateId + "|" + documentHash));
      const { data: inserted, error: insertError } = await db.from("causa_issuance_jobs").insert({
        certificate_id: certificateId, document_hash: documentHash, credential_id: credentialId,
        issuer_wallet: issuer, registry_address: registryAddress.toLowerCase(), chain_id: chainId,
        status: "pending", created_by: user.id,
      }).select("*").single();
      if (insertError) {
        const { data: retryJob } = await db.from("causa_issuance_jobs").select("*").eq("certificate_id", certificateId).maybeSingle();
        if (!retryJob) throw new Error("Could not create an idempotent issuance job.");
        job = retryJob;
      } else job = inserted;
    }
    if (job.status === "completed") {
      return reply({ issued: true, alreadyIssued: true, certificateId, documentHash, txHash: job.tx_hash, contractTxHash: job.contract_tx_hash, credentialId: job.credential_id, registryAddress, chainId, issuerWallet: issuer });
    }

    const authorized = await registry.authorizedIssuers(signer.address);
    if (!authorized) {
      const owner = String(await registry.owner()).toLowerCase();
      if (owner !== issuer) return reply({ error: "CAUSA signer is not authorized and is not registry owner. Authorize it from the contract owner wallet." }, 403);
      const authTx = await registry.setIssuer(signer.address, true);
      await authTx.wait();
    }

    if (!job.tx_hash) {
      const selfTx = await signer.sendTransaction({ to: signer.address, value: txValue, data: "0x" + documentHash });
      await db.from("causa_issuance_jobs").update({ tx_hash: selfTx.hash, status: "self_tx_sent", updated_at: new Date().toISOString() }).eq("id", job.id);
      job.tx_hash = selfTx.hash;
    }
    await receiptOrThrow(provider, job.tx_hash);
    await db.from("causa_issuance_jobs").update({ status: "self_tx_confirmed", updated_at: new Date().toISOString() }).eq("id", job.id);

    if (!job.contract_tx_hash) {
      const contractTx = await registry.registerCredential(job.credential_id, "0x" + documentHash);
      await db.from("causa_issuance_jobs").update({ contract_tx_hash: contractTx.hash, status: "contract_tx_sent", updated_at: new Date().toISOString() }).eq("id", job.id);
      job.contract_tx_hash = contractTx.hash;
    }
    await receiptOrThrow(provider, job.contract_tx_hash);

    const verified = await registry.verifyCredential(job.credential_id, "0x" + documentHash);
    if (!verified[0] || String(verified[1]).toLowerCase() !== issuer || verified[3]) {
      throw new Error("On-chain registry verification failed.");
    }

    const storagePath = "demo/" + certificateId + "/v1.pdf";
    const { error: uploadError } = await db.storage.from("causa-certificates").upload(storagePath, new Blob([pdf], { type: "application/pdf" }), {
      upsert: true, contentType: "application/pdf",
    });
    if (uploadError) throw new Error("Private PDF storage failed: " + uploadError.message);

    const { data: existing } = await db.from("causa_certificates").select("certificate_id,document_hash").eq("certificate_id", certificateId).maybeSingle();
    if (existing && existing.document_hash !== documentHash) return reply({ error: "Certificate ID already exists in certificate storage." }, 409);
    const now = new Date().toISOString();
    const record = {
      certificate_id: certificateId, document_hash: documentHash, tx_hash: job.tx_hash,
      contract_tx_hash: job.contract_tx_hash, credential_id: job.credential_id,
      registry_address: registryAddress.toLowerCase(), chain_id: chainId, issuer_wallet: issuer,
      storage_path: storagePath, status: "demo", certificate_data: certificateData,
      file_mime_type: "application/pdf", version: 1, updated_at: now, updated_by: user.id,
      created_by: user.id, revoked_at: null,
    };
    const write = existing
      ? await db.from("causa_certificates").update(record).eq("certificate_id", certificateId)
      : await db.from("causa_certificates").insert(record);
    if (write.error) throw new Error("Could not persist certificate record.");
    await db.from("causa_certificate_audit").insert({
      certificate_id: certificateId, actor_id: user.id, action: "issue_demo",
      new_hash: documentHash, storage_path: storagePath,
      details: { txHash: job.tx_hash, contractTxHash: job.contract_tx_hash, registryAddress, chainId, demo: true },
    });
    await db.from("causa_issuance_jobs").update({ status: "completed", storage_path: storagePath, updated_at: now }).eq("id", job.id);
    return reply({ issued: true, certificateId, documentHash, txHash: job.tx_hash, contractTxHash: job.contract_tx_hash, credentialId: job.credential_id, registryAddress, chainId, issuerWallet: issuer, storagePath });
  } catch (error) {
    console.error("causa-issue-certificate:", error instanceof Error ? error.message : "unknown");
    return reply({ error: error instanceof Error ? error.message : "Issuance failed. Retry the same certificate ID." }, 400);
  }
});
