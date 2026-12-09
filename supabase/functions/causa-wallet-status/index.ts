import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { JsonRpcProvider, Wallet, Contract, formatEther } from "npm:ethers@6.17.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const abi = [
  "function authorizedIssuers(address) view returns (bool)",
  "function owner() view returns (address)"
];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  const privateKey = Deno.env.get("CAUSA_SIGNER_PRIVATE_KEY") || "";
  const rpcUrl = Deno.env.get("ME_EVM_RPC_URL") || "";
  const expectedChainIdRaw = Deno.env.get("ME_EVM_CHAIN_ID") || "";
  const expectedChainId = Number(expectedChainIdRaw);
  const networkMode = Deno.env.get("ME_EVM_NETWORK") || "";
  const registrySecret = Deno.env.get("ME_CAUSA_REGISTRY_ADDRESS") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const txValueWei = Deno.env.get("ME_TX_VALUE_WEI") || "1000000000000";
  const missingSecrets = [
    !privateKey && "CAUSA_SIGNER_PRIVATE_KEY",
    !rpcUrl && "ME_EVM_RPC_URL",
    networkMode !== "testnet" && "ME_EVM_NETWORK=testnet",
    expectedChainIdRaw !== "400" && "ME_EVM_CHAIN_ID=400",
    rpcUrl !== "http://118.175.0.249:8545" && "official ME Testnet RPC",
    (!/^\d+$/.test(expectedChainIdRaw) || !Number.isSafeInteger(expectedChainId) || expectedChainId <= 0) && "ME_EVM_CHAIN_ID",
    !supabaseUrl && "SUPABASE_URL",
    !serviceKey && "SUPABASE_SERVICE_ROLE_KEY"
  ].filter(Boolean);

  if (missingSecrets.length) return new Response(JSON.stringify({ ready: false, missingSecrets }), { headers });

  try {
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: config } = await db.from("causa_network_config").select("value").eq("key", "registry_address").maybeSingle();
    const registryAddress = registrySecret || config?.value || "";
    if (!registryAddress) return new Response(JSON.stringify({ ready: false, missingSecrets: ["ME_CAUSA_REGISTRY_ADDRESS (deploy registry first)"] }), { headers });
    if (networkMode !== "testnet" || expectedChainId !== 400 || rpcUrl !== "http://118.175.0.249:8545") {
      return new Response(JSON.stringify({ ready: false, error: "Causa wallet status is restricted to ME Network Testnet (Chain ID 400)." }), { headers });
    }
    const provider = new JsonRpcProvider(rpcUrl, 400, { staticNetwork: true });
    const wallet = new Wallet(privateKey, provider);
    const network = await provider.getNetwork();
    const code = await provider.getCode(registryAddress);
    const balance = await provider.getBalance(wallet.address);
    const contractConfigured = code !== "0x";
    let authorizedIssuer: boolean | null = null;
    let contractOwner: string | null = null;

    if (contractConfigured) {
      const registry = new Contract(registryAddress, abi, provider);
      try {
        authorizedIssuer = await registry.authorizedIssuers(wallet.address);
      } catch {
        try {
          contractOwner = await registry.owner();
          authorizedIssuer = contractOwner.toLowerCase() === wallet.address.toLowerCase();
        } catch {
          authorizedIssuer = null;
        }
      }
    }

    const chainId = Number(network.chainId);
    return new Response(JSON.stringify({
      ready: chainId === expectedChainId && contractConfigured && authorizedIssuer === true,
      walletAddress: wallet.address,
      chainId,
      expectedChainId,
      balanceWei: balance.toString(),
      balanceNative: formatEther(balance),
      txValueWei,
      registryAddress,
      contractConfigured,
      authorizedIssuer,
      contractOwner,
      note: "Read-only wallet configuration check. This function never signs or sends transactions."
    }), { headers });
  } catch (error) {
    return new Response(JSON.stringify({
      ready: false,
      error: error instanceof Error ? error.message : "Configuration check failed",
      note: "Never send a private key in a request."
    }), { headers });
  }
});
