import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
import { Contract, ContractFactory, JsonRpcProvider, Wallet } from "https://esm.sh/ethers@6.13.5";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const abi=["function owner() view returns(address)","function authorizedIssuers(address) view returns(bool)"];
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"POST only."},405);
 try{
  const auth=req.headers.get("Authorization")||"",jwt=auth.startsWith("Bearer ")?auth.slice(7):"";
  if(!jwt)return reply({error:"Admin login required."},401);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const privateKey=Deno.env.get("CAUSA_SIGNER_PRIVATE_KEY"),rpcUrl=Deno.env.get("ME_EVM_RPC_URL");
  const networkMode=Deno.env.get("ME_EVM_NETWORK")||"";
  const chainIdRaw=Deno.env.get("ME_EVM_CHAIN_ID")||"";
  const chainId=Number(chainIdRaw);
  if(networkMode!=="mainnet")return reply({error:"Mainnet only: set ME_EVM_NETWORK=mainnet. Testnet deployment is disabled."},503);
  if(!chainIdRaw||!Number.isSafeInteger(chainId)||chainId<=0)return reply({error:"Set the official numeric ME Mainnet EVM Chain ID. No default is allowed."},503);
  if(Deno.env.get("ME_CONFIRM_MAINNET_DEPLOY")!=="YES")return reply({error:"Mainnet deployment is locked. Explicit deployment approval is required."},403);
  if(!url||!serviceKey||!privateKey||!rpcUrl)return reply({error:"CAUSA wallet or ME Network secrets are missing."},503);
  if(!rpcUrl.startsWith("https://"))return reply({error:"ME_EVM_RPC_URL must be the official HTTPS Mainnet endpoint."},503);
  const db=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:userData,error:userError}=await db.auth.getUser(jwt),user=userData?.user;
  if(userError||!user)return reply({error:"Session invalid or expired."},401);
  const {data:admin,error:adminError}=await db.from("causa_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(adminError)throw new Error("Unable to check administrator permission.");
  if(!admin)return reply({error:"This account is not authorized as a CAUSA administrator."},403);

  const {data:current,error:configError}=await db.from("causa_network_config").select("value").eq("key","registry_address").maybeSingle();
  if(configError)throw new Error("Could not read CAUSA network configuration.");
  const provider=new JsonRpcProvider(rpcUrl,chainId,{staticNetwork:true});
  const network=await provider.getNetwork();
  if(Number(network.chainId)!==chainId)return reply({error:"RPC chain ID does not match ME_EVM_CHAIN_ID."},409);
  if(current?.value){
    const code=await provider.getCode(current.value);
    if(code!=="0x"){
      const existing=new Contract(current.value,abi,provider);
      const issuer=await existing.authorizedIssuers(new Wallet(privateKey.startsWith("0x")?privateKey:"0x"+privateKey).address);
      return reply({deployed:true,alreadyDeployed:true,registryAddress:current.value,chainId,issuerAuthorized:issuer});
    }
  }
  const artifact=JSON.parse(await Deno.readTextFile(new URL("./registry-artifact.json",import.meta.url)));
  if(!artifact?.abi||typeof artifact.bytecode!=="string"||!artifact.bytecode.startsWith("0x"))return reply({error:"Compiled registry bytecode artifact is missing."},503);
  const signer=new Wallet(privateKey.startsWith("0x")?privateKey:"0x"+privateKey,provider);
  const factory=new ContractFactory(artifact.abi,artifact.bytecode,signer);
  const deployTx=await factory.getDeployTransaction();
  const gas=await provider.estimateGas({from:signer.address,data:deployTx.data});
  const fees=await provider.getFeeData();
  const unitFee=fees.maxFeePerGas||fees.gasPrice;
  if(!unitFee)return reply({error:"ME Network did not return gas pricing."},503);
  const balance=await provider.getBalance(signer.address),required=gas*unitFee;
  if(balance<required)return reply({error:"CAUSA wallet has insufficient native ME Mainnet gas currency for deployment.",walletAddress:signer.address,balanceWei:balance.toString(),estimatedGas:gas.toString(),estimatedCostWei:required.toString()},402);
  const contract=await factory.deploy();
  const deploymentTx=contract.deploymentTransaction();
  await contract.waitForDeployment();
  const address=await contract.getAddress(),receipt=deploymentTx?.hash?await provider.getTransactionReceipt(deploymentTx.hash):null;
  const deployed=new Contract(address,abi,provider);
  const issuerAuthorized=await deployed.authorizedIssuers(signer.address);
  if(!issuerAuthorized)throw new Error("Registry deployed but CAUSA signer is not authorized by its constructor.");
  const now=new Date().toISOString();
  const {error:saveError}=await db.from("causa_network_config").upsert({key:"registry_address",value:address,updated_by:user.id,updated_at:now});
  if(saveError)throw new Error("Contract deployed but its address could not be saved in Supabase. Address: "+address);
  await db.from("causa_network_config").upsert({key:"registry_deployment_tx",value:deploymentTx?.hash||"",updated_by:user.id,updated_at:now});
  return reply({deployed:true,registryAddress:address,deploymentTx:deploymentTx?.hash||null,chainId,walletAddress:signer.address,issuerAuthorized:issuerAuthorized,blockNumber:receipt?.blockNumber||null});
 }catch(e){console.error("causa-deploy-registry:",e instanceof Error?e.message:"unknown");return reply({error:e instanceof Error?e.message:"Contract deployment failed."},400);}
});
