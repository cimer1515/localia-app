export function getMEChainId(env = {}) {
  const raw = env.VITE_ME_EVM_CHAIN_ID ?? "400";
  const chainId = Number(raw);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    throw new Error("VITE_ME_EVM_CHAIN_ID must be a positive integer.");
  }
  return chainId;
}
