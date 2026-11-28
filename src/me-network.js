import { BrowserProvider, Contract, keccak256, parseEther } from "ethers";

const registryAbi = [
  "function owner() view returns (address)",
  "function authorizedIssuers(address) view returns (bool)",
  "function setIssuer(address issuer, bool authorized)",
  "function registerCredential(bytes32 credentialId, bytes32 documentHash)",
  "function verifyCredential(bytes32 credentialId, bytes32 documentHash) view returns (bool valid, address issuer, uint64 issuedAt, bool revoked)",
  "function revokeCredential(bytes32 credentialId)"
];

const chainIdSetting = import.meta.env.VITE_ME_EVM_CHAIN_ID;
const expectedChainId = chainIdSetting ? Number(chainIdSetting) : null;
const expectedIssuer = import.meta.env.VITE_ME_ISSUER_WALLET || "";
const registryAddress = import.meta.env.VITE_CAUSA_REGISTRY_ADDRESS || "";

let browserProvider;
let connectedAddress = "";

export async function connectMEWallet() {
  if (!window.ethereum) throw new Error("No se detectó una wallet EVM. Instala o abre MetaMask/ME Pass compatible.");
  if (!Number.isInteger(expectedChainId) || expectedChainId <= 0) throw new Error("Configura VITE_ME_EVM_CHAIN_ID con el Chain ID oficial de la red ME antes de conectar.");
  if (!/^0x[a-fA-F0-9]{40}$/.test(expectedIssuer)) throw new Error("Configura VITE_ME_ISSUER_WALLET con la dirección pública emisora antes de iniciar la transacción.");
  browserProvider = new BrowserProvider(window.ethereum);
  const accounts = await browserProvider.send("eth_requestAccounts", []);
  if (!accounts?.length) throw new Error("No se autorizó ninguna cuenta.");
  const network = await browserProvider.getNetwork();
  if (Number(network.chainId) !== expectedChainId) {
    throw new Error(`La wallet está en chain ID ${network.chainId}. CAUSA espera ${expectedChainId}. Selecciona la red ME Network correcta.`);
  }
  connectedAddress = accounts[0];
  if (connectedAddress.toLowerCase() !== expectedIssuer.toLowerCase()) throw new Error("La wallet conectada no coincide con la dirección emisora configurada para CAUSA.");
  return { address: connectedAddress, chainId: Number(network.chainId) };
}

export function getConnectedAddress() {
  return connectedAddress;
}

async function getRegistry(write = false) {
  if (!browserProvider || !connectedAddress) throw new Error("Conecta primero tu wallet a ME Network.");
  if (!registryAddress) throw new Error("Falta configurar VITE_CAUSA_REGISTRY_ADDRESS después de desplegar el contrato.");
  const signerOrProvider = write ? await browserProvider.getSigner() : browserProvider;
  return new Contract(registryAddress, registryAbi, signerOrProvider);
}

export function createCredentialId() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  return keccak256(randomBytes);
}

export async function registerDocumentHash(credentialId, documentHash) {
  const registry = await getRegistry(true);
  const normalizedHash = String(documentHash || "").startsWith("0x") ? documentHash : "0x" + documentHash;
  const tx = await registry.registerCredential(credentialId, normalizedHash);
  return await tx.wait();
}

/** Registers the certificate SHA-256 in a native self-transfer.
 * Sends 0.000001 native ME value to the connected wallet itself and places
 * the 32-byte SHA-256 digest in transaction calldata. Gas is charged separately.
 */
export async function registerHashSelfTransfer(documentHash) {
  if (!browserProvider || !connectedAddress) throw new Error("Conecta primero tu wallet a ME Network.");
  const hash = String(documentHash || "").replace(/^0x/i, "").toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("El SHA-256 debe contener exactamente 32 bytes.");
  const signer = await browserProvider.getSigner();
  const tx = await signer.sendTransaction({
    to: connectedAddress,
    value: parseEther("0.000001"),
    data: "0x" + hash
  });
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error("La transacción de registro no se confirmó correctamente.");
  const network = await browserProvider.getNetwork();
  return { hash: receipt.hash, chainId: Number(network.chainId), address: connectedAddress };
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
