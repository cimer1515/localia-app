import test from "node:test";
import assert from "node:assert/strict";
import {
  assertSameIssuance,
  assertTransition,
  canTransition,
  getRetryAction,
} from "../src/blockchain/issuance-state.js";

test("allows only the forward issuance lifecycle", () => {
  assert.equal(canTransition("created", "submitting"), true);
  assert.equal(canTransition("submitted", "confirmed"), true);
  assert.equal(canTransition("verified", "persisted"), true);
  assert.equal(canTransition("completed", "submitting"), false);
  assert.equal(canTransition("created", "completed"), false);
  assert.throws(() => assertTransition("completed", "submitting"), /Invalid issuance transition/);
});

test("does not resend when a transaction hash already exists", () => {
  assert.equal(getRetryAction({ state: "submitted", transactionHash: "0xabc", receiptStatus: null }), "reconcile_existing_transaction");
  assert.equal(getRetryAction({ state: "submitted", transactionHash: "0xabc", receiptStatus: "confirmed" }), "continue_after_confirmation");
  assert.equal(getRetryAction({ state: "submitted", transactionHash: "0xabc", receiptStatus: "reverted" }), "stop_and_escalate");
});

test("returns completed issuance without creating another transaction", () => {
  assert.equal(getRetryAction({ state: "completed", transactionHash: "0xabc", receiptStatus: "confirmed" }), "return_existing_result");
});

test("allows retry only after explicit reconciliation", () => {
  assert.equal(getRetryAction({ state: "failed", transactionHash: null, receiptStatus: null }), "reconcile_before_resubmission");
  assert.equal(getRetryAction({ state: "created", transactionHash: null, receiptStatus: null }), "submit_once");
});

test("rejects reuse of certificate ID with different hash or chain identity", () => {
  const existing = { certificateId: "cert-123", documentHash: "ab".repeat(32), registryAddress: "0xabc", chainId: 123, issuerWallet: "0xdef" };
  assert.equal(assertSameIssuance(existing, { ...existing }), true);
  assert.throws(() => assertSameIssuance(existing, { ...existing, documentHash: "cd".repeat(32) }), /different issuance/);
  assert.throws(() => assertSameIssuance(existing, { ...existing, chainId: 400 }), /different issuance/);
});
