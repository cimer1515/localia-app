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

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const rpcUrl = Deno.env.get("ME_EVM_RPC_URL");
    const expectedChainId = Number(Deno.env.get("ME_EVM_CHAIN_ID"));
    const expectedValue = BigInt(Deno.env.get("ME_TX_VALUE_WEI") || "1000000000000");
    const configuredIssuer = Deno.env.get("ME_ISSUER_WALLET")?.toLowerCase();
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!rpcUrl || !Number.isInteger(expectedChainId) || expectedChainId <= 0 || !configuredIssuer || !/^0x[a-f0-9]{40}$/.test(configuredIssuer) || !supabaseUrl || !serviceKey) {
      return json({ error: "Server configuration is incomplete." }, 503);
    }

    const body = await request.json();
    const { certificateId, documentHash, certificatePayload, txHash, chainId, issuerWallet } = body;
    if (typeof certificateId !== "string" || certificateId.length < 20 || certificateId.length > 160 ||
        typeof documentHash !== "string" || !/^[a-f0-9]{64}$/.test(documentHash) ||
        typeof certificatePayload !== "string" || certificatePayload.length > 500_000 ||
        typeof txHash !== "string" || !/^0x[a-fA-F0-9]{64}$/.test(txHash) ||
        Number(chainId) !== expectedChainId ||
        typeof issuerWallet !== "string" || !/^0x[a-fA-F0-9]{40}$/.test(issuerWallet) ||
        issuerWallet.toLowerCase() !== configuredIssuer) {
      return json({ error: "Invalid certificate registration payload." }, 400);
    }

    let parsedPayload: unknown;
    try { parsedPayload = JSON.parse(certificatePayload); } catch { return json({ error: "Certificate payload must be valid JSON." }, 400); }
    if (!parsedPayload || typeof parsedPayload !== "object" || Array.isArray(parsedPayload)) return json({ error: "Certificate payload must be a JSON object." }, 400);
    if (new TextEncoder().encode(certificatePayload).length > 500_000) return json({ error: "Certificate payload exceeds the size limit." }, 413);

    if (await sha256Hex(certificatePayload) !== documentHash) {
      return json({ error: "The certificate payload does not match its SHA-256 fingerprint." }, 400);
    }

    const liveChainId = Number(BigInt(await rpc(rpcUrl, "eth_chainId", [])));
    if (liveChainId !== expectedChainId) return json({ error: "RPC chain ID does not match configured ME Network chain ID." }, 409);

    const tx = await rpc(rpcUrl, "eth_getTransactionByHash", [txHash]);
    const receipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [txHash]);
    if (!tx || !receipt || receipt.status !== "0x1") return json({ error: "Transaction not found or not successful." }, 400);

    const from = String(tx.from || "").toLowerCase();
    const to = String(tx.to || "").toLowerCase();
    const data = String(tx.input || tx.data || "").toLowerCase();
    const value = BigInt(tx.value || "0x0");
    const txChainId = tx.chainId ? Number(BigInt(tx.chainId)) : expectedChainId;
    if (from !== issuerWallet.toLowerCase() || to !== from || data !== "0x" + documentHash ||
        value !== expectedValue || txChainId !== expectedChainId) {
      return json({ error: "The transaction does not match the required self-transfer, value, chain, and SHA-256 data." }, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const storagePath = `demo/${certificateId}.json`;
    const bytes = new TextEncoder().encode(certificatePayload);
    const { error: uploadError } = await admin.storage.from("causa-certificates").upload(
      storagePath, new Blob([bytes], { type: "application/json" }),
      { upsert: false, contentType: "application/json" }
    );
    if (uploadError) throw new Error("Certificate storage failed: " + uploadError.message);

    const { error: insertError } = await admin.from("causa_certificates").insert({
      certificate_id: certificateId,
      document_hash: documentHash,
      tx_hash: txHash,
      chain_id: expectedChainId,
      issuer_wallet: issuerWallet,
      storage_path: storagePath,
      status: "demo",
    });
    if (insertError) throw new Error("Certificate metadata storage failed: " + insertError.message);

    return json({ stored: true, certificateId, documentHash, txHash, chainId: expectedChainId });
  } catch (error) {
    console.error("register-certificate:", error instanceof Error ? error.message : "unknown error");
    return json({ error: error instanceof Error ? error.message : "Registration failed." }, 400);
  }
});
