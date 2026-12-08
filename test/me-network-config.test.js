import test from "node:test";
import assert from "node:assert/strict";
import { getMEChainId } from "../src/me-network-config.js";

test("does not assume Testnet or any chain when no ID is configured", () => {
  assert.equal(getMEChainId({}), null);
});

test("uses an explicitly configured numeric chain ID", () => {
  assert.equal(getMEChainId({ VITE_ME_EVM_CHAIN_ID: "400" }), 400);
  assert.equal(getMEChainId({ VITE_ME_EVM_CHAIN_ID: "12345" }), 12345);
});

test("rejects invalid chain IDs", () => {
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "0" }));
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "not-a-chain" }));
});
