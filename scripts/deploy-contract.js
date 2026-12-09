import "dotenv/config";
import fs from "node:fs";
import { JsonRpcProvider, Wallet, ContractFactory } from "ethers";

const networkMode = process.env.ME_EVM_NETWORK || "testnet";
if (networkMode !== "testnet") throw new Error("Causa hackathon deployments are restricted to ME Network Testnet.");
const rpcUrl = process.env.ME_EVM_RPC_URL || "http://118.175.0.249:8545";
const privateKey = process.env.ME_DEPLOYER_PRIVATE_KEY;
const expectedChainId = 400;
if (process.env.ME_EVM_CHAIN_ID && process.env.ME_EVM_CHAIN_ID !== "400") {
  throw new Error("ME_EVM_CHAIN_ID must be 400 for ME Network Testnet.");
}
if (!privateKey) {
  throw new Error("Set ME_DEPLOYER_PRIVATE_KEY in your local .env file. Never commit or share it.");
}
if (!fs.existsSync("artifacts/CausaCredentialRegistry.json")) {
  throw new Error("Run npm run compile:contract first.");
}
const artifact = JSON.parse(fs.readFileSync("artifacts/CausaCredentialRegistry.json", "utf8"));
const provider = new JsonRpcProvider(rpcUrl, expectedChainId, { staticNetwork: true });
const network = await provider.getNetwork();
if (Number(network.chainId) !== expectedChainId) {
  throw new Error(`RPC chainId ${network.chainId} does not match ME Network Testnet chain ID 400.`);
}
const wallet = new Wallet(privateKey.startsWith("0x") ? privateKey : "0x" + privateKey, provider);
console.log("Deploying CausaCredentialRegistry to ME Network Testnet from:", wallet.address);
const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);
const contract = await factory.deploy();
await contract.waitForDeployment();
console.log("CausaCredentialRegistry:", await contract.getAddress());
console.log("Deployment transaction:", contract.deploymentTransaction()?.hash);
console.log("Save the verified address in ME_CAUSA_REGISTRY_ADDRESS / VITE_CAUSA_REGISTRY_ADDRESS.");
