import fs from "node:fs";
import path from "node:path";

const sourcePath = path.resolve("artifacts/CausaCredentialRegistry.json");
const destinationPath = path.resolve("supabase/functions/causa-deploy-registry/registry-artifact.json");

if (!fs.existsSync(sourcePath)) {
  throw new Error("Compiled contract artifact is missing. Run npm run compile:contract first.");
}

const artifact = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
if (!Array.isArray(artifact.abi) || typeof artifact.bytecode !== "string" || !artifact.bytecode.startsWith("0x")) {
  throw new Error("Compiled contract artifact is invalid: ABI or bytecode is missing.");
}

fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
fs.writeFileSync(destinationPath, JSON.stringify({
  contractName: artifact.contractName || "CausaCredentialRegistry",
  compilerVersion: artifact.compilerVersion || null,
  abi: artifact.abi,
  bytecode: artifact.bytecode
}, null, 2) + "\n");

console.log("Prepared Supabase Edge Function artifact:", destinationPath);
