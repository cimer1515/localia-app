import "dotenv/config";
import fs from "node:fs";
import { JsonRpcProvider, Wallet, ContractFactory } from "ethers";

const networkMode = process.env.ME_EVM_NETWORK;
if (networkMode !== "testnet") throw new Error("Causa deployment is restricted to ME Network Testnet for hackathon validation.");
if (process.env.ME_CONFIRM_TESTNET_DEPLOY !== "YES") throw new Error("Testnet deployment blocked. Set ME_CONFIRM_TESTNET_DEPLOY=YES only after verifying the testnet deployer wallet and test MEC balance.");
const rpcUrl = process.env.ME_EVM_RPC_URL;
const privateKey = process.env.ME_DEPLOYER_PRIVATE_KEY;
const chainIdSetting = process.env.ME_EVM_CHAIN_ID;
if (!chainIdSetting || !/^\\d+$/.test(chainIdSetting) || Number(chainIdSetting) !== 400) {
  throw new Error("ME_EVM_CHAIN_ID must be exactly 400 for ME Network Testnet.");
}
if (rpcUrl !== "http://118.175.0.249:8545" || !privateKey) {
  throw new Error("Set the official ME Network Testnet RPC and ME_DEPLOYER_PRIVATE_KEY in local .env.");
}
if (!fs.existsSync("artifacts/CausaCredentialRegistry.json")) {
  throw new Error("Run npm run compile:contract first.");
}
const artifact = JSON.parse(fs.readFileSync("artifacts/CausaCredentialRegistry.json", "utf8"));
const provider = new JsonRpcProvider(rpcUrl, 400, { staticNetwork: true });
const network = await provider.getNetwork();
if (Number(network.chainId) !== 400) throw new Error(`RPC chainId ${network.chainId} is not ME Network Testnet (400).`);
const wallet = new Wallet(privateKey, provider);
console.log("Deploying CausaCredentialRegistry to ME Network Testnet from:", wallet.address);
const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);
const contract = await factory.deploy();
await contract.waitForDeployment();
console.log("CausaCredentialRegistry:", await contract.getAddress());
console.log("Deployment transaction:", contract.deploymentTransaction()?.hash);
console.log("Verify the address and transaction in the ME Network Testnet explorer before configuring Supabase.");
