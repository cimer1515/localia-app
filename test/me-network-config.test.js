import test from "node:test";
import assert from "node:assert/strict";
import { getMEChainId, ME_TESTNET_CHAIN_ID, ME_TESTNET_RPC_URL } from "../src/me-network-config.js";

test("publishes the official ME Network Testnet settings", () => {
  assert.equal(ME_TESTNET_CHAIN_ID, 400);
  assert.equal(ME_TESTNET_RPC_URL, "http://118.175.0.249:8545");
});

test("does not silently assume a network when no chain ID is configured", () => {
  assert.equal(getMEChainId({}), null);
});

test("accepts only the confirmed ME Network Testnet chain ID", () => {
  assert.equal(getMEChainId({ VITE_ME_EVM_CHAIN_ID: "400" }), 400);
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "2404" }));
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "12345" }));
});

test("rejects invalid chain IDs", () => {
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "0" }));
  assert.throws(() => getMEChainId({ VITE_ME_EVM_CHAIN_ID: "not-a-chain" }));
});
