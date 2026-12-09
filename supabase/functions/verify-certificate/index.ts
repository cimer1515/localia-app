import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { Contract, JsonRpcProvider } from "npm:ethers@6.17.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) return json({ error: "Verification service is not configured." }, 503);

    const { certificateId } = await request.json();
    if (typeof certificateId !== "string" || !/^[A-Za-z0-9_-]{20,160}$/.test(certificateId)) {
      return json({ error: "Invalid certificate ID." }, 400);
    }

    const db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: certificate, error: lookupError } = await db.from("causa_certificates")
      .select("certificate_id,document_hash,tx_hash,contract_tx_hash,credential_id,registry_address,chain_id,issuer_wallet,storage_path,status,certificate_data,file_mime_type,version,created_at,revoked_at")
      .eq("certificate_id", certificateId).maybeSingle();
    if (lookupError) throw new Error("Certificate lookup failed.");
    if (!certificate) return json({ verified: false, error: "Certificate not found." }, 404);

    const { data: file, error: downloadError } = await db.storage.from("causa-certificates").download(certificate.storage_path);
    if (downloadError || !file) throw new Error("The stored certificate PDF could not be retrieved.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const calculatedHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
    const hashMatches = calculatedHash === certificate.document_hash;
    const notRevoked = String(certificate.status).toLowerCase() !== "revoked";
    const isPdf = certificate.file_mime_type === "application/pdf" &&
      new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
    let blockchainRegistered = false;
    let blockchainError: string | null = null;
    let blockchain: Record<string, unknown> | null = null;
    if (certificate.credential_id && certificate.registry_address && Number(certificate.chain_id) === 2404) {
      try {
        const rpcUrl = Deno.env.get("ME_EVM_RPC_URL") || "https://hub-json-rpc.me-network.me";
        const provider = new JsonRpcProvider(rpcUrl, 2404, { staticNetwork: true });
        const network = await provider.getNetwork();
        if (Number(network.chainId) !== 2404) throw new Error("ME Hub Mainnet chain mismatch.");
        const code = await provider.getCode(certificate.registry_address);
        if (code === "0x") throw new Error("Registry contract not found on ME Hub Mainnet.");
        const registry = new Contract(certificate.registry_address, [
          "function verifyCredential(bytes32 credentialId,bytes32 documentHash) view returns (bool valid,address issuer,uint64 issuedAt,bool revoked)"
        ], provider);
        const proof = await registry.verifyCredential("0x" + certificate.credential_id.replace(/^0x/, ""), "0x" + certificate.document_hash);
        blockchainRegistered = Boolean(proof[0]) &&
          String(proof[1]).toLowerCase() === String(certificate.issuer_wallet).toLowerCase() &&
          !Boolean(proof[3]);
        blockchain = { network: "ME Hub Mainnet", chainId: 2404, registryAddress: certificate.registry_address,
          credentialId: certificate.credential_id, contractTxHash: certificate.contract_tx_hash,
          issuerWallet: proof[1], issuedAt: Number(proof[2]), revoked: Boolean(proof[3]) };
      } catch (error) {
        blockchainError = error instanceof Error ? error.message : "On-chain verification failed.";
      }
    }
    const blockchainExpected = Boolean(certificate.credential_id);
    const verified = Boolean(hashMatches && notRevoked && isPdf && (!blockchainExpected || blockchainRegistered));

    const { data: signed, error: signedError } = await db.storage.from("causa-certificates")
      .createSignedUrl(certificate.storage_path, 300, { download: true });
    if (signedError) throw new Error("Could not create a secure PDF download link.");

    return json({
      verified,
      certificate: certificate.certificate_data || {},
      certificateId: certificate.certificate_id,
      documentHash: certificate.document_hash,
      status: certificate.status,
      version: certificate.version,
      createdAt: certificate.created_at,
      revokedAt: certificate.revoked_at,
      fileMimeType: certificate.file_mime_type,
      downloadUrl: signed?.signedUrl || null,
      demoOnly: true,
      verificationMode: "sha256-only",
      blockchainRegistered,
      blockchain,
      blockchainError,
      verificationMode: blockchainRegistered ? "sha256+me-hub-mainnet" : "sha256-only",
      checks: { storedFileHashMatches: hashMatches, notRevoked, validPdf: isPdf, blockchainRegistered }
    });
  } catch (error) {
    console.error("verify-certificate:", error instanceof Error ? error.message : "unknown");
    return json({ verified: false, error: error instanceof Error ? error.message : "Verification failed." }, 400);
  }
});