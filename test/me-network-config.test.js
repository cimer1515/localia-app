import test from "node:test";
import assert from "node:assert/strict";
import { getMEChainId } from "../src/me-network-config.js";

test("defaults to Meta Earth EVM testnet chain ID 400", () => {
  assert.equal(getMEChainId({}), 400);
});

test("uses the configured chain ID", () => {
  assert.equal(getMEChainId({ VITE_ME_EVM_CHAIN_ID: "400" }), 400);
  assert.equal(getMEChainId({ VITE_ME_EVM_CHAIN_ID: "11155111" }), 11155111);
});

test("rejects invalid chain IDs", () => {
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "0" }));
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "not-a-chain" }));
});
