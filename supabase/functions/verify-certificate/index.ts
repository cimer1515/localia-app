import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function rpc(url: string, method: string, params: unknown[]) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!response.ok) throw new Error("ME Network RPC request failed.");
  const result = await response.json();
  if (result.error) throw new Error("ME Network RPC returned an error.");
  return result.result;
}
async function sha256Hex(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const rpcUrl = Deno.env.get("ME_EVM_RPC_URL");
    const expectedChainId = Number(Deno.env.get("ME_EVM_CHAIN_ID"));
    if (!supabaseUrl || !serviceKey || !rpcUrl || !Number.isInteger(expectedChainId) || expectedChainId <= 0) {
      return json({ error: "Server configuration is incomplete." }, 503);
    }
    const { certificateId } = await request.json();
    if (typeof certificateId !== "string" || certificateId.length < 20 || certificateId.length > 160) {
      return json({ error: "Invalid certificate ID." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { data: record, error } = await admin.from("causa_certificates").select("*").eq("certificate_id", certificateId).maybeSingle();
    if (error) throw error;
    if (!record) return json({ verified: false, error: "Certificate not found." }, 404);

    const { data: file, error: downloadError } = await admin.storage.from("causa-certificates").download(record.storage_path);
    if (downloadError || !file) throw new Error("Certificate file could not be retrieved.");
    const bytes = await file.arrayBuffer();
    const hashMatches = await sha256Hex(bytes) === record.document_hash;

    const liveChainId = Number(BigInt(await rpc(rpcUrl, "eth_chainId", [])));
    const tx = await rpc(rpcUrl, "eth_getTransactionByHash", [record.tx_hash]);
    const receipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [record.tx_hash]);
    const expectedValue = BigInt(Deno.env.get("ME_TX_VALUE_WEI") || "1000000000000");
    const txMatches = liveChainId === expectedChainId && tx && receipt && receipt.status === "0x1" &&
      String(tx.from).toLowerCase() === record.issuer_wallet.toLowerCase() &&
      String(tx.to).toLowerCase() === record.issuer_wallet.toLowerCase() &&
      String(tx.input || tx.data || "").toLowerCase() === "0x" + record.document_hash &&
      BigInt(tx.value || "0x0") === expectedValue &&
      (!tx.chainId || Number(BigInt(tx.chainId)) === expectedChainId);

    const { data: signed, error: signedError } = await admin.storage.from("causa-certificates").createSignedUrl(record.storage_path, 300);
    if (signedError) throw signedError;
    let certificate = null;
    if (hashMatches) {
      try { certificate = JSON.parse(new TextDecoder().decode(bytes)); } catch { /* report invalid payload */ }
    }
    const notRevoked = String(record.status || "").toLowerCase() !== "revoked";
    const verified = Boolean(hashMatches && txMatches && certificate && notRevoked);
    return json({
      verified,
      certificate,
      documentHash: record.document_hash,
      txHash: record.tx_hash,
      chainId: record.chain_id,
      issuerWallet: record.issuer_wallet,
      status: record.status,
      downloadUrl: signed?.signedUrl || null,
      checks: { storedFileHashMatches: hashMatches, meNetworkTransactionMatches: Boolean(txMatches) },
    });
  } catch (error) {
    console.error("verify-certificate:", error instanceof Error ? error.message : "unknown error");
    return json({ verified: false, error: error instanceof Error ? error.message : "Verification failed." }, 400);
  }
});
