import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { Contract, ContractFactory, JsonRpcProvider, Wallet, formatEther } from "npm:ethers@6.17.0";
import solc from "npm:solc@0.8.30";
const CORS={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...CORS,"Content-Type":"application/json"}});
const SOURCE="// SPDX-License-Identifier: MIT\npragma solidity ^0.8.24;\ncontract CausaCredentialRegistry {\n    address public owner;\n    struct Credential { bytes32 documentHash; address issuer; uint64 issuedAt; bool revoked; }\n    mapping(address => bool) public authorizedIssuers;\n    mapping(bytes32 => Credential) private credentials;\n    event IssuerAuthorizationChanged(address indexed issuer, bool authorized);\n    event CredentialRegistered(bytes32 indexed credentialId, bytes32 indexed documentHash, address indexed issuer, uint64 issuedAt);\n    event CredentialRevoked(bytes32 indexed credentialId, address indexed issuer);\n    modifier onlyOwner(){require(msg.sender==owner,\"CAUSA: owner only\");_;}\n    modifier onlyIssuer(){require(authorizedIssuers[msg.sender],\"CAUSA: issuer not authorized\");_;}\n    constructor(){owner=msg.sender;authorizedIssuers[msg.sender]=true;emit IssuerAuthorizationChanged(msg.sender,true);}\n    function transferOwnership(address newOwner) external onlyOwner {require(newOwner!=address(0),\"CAUSA: zero owner\");owner=newOwner;}\n    function setIssuer(address issuer,bool authorized) external onlyOwner {require(issuer!=address(0),\"CAUSA: zero issuer\");authorizedIssuers[issuer]=authorized;emit IssuerAuthorizationChanged(issuer,authorized);}\n    function registerCredential(bytes32 credentialId,bytes32 documentHash) external onlyIssuer {\n      require(credentialId!=bytes32(0),\"CAUSA: empty ID\");require(documentHash!=bytes32(0),\"CAUSA: empty hash\");\n      require(credentials[credentialId].issuedAt==0,\"CAUSA: already registered\");\n      credentials[credentialId]=Credential(documentHash,msg.sender,uint64(block.timestamp),false);\n      emit CredentialRegistered(credentialId,documentHash,msg.sender,uint64(block.timestamp));\n    }\n    function revokeCredential(bytes32 credentialId) external {\n      Credential storage c=credentials[credentialId];require(c.issuedAt!=0,\"CAUSA: unknown credential\");\n      require(msg.sender==c.issuer||msg.sender==owner,\"CAUSA: not issuer or owner\");\n      require(!c.revoked,\"CAUSA: already revoked\");c.revoked=true;emit CredentialRevoked(credentialId,msg.sender);\n    }\n    function verifyCredential(bytes32 credentialId,bytes32 documentHash) external view returns(bool valid,address issuer,uint64 issuedAt,bool revoked){\n      Credential storage c=credentials[credentialId];bool exists=c.issuedAt!=0;\n      valid=exists&&c.documentHash==documentHash&&!c.revoked;return(valid,c.issuer,c.issuedAt,c.revoked);\n    }\n    function getCredential(bytes32 credentialId) external view returns(bytes32 documentHash,address issuer,uint64 issuedAt,bool revoked){\n      Credential storage c=credentials[credentialId];return(c.documentHash,c.issuer,c.issuedAt,c.revoked);\n    }\n}";
const ABI=["function owner() view returns(address)","function authorizedIssuers(address) view returns(bool)"];
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const auth=req.headers.get("Authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!jwt)return reply({error:"Admin login required."},401);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const privateKey=Deno.env.get("CAUSA_SIGNER_PRIVATE_KEY"),rpcUrl=Deno.env.get("ME_EVM_RPC_URL");
  if(Deno.env.get("ME_EVM_NETWORK")!=="mainnet"||Deno.env.get("ME_EVM_CHAIN_ID")!=="2404"||rpcUrl!=="https://hub-json-rpc.me-network.me")
    return reply({error:"CAUSA is locked to ME Hub Mainnet (Chain ID 2404)."},503);
  if(!url||!serviceKey||!privateKey)return reply({error:"Supabase or CAUSA signer secrets are missing."},503);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:ud,error:ue}=await db.auth.getUser(jwt),user=ud?.user;
  if(ue||!user)return reply({error:"Session invalid or expired."},401);
  const {data:admin,error:ae}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(ae)throw new Error("Could not verify CAUSA administrator.");
  if(!admin)return reply({error:"This account is not a CAUSA administrator."},403);
  const pk=privateKey.startsWith("0x")?privateKey:"0x"+privateKey;
  if(!/^0x[0-9a-fA-F]{64}$/.test(pk))return reply({error:"CAUSA_SIGNER_PRIVATE_KEY must contain 64 hexadecimal characters."},503);
  const provider=new JsonRpcProvider(rpcUrl,2404,{staticNetwork:true});
  const network=await provider.getNetwork();
  if(Number(network.chainId)!==2404)return reply({error:"RPC chain ID is not 2404."},409);
  const signer=new Wallet(pk,provider);
  const {data:existing,error:ce}=await db.from("causa_network_config").select("value").eq("key","registry_address").maybeSingle();
  if(ce)throw new Error("Could not read registry configuration.");
  if(existing?.value){
    const code=await provider.getCode(existing.value);
    if(code!=="0x"){
      const c=new Contract(existing.value,ABI,provider);
      return reply({deployed:true,alreadyDeployed:true,registryAddress:existing.value,walletAddress:signer.address,chainId:2404,issuerAuthorized:await c.authorizedIssuers(signer.address),owner:await c.owner()});
    }
  }
  const input={language:"Solidity",sources:{"CausaCredentialRegistry.sol":{content:SOURCE}},settings:{optimizer:{enabled:true,runs:200},evmVersion:"paris",outputSelection:{"*":{"*":["abi","evm.bytecode.object"]}}}};
  const compiled=JSON.parse(solc.compile(JSON.stringify(input)));
  const errors=(compiled.errors||[]).filter((e:any)=>e.severity==="error");
  if(errors.length)return reply({error:"Registry Solidity compilation failed.",details:errors.map((e:any)=>e.formattedMessage)},500);
  const artifact=compiled.contracts["CausaCredentialRegistry.sol"].CausaCredentialRegistry;
  if(!artifact?.evm?.bytecode?.object)throw new Error("Compiled registry bytecode is empty.");
  const factory=new ContractFactory(artifact.abi,"0x"+artifact.evm.bytecode.object,signer);
  const deployTx=await factory.getDeployTransaction();
  const gas=await provider.estimateGas({from:signer.address,data:deployTx.data});
  const fees=await provider.getFeeData(),unitFee=fees.maxFeePerGas||fees.gasPrice;
  if(!unitFee)throw new Error("ME Hub did not return gas pricing.");
  const balance=await provider.getBalance(signer.address),required=gas*unitFee;
  if(balance<required)return reply({error:"Insufficient MEC for deploying CAUSA Registry.",walletAddress:signer.address,balanceMEC:formatEther(balance),estimatedGas:gas.toString(),estimatedCostMEC:formatEther(required)},402);
  const contract=await factory.deploy();const tx=contract.deploymentTransaction();
  await contract.waitForDeployment();const address=await contract.getAddress();
  const deployed=new Contract(address,ABI,provider),authorized=await deployed.authorizedIssuers(signer.address);
  if(!authorized)throw new Error("The deployer is not authorized by the registry constructor.");
  const now=new Date().toISOString();
  const {error:save}=await db.from("causa_network_config").upsert({key:"registry_address",value:address,updated_by:user.id,updated_at:now});
  if(save)throw new Error("Registry deployed but its address could not be saved to Supabase: "+address);
  const {error:txSave}=await db.from("causa_network_config").upsert({key:"registry_deployment_tx",value:tx?.hash||"",updated_by:user.id,updated_at:now});
  if(txSave)console.error("Registry deployment tx hash save failed.");
  const receipt=tx?.hash?await provider.getTransactionReceipt(tx.hash):null;
  return reply({deployed:true,registryAddress:address,deploymentTx:tx?.hash||null,blockNumber:receipt?.blockNumber||null,walletAddress:signer.address,chainId:2404,issuerAuthorized:authorized});
 }catch(e){console.error("causa-deploy-registry",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Registry deployment failed."},400);}
});