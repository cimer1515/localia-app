import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://ihyvsyeltdkonepihelz.supabase.co";
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_eS8xxDofKS10XwPmmhA7LA_kzTCPqqJ";

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

export function isSupabaseConfigured() {
  return Boolean(supabase);
}

/** Read-only server-side check of Causa's dedicated issuer wallet. */
export async function getCausaWalletStatus() {
  const response = await fetch(`${supabaseUrl}/functions/v1/causa-wallet-status`, {
    method: "GET",
    headers: { "Accept": "application/json" }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "No se pudo consultar la wallet emisora de Causa.");
  return result;
}

/**
 * Stores an approved demo certificate PDF and registers its SHA-256 in ME Hub Mainnet through the secured server signer.
 */
export async function persistCertificateToSupabase(record) {
  if (!supabase) {
    throw new Error("Supabase no está configurado. Añade VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en Netlify.");
  }
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session) throw new Error("Inicia sesión como administrador en /admin.html antes de emitir certificados.");
  const { data, error } = await supabase.functions.invoke("register-certificate", {
    body: {
      certificateId: record.certificateId,
      documentHash: record.documentHash,
      certificatePdfBase64: record.pdfBase64,
      certificateData: record.certificateData
    }
  });
  if (error) throw new Error(error.message || "No se pudo guardar el certificado en Supabase.");
  if (!data?.stored || !data?.blockchainRegistered) throw new Error(data?.error || "CAUSA no confirmó el registro en ME Hub Mainnet.");
  return data;
}

export function createCertificateVerificationUrl(certificateId) {
  const url = new URL("/verify.html", window.location.origin);
  url.searchParams.set("id", certificateId);
  return url.toString();
}
