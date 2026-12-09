import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { JsonRpcProvider, Wallet, Contract, formatEther } from "npm:ethers@6.17.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const registryAbi = [
  "function authorizedIssuers(address) view returns (bool)",
  "function owner() view returns (address)"
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  const rpcUrl = Deno.env.get("ME_EVM_RPC_URL") || "";
  const chainIdRaw = Deno.env.get("ME_EVM_CHAIN_ID") || "";
  const networkMode = Deno.env.get("ME_EVM_NETWORK") || "";
  const privateKeyRaw = Deno.env.get("CAUSA_SIGNER_PRIVATE_KEY") || "";
  let registryAddress = Deno.env.get("ME_CAUSA_REGISTRY_ADDRESS") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!registryAddress && supabaseUrl && serviceKey) {
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data } = await db.from("causa_network_config").select("value").eq("key", "registry_address").maybeSingle();
    registryAddress = data?.value || "";
  }

  const missingSecrets = [
    rpcUrl !== "https://hub-json-rpc.me-network.me" && "ME_EVM_RPC_URL (official Mainnet RPC)",
    chainIdRaw !== "2404" && "ME_EVM_CHAIN_ID=2404",
    networkMode !== "mainnet" && "ME_EVM_NETWORK=mainnet",
    !privateKeyRaw && "CAUSA_SIGNER_PRIVATE_KEY"
  ].filter(Boolean);

  if (missingSecrets.length) {
    return new Response(JSON.stringify({ ready: false, network: "ME Hub Mainnet", chainId: 2404, missingSecrets }), { headers });
  }

  const privateKey = privateKeyRaw.startsWith("0x") ? privateKeyRaw : "0x" + privateKeyRaw;
  if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    return new Response(JSON.stringify({ ready: false, error: "CAUSA_SIGNER_PRIVATE_KEY must be a 32-byte EVM private key (64 hex characters, optionally prefixed with 0x)." }), { status: 503, headers });
  }

  try {
    const provider = new JsonRpcProvider(rpcUrl, 2404, { staticNetwork: true });
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== 2404) {
      return new Response(JSON.stringify({ ready: false, error: "The configured RPC did not return EVM Chain ID 2404." }), { status: 409, headers });
    }

    const wallet = new Wallet(privateKey, provider);
    const balance = await provider.getBalance(wallet.address);
    let contractConfigured = false;
    let authorizedIssuer: boolean | null = null;
    let contractOwner: string | null = null;

    if (registryAddress) {
      if (!/^0x[0-9a-fA-F]{40}$/.test(registryAddress)) {
        return new Response(JSON.stringify({ ready: false, error: "ME_CAUSA_REGISTRY_ADDRESS is not a valid EVM address." }), { status: 503, headers });
      }
      const code = await provider.getCode(registryAddress);
      contractConfigured = code !== "0x";
      if (contractConfigured) {
        const registry = new Contract(registryAddress, registryAbi, provider);
        authorizedIssuer = await registry.authorizedIssuers(wallet.address);
        contractOwner = await registry.owner();
      }
    }

    return new Response(JSON.stringify({
      ready: Number(network.chainId) === 2404 && balance > 0n && contractConfigured && authorizedIssuer === true,
      network: "ME Hub Mainnet",
      rpcUrl,
      chainId: 2404,
      walletAddress: wallet.address,
      balanceWei: balance.toString(),
      balanceMEC: formatEther(balance),
      registryAddress: registryAddress || null,
      contractConfigured,
      authorizedIssuer,
      contractOwner,
      missingSecrets: [
        !registryAddress && "ME_CAUSA_REGISTRY_ADDRESS (add after deploying the registry)",
        registryAddress && !contractConfigured && "Registry contract bytecode not found at configured address"
      ].filter(Boolean),
      note: "Read-only status check. This function never signs or sends a transaction."
    }), { headers });
  } catch (error) {
    return new Response(JSON.stringify({
      ready: false,
      error: error instanceof Error ? error.message : "Mainnet wallet check failed",
      note: "Read-only check; the private key is never returned."
    }), { status: 400, headers });
  }
});