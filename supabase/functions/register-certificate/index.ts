import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function decodeBase64(value: string): Uint8Array {
  const clean = value.replace(/^data:application\/pdf;base64,/, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  let storagePath: string | null = null;
  let db: ReturnType<typeof createClient> | null = null;
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) return json({ error: "Supabase server configuration is incomplete." }, 503);

    const body = await request.json();
    const { certificateId, documentHash, certificatePdfBase64, certificateData } = body ?? {};
    if (typeof certificateId !== "string" || !/^[A-Za-z0-9_-]{20,160}$/.test(certificateId)) {
      return json({ error: "Invalid certificate ID." }, 400);
    }
    if (typeof documentHash !== "string" || !/^[a-f0-9]{64}$/.test(documentHash)) {
      return json({ error: "Invalid SHA-256 hash." }, 400);
    }
    if (typeof certificatePdfBase64 !== "string" || certificatePdfBase64.length > 1500000) {
      return json({ error: "Invalid PDF payload or file too large." }, 413);
    }
    if (!certificateData || typeof certificateData !== "object" || Array.isArray(certificateData) ||
        certificateData.approvalMode !== "demo" || certificateData.status !== "DEMO_APPROVED") {
      return json({ error: "Only explicitly demo-approved certificates can be stored in test mode." }, 400);
    }

    const bytes = decodeBase64(certificatePdfBase64);
    if (bytes.length < 100 || bytes.length > 1000000 ||
        new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
      return json({ error: "Invalid PDF or PDF exceeds the 1 MB test limit." }, 413);
    }
    const calculatedHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
    if (calculatedHash !== documentHash) return json({ error: "The PDF SHA-256 does not match the supplied hash." }, 400);

    db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: existing, error: lookupError } = await db
      .from("causa_certificates").select("certificate_id")
      .eq("certificate_id", certificateId).maybeSingle();
    if (lookupError) throw new Error("Could not check the certificate ID.");
    if (existing) return json({ error: "Certificate ID is already registered." }, 409);

    storagePath = `demo/${certificateId}/v1.pdf`;
    const { error: uploadError } = await db.storage.from("causa-certificates").upload(
      storagePath,
      new Blob([bytes], { type: "application/pdf" }),
      { upsert: false, contentType: "application/pdf", cacheControl: "3600" }
    );
    if (uploadError) throw new Error("PDF storage failed: " + uploadError.message);

    const { error: insertError } = await db.from("causa_certificates").insert({
      certificate_id: certificateId,
      document_hash: documentHash,
      tx_hash: null,
      contract_tx_hash: null,
      credential_id: null,
      registry_address: null,
      chain_id: null,
      issuer_wallet: null,
      storage_path: storagePath,
      status: "demo",
      certificate_data: { ...certificateData, verificationMode: "sha256-only" },
      file_mime_type: "application/pdf",
      version: 1
    });
    if (insertError) {
      await db.storage.from("causa-certificates").remove([storagePath]);
      storagePath = null;
      throw new Error("Certificate metadata could not be saved.");
    }

    const { error: auditError } = await db.from("causa_certificate_audit").insert({
      certificate_id: certificateId,
      action: "upload",
      new_hash: documentHash,
      storage_path: storagePath,
      details: { operation: "demo-pdf-sha256-only", verificationMode: "sha256-only", fileMimeType: "application/pdf" }
    });
    if (auditError) console.error("Certificate audit insert failed:", certificateId);

    return json({
      stored: true,
      certificateId,
      documentHash,
      storagePath,
      fileMimeType: "application/pdf",
      verificationMode: "sha256-only",
      blockchainRegistered: false
    });
  } catch (error) {
    console.error("register-certificate:", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Certificate storage failed." }, 400);
  }
});