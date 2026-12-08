export function getMEChainId(env = {}) {
  const raw = env.VITE_ME_EVM_CHAIN_ID;
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  const chainId = Number(raw);
  if (!Number.isSafeInteger(chainId) || chainId <= 0) {
    throw new Error("VITE_ME_EVM_CHAIN_ID must be a confirmed positive Mainnet EVM chain ID.");
  }
  return chainId;
}
