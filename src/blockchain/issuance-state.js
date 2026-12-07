/**
 * Pure issuance state-machine helpers.
 * This module is not wired into the live Edge Function yet.
 * It defines safe transitions and retry decisions for local/unit testing.
 */

export const ISSUANCE_STATES = Object.freeze([
  "created",
  "submitting",
  "submitted",
  "confirmed",
  "verified",
  "persisted",
  "completed",
  "failed",
]);

const TRANSITIONS = Object.freeze({
  created: new Set(["submitting", "failed"]),
  submitting: new Set(["submitted", "failed"]),
  submitted: new Set(["confirmed", "failed"]),
  confirmed: new Set(["verified", "failed"]),
  verified: new Set(["persisted", "failed"]),
  persisted: new Set(["completed", "failed"]),
  completed: new Set(),
  failed: new Set(["submitting"]), // only after reconciliation proves no transaction was broadcast
});

export function canTransition(from, to) {
  return Boolean(TRANSITIONS[from]?.has(to));
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid issuance transition: ${from} -> ${to}`);
  }
  return to;
}

/**
 * Never broadcast a replacement transaction merely because a receipt is not
 * available. A known transaction hash must be reconciled first.
 */
export function getRetryAction({ state, transactionHash, receiptStatus }) {
  if (state === "completed") return "return_existing_result";
  if (transactionHash && receiptStatus === "confirmed") return "continue_after_confirmation";
  if (transactionHash && receiptStatus === "reverted") return "stop_and_escalate";
  if (transactionHash && receiptStatus !== "confirmed") return "reconcile_existing_transaction";
  if (state === "failed") return "reconcile_before_resubmission";
  if (state === "created") return "submit_once";
  return "resume_state_machine";
}

export function assertSameIssuance(existing, requested) {
  if (!existing || !requested) throw new Error("Issuance identity is required.");
  const same = existing.certificateId === requested.certificateId &&
    existing.documentHash?.toLowerCase() === requested.documentHash?.toLowerCase() &&
    existing.registryAddress?.toLowerCase() === requested.registryAddress?.toLowerCase() &&
    String(existing.chainId) === String(requested.chainId) &&
    existing.issuerWallet?.toLowerCase() === requested.issuerWallet?.toLowerCase();
  if (!same) throw new Error("Certificate ID already belongs to a different issuance.");
  return true;
}
