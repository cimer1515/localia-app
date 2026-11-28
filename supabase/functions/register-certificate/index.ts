import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
async function rpc(url: string, method: string, params: unknown[]) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (!r.ok) throw new Error("ME Network RPC request failed.");
  const j = await r.json(); if (j.error) throw new Error("ME Network RPC returned an error."); return j.result;
}
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
function decodeBase64(s: string) {
  const clean = s.replace(/^data:application\/pdf;base64,/, "");
  const binary = atob(clean); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  let storagePath = "";
  try {
    const rpcUrl = Deno.env.get("ME_EVM_RPC_URL");
    const expectedChain = Number(Deno.env.get("ME_EVM_CHAIN_ID"));
    const expectedValue = BigInt(Deno.env.get("ME_TX_VALUE_WEI") || "1000000000000");
    const issuer = Deno.env.get("ME_ISSUER_WALLET")?.toLowerCase();
    const url = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!rpcUrl || !Number.isInteger(expectedChain) || expectedChain <= 0 || !issuer || !/^0x[a-f0-9]{40}$/.test(issuer) || !url || !serviceKey) return json({ error: "Server configuration incomplete. Configure ME RPC, chain ID, issuer wallet and Supabase service key." }, 503);
    const b = await req.json();
    const { certificateId, documentHash, certificatePdfBase64, certificateData, txHash, chainId, issuerWallet } = b;
    if (typeof certificateId !== "string" || !/^[A-Za-z0-9_-]{20,160}$/.test(certificateId) ||
        typeof documentHash !== "string" || !/^[a-f0-9]{64}$/.test(documentHash) ||
        typeof certificatePdfBase64 !== "string" || certificatePdfBase64.length > 1_500_000 ||
        typeof txHash !== "string" || !/^0x[a-fA-F0-9]{64}$/.test(txHash) ||
        Number(chainId) !== expectedChain || typeof issuerWallet !== "string" || issuerWallet.toLowerCase() !== issuer) return json({ error: "Invalid certificate or issuer payload." }, 400);
    if (!certificateData || typeof certificateData !== "object" || Array.isArray(certificateData) || certificateData.approvalMode !== "demo" || certificateData.status !== "DEMO_APPROVED") return json({ error: "This endpoint only accepts explicitly marked demo-approved certificates." }, 400);
    const bytes = decodeBase64(certificatePdfBase64);
    if (bytes.length < 100 || bytes.length > 1_000_000 || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return json({ error: "Invalid PDF or PDF exceeds the 1 MB demo limit." }, 413);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (hex(digest) !== documentHash) return json({ error: "The final PDF SHA-256 does not match." }, 400);
    if (Number(BigInt(await rpc(rpcUrl, "eth_chainId", []))) !== expectedChain) return json({ error: "RPC chain ID does not match the configured network." }, 409);
    const tx = await rpc(rpcUrl, "eth_getTransactionByHash", [txHash]), receipt = await rpc(rpcUrl, "eth_getTransactionReceipt", [txHash]);
    if (!tx || !receipt || receipt.status !== "0x1") return json({ error: "The ME Pass transaction is not confirmed successfully." }, 400);
    const from = String(tx.from || "").toLowerCase(), to = String(tx.to || "").toLowerCase(), data = String(tx.input || tx.data || "").toLowerCase();
    if (from !== issuer || to !== issuer || data !== "0x" + documentHash || BigInt(tx.value || "0x0") !== expectedValue || (tx.chainId && Number(BigInt(tx.chainId)) !== expectedChain)) return json({ error: "Transaction does not match issuer, self-transfer, amount, chain and PDF SHA-256." }, 400);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: existing, error: existingError } = await db.from("causa_certificates").select("certificate_id").eq("certificate_id", certificateId).maybeSingle();
    if (existingError) throw new Error("Could not check certificate ID.");
    if (existing) return json({ error: "This certificate ID is already registered." }, 409);
    storagePath = `demo/${certificateId}.pdf`;
    const { error: uploadError } = await db.storage.from("causa-certificates").upload(storagePath, new Blob([bytes], { type: "application/pdf" }), { upsert: false, contentType: "application/pdf", cacheControl: "3600" });
    if (uploadError) throw new Error("PDF upload failed: " + uploadError.message);
    const { error: insertError } = await db.from("causa_certificates").insert({
      certificate_id: certificateId, document_hash: documentHash, tx_hash: txHash, chain_id: expectedChain,
      issuer_wallet: issuer, storage_path: storagePath, status: "demo", certificate_data: certificateData, file_mime_type: "application/pdf"
    });
    if (insertError) { await db.storage.from("causa-certificates").remove([storagePath]); storagePath = ""; throw new Error("Certificate metadata could not be saved."); }
    await db.from("causa_certificate_audit").insert({ certificate_id: certificateId, action: "issue-demo-pdf", new_hash: documentHash, storage_path: storagePath, details: { txHash, chainId: expectedChain, approvalMode: "demo", fileMimeType: "application/pdf" } });
    return json({ stored: true, certificateId, documentHash, txHash, chainId: expectedChain, storagePath, fileMimeType: "application/pdf", demoOnly: true });
  } catch (e) {
    console.error("register-certificate:", e instanceof Error ? e.message : "unknown error");
    return json({ error: e instanceof Error ? e.message : "Certificate registration failed." }, 400);
  }
});