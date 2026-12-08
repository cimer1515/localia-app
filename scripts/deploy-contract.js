import "dotenv/config";
import fs from "node:fs";
import { JsonRpcProvider, Wallet, ContractFactory } from "ethers";

const networkMode = process.env.ME_EVM_NETWORK;
if (networkMode !== "mainnet") throw new Error("Causa is configured for ME Network Mainnet only. Set ME_EVM_NETWORK=mainnet after Meta Earth confirms the official EVM endpoint and chain ID.");
if (process.env.ME_CONFIRM_MAINNET_DEPLOY !== "YES") throw new Error("Mainnet deployment blocked. Set ME_CONFIRM_MAINNET_DEPLOY=YES only after verifying the official ME Mainnet RPC, EVM chain ID, deployer wallet and gas.");
const rpcUrl = process.env.ME_EVM_RPC_URL;
const privateKey = process.env.ME_DEPLOYER_PRIVATE_KEY;
const chainIdSetting = process.env.ME_EVM_CHAIN_ID;
if (!chainIdSetting || !/^\\d+$/.test(chainIdSetting)) {
  throw new Error("Set ME_EVM_CHAIN_ID to the confirmed numeric ME Network Mainnet EVM chain ID.");
}
const expectedChainId = Number(chainIdSetting);
if (!Number.isSafeInteger(expectedChainId) || expectedChainId <= 0) {
  throw new Error("ME_EVM_CHAIN_ID must be a positive safe integer.");
}
if (!rpcUrl || !privateKey) {
  throw new Error("Set ME_EVM_RPC_URL and ME_DEPLOYER_PRIVATE_KEY in your local .env file.");
}
if (!fs.existsSync("artifacts/CausaCredentialRegistry.json")) {
  throw new Error("Run npm run compile:contract first.");
}
const artifact = JSON.parse(fs.readFileSync("artifacts/CausaCredentialRegistry.json", "utf8"));
const provider = new JsonRpcProvider(rpcUrl, expectedChainId, { staticNetwork: true });
const network = await provider.getNetwork();
if (Number(network.chainId) !== expectedChainId) {
  throw new Error(`RPC chainId ${network.chainId} does not match configured ME_EVM_CHAIN_ID ${expectedChainId}.`);
}
const wallet = new Wallet(privateKey, provider);
console.log("Deploying from:", wallet.address, "chainId:", network.chainId.toString());
const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);
const contract = await factory.deploy();
await contract.waitForDeployment();
console.log("CausaCredentialRegistry:", await contract.getAddress());
console.log("Deployment transaction:", contract.deploymentTransaction()?.hash);
console.log("Add this address to ME_CAUSA_REGISTRY_ADDRESS / VITE_CAUSA_REGISTRY_ADDRESS only after verifying the deployment.");
