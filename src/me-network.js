import { BrowserProvider, Contract, keccak256, parseEther } from "ethers";
import { getMEChainId } from "./me-network-config.js";

const registryAbi = [
  "function owner() view returns (address)",
  "function authorizedIssuers(address) view returns (bool)",
  "function setIssuer(address issuer, bool authorized)",
  "function registerCredential(bytes32 credentialId,bytes32 documentHash)",
  "function verifyCredential(bytes32 credentialId,bytes32 documentHash) view returns (bool valid,address issuer,uint64 issuedAt,bool revoked)",
  "function revokeCredential(bytes32 credentialId)"
];

// Meta Earth JS SDK's published EVM testnet configuration: chain ID 400.
// Wallet connection uses the wallet's EIP-1193 provider; never import keys or request a seed phrase.
const expectedChainId = getMEChainId(import.meta.env);
const expectedIssuer = import.meta.env.VITE_ME_ISSUER_WALLET || "";
const registryAddress = import.meta.env.VITE_CAUSA_REGISTRY_ADDRESS || "";
const network = {
  chainId: "0x190",
  chainName: "Meta Earth Testnet (EVM)",
  nativeCurrency: { name: "MEC", symbol: "MEC", decimals: 18 },
  rpcUrls: [import.meta.env.VITE_ME_EVM_RPC_URL || "https://beta-hub-8545.explorer-testnet.me"],
  blockExplorerUrls: ["https://www.explorer-testnet.me/"]
};

let browserProvider;
let walletProvider;
let connectedAddress = "";
let connectedProviderName = "ME Pass / EVM wallet";
let connectedChainId = null;

function isProvider(p) {
  return !!p && typeof p.request === "function";
}

async function discoverWalletProvider() {
  const found = new Map();
  const add = (provider, info = {}) => {
    if (isProvider(provider)) found.set(provider, { provider, info });
  };

  const injected = window.ethereum;
  if (Array.isArray(injected?.providers)) injected.providers.forEach(p => add(p, { name: p?.name || p?.walletName || "" }));
  else add(injected, { name: injected?.name || injected?.walletName || "" });

  // EIP-6963 allows several browser wallets to announce themselves without
  // overwriting window.ethereum. Prefer an explicitly identified ME Pass provider.
  const listener = event => {
    const detail = event?.detail;
    if (detail?.provider) add(detail.provider, detail.info || {});
  };
  window.addEventListener("eip6963:announceProvider", listener);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(resolve => setTimeout(resolve, 250));
  window.removeEventListener("eip6963:announceProvider", listener);

  const candidates = [...found.values()];
  if (!candidates.length) {
    throw new Error("No detecté una wallet EVM. Abre CAUSA dentro del navegador de ME Pass o instala/activa el proveedor EVM compatible de ME Pass.");
  }
  const mePass = candidates.find(({ info }) => /me\s*pass|meta\s*earth|metaearth/i.test(String(info.name || info.rdns || "")));
  if (mePass) return mePass;
  if (candidates.length === 1) return candidates[0];
  throw new Error("Hay varias wallets disponibles y no pude identificar ME Pass. Desactiva temporalmente las otras extensiones o abre CAUSA desde ME Pass.");
}

async function ensureMEChain(provider) {
  const targetId = expectedChainId;
  if (!Number.isInteger(targetId) || targetId <= 0) throw new Error("Chain ID de ME Network inválido.");
  const targetHex = "0x" + targetId.toString(16);
  let current = Number.parseInt(await provider.request({ method: "eth_chainId" }), 16);
  if (current === targetId) return current;

  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: targetHex }] });
  } catch (switchError) {
    if (Number(switchError?.code) !== 4902) {
      if (Number(switchError?.code) === 4001) throw new Error("Cancelaste el cambio de red en ME Pass. Selecciona Meta Earth Testnet y vuelve a conectar.");
      throw new Error(switchError?.message || "No se pudo cambiar a la red ME Network.");
    }
    if (targetId !== 400) throw new Error("ME Network no está añadida en ME Pass. Añade la red EVM oficial y vuelve a conectar.");
    try {
      await provider.request({ method: "wallet_addEthereumChain", params: [{ ...network, chainId: targetHex }] });
      await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: targetHex }] });
    } catch (addError) {
      throw new Error(addError?.message || "ME Pass no pudo añadir automáticamente Meta Earth Testnet. Añade la red EVM oficial en ME Pass y vuelve a conectar.");
    }
  }
  current = Number.parseInt(await provider.request({ method: "eth_chainId" }), 16);
  if (current !== targetId) throw new Error("La wallet no quedó conectada a la red ME Network esperada.");
  return current;
}

async function activateProvider(provider, info, address, switchNetwork = true) {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address || "")) throw new Error("ME Pass no autorizó una dirección EVM válida.");
  const currentChainId = Number.parseInt(await provider.request({ method: "eth_chainId" }), 16);
  const chainId = switchNetwork ? await ensureMEChain(provider) : currentChainId;
  if (expectedIssuer && /^0x[a-fA-F0-9]{40}$/.test(expectedIssuer) && address.toLowerCase() !== expectedIssuer.toLowerCase()) {
    throw new Error("La cuenta de ME Pass no coincide con la wallet emisora autorizada para CAUSA.");
  }
  walletProvider = provider;
  browserProvider = new BrowserProvider(provider);
  connectedAddress = address;
  connectedChainId = chainId;
  connectedProviderName = String(info.name || "ME Pass");
  provider.on?.("accountsChanged", accounts => {
    const next = accounts?.[0] || "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(next)) disconnectMEWallet();
    else {
      connectedAddress = next;
      browserProvider = new BrowserProvider(provider);
    }
  });
  provider.on?.("chainChanged", chainHex => {
    connectedChainId = Number.parseInt(chainHex, 16);
    browserProvider = new BrowserProvider(provider);
  });
  return { address, chainId, providerName: connectedProviderName };
}

