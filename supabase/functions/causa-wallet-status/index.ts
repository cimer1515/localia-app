import "jsr:@supabase/functions-js/edge-runtime.d.ts";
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
  const expectedChainId = Number(Deno.env.get("ME_EVM_CHAIN_ID") || "400");
  const registryAddress = Deno.env.get("ME_CAUSA_REGISTRY_ADDRESS") || "";
  const txValueWei = Deno.env.get("ME_TX_VALUE_WEI") || "1000000000000";
  const missingSecrets = [
    !privateKey && "CAUSA_SIGNER_PRIVATE_KEY",
    !rpcUrl && "ME_EVM_RPC_URL",
    !registryAddress && "ME_CAUSA_REGISTRY_ADDRESS"
  ].filter(Boolean);

  if (missingSecrets.length) return new Response(JSON.stringify({ ready: false, missingSecrets }), { headers });

  try {
    const provider = new JsonRpcProvider(rpcUrl, expectedChainId);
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
