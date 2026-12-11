export const ME_TESTNET_CHAIN_ID = 400;
export const ME_TESTNET_RPC_URL = "http://118.175.0.249:8545";

export function getMEChainId(env = {}) {
  const raw = env.VITE_ME_EVM_CHAIN_ID;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const chainId = Number(raw);
  if (!Number.isSafeInteger(chainId) || chainId !== ME_TESTNET_CHAIN_ID) {
    throw new Error("Causa hackathon mode accepts only ME Network Testnet EVM Chain ID 400.");
  }
  return chainId;
}