/** Reacquires a previously authorized wallet without showing a permission prompt. */
export async function restoreMEWalletConnection() {
  try {
    const { provider, info } = await discoverWalletProvider();
    const accounts = await provider.request({ method: "eth_accounts" });
    if (!accounts?.length) return null;
    const currentChainId = Number.parseInt(await provider.request({ method: "eth_chainId" }), 16);
    if (currentChainId !== expectedChainId) return null;
    return await activateProvider(provider, info, accounts[0], false);
  } catch {
    return null;
  }
}

export async function connectMEWallet() {
  if (walletProvider && connectedAddress) {
    const existing = await walletProvider.request({ method: "eth_accounts" });
    if (existing?.[0] && existing[0].toLowerCase() === connectedAddress.toLowerCase()) {
      const chainId = await ensureMEChain(walletProvider);
      connectedChainId = chainId;
      return { address: connectedAddress, chainId, providerName: connectedProviderName };
    }
  }
  const { provider, info } = await discoverWalletProvider();
  let accounts = await provider.request({ method: "eth_accounts" });
  if (!accounts?.length) accounts = await provider.request({ method: "eth_requestAccounts" });
  if (!accounts?.length) throw new Error("ME Pass no autorizó una dirección EVM válida.");
  return await activateProvider(provider, info, accounts[0], true);
}

export function getConnectedAddress() { return connectedAddress; }
export function getMEWalletStatus() {
  return { connected: Boolean(walletProvider && connectedAddress), address: connectedAddress, chainId: connectedChainId, providerName: connectedProviderName };
}
export function disconnectMEWallet() {
  browserProvider = undefined;
  walletProvider = undefined;
  connectedAddress = "";
  connectedChainId = null;
}

export async function assertCAUSARegistryReady() {
  if (!browserProvider || !connectedAddress) throw new Error("Conecta primero ME Pass a ME Network.");
  if (!/^0x[a-fA-F0-9]{40}$/.test(registryAddress)) throw new Error("El contrato CAUSA aún no está desplegado/configurado. No se enviará ninguna transacción.");
  const code = await browserProvider.getCode(registryAddress);
  if (!code || code === "0x") throw new Error("No hay contrato CAUSA desplegado en la dirección configurada. No se enviará ninguna transacción.");
  return registryAddress;
}

async function getRegistry(write = false) {
  if (!browserProvider || !connectedAddress) throw new Error("Conecta primero ME Pass a ME Network.");
  if (!/^0x[a-fA-F0-9]{40}$/.test(registryAddress)) throw new Error("El contrato CAUSA todavía no está configurado. Conecta ME Pass después de desplegar el registro.");
  const signerOrProvider = write ? await browserProvider.getSigner() : browserProvider;
  return new Contract(registryAddress, registryAbi, signerOrProvider);
}

export function createCredentialId() {
  return keccak256(crypto.getRandomValues(new Uint8Array(32)));
}

export async function registerDocumentHash(credentialId, documentHash) {
  const registry = await getRegistry(true);
  const normalizedHash = String(documentHash || "").startsWith("0x") ? documentHash : "0x" + documentHash;
  const tx = await registry.registerCredential(credentialId, normalizedHash);
  return await tx.wait();
}

/** Sends 0.000001 native ME to the connected wallet itself, with SHA-256 in calldata.
 * Gas is separate. The user must review and approve the transaction in ME Pass.
 */
export async function registerHashSelfTransfer(documentHash) {
  if (!browserProvider || !connectedAddress) throw new Error("Conecta primero ME Pass a ME Network.");
  await assertCAUSARegistryReady();
  const hash = String(documentHash || "").replace(/^0x/i, "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("El SHA-256 debe contener exactamente 32 bytes.");
  const signer = await browserProvider.getSigner();
  const tx = await signer.sendTransaction({ to: connectedAddress, value: parseEther("0.000001"), data: "0x" + hash });
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error("La transacción de registro no se confirmó correctamente.");
  const networkInfo = await browserProvider.getNetwork();
  return { hash: receipt.hash, chainId: Number(networkInfo.chainId), address: connectedAddress };
}

export async function verifyDocumentHash(credentialId, documentHash) {
  const registry = await getRegistry(false);
  const normalizedHash = String(documentHash || "").startsWith("0x") ? documentHash : "0x" + documentHash;
  return await registry.verifyCredential(credentialId, normalizedHash);
}
export async function authorizeIssuer(issuerAddress) {
  const registry = await getRegistry(true);
  const tx = await registry.setIssuer(issuerAddress, true);
  return await tx.wait();
}
export async function revokeCredential(credentialId) {
  const registry = await getRegistry(true);
  const tx = await registry.revokeCredential(credentialId);
  return await tx.wait();
}
