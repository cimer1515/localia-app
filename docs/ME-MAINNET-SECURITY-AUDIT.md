# CAUSA — Security audit and acceptance tests for Mainnet issuance

Audit scope: GitHub branch `causa-mainnet-preparation`, focused on the currently snapshotted Supabase issuance function, demo approval workflow, verification function, and Solidity registry.

This is a source review only. No active Supabase function, Netlify deployment, production branch, wallet, or on-chain contract was changed.

## Findings — must be resolved before Mainnet issuance

### Critical: approval is not independently established by the issuance backend

The current `causa-issue-certificate` handler checks that the caller is a CAUSA admin, then accepts `certificateData.approvalMode === "demo"` and `certificateData.status === "DEMO_APPROVED"` from the request body. It does not load an authoritative certificate/application row and prove that the entity approved that exact PDF/hash.

The current demo workflow stores its case and reviewer decision in browser-local encrypted storage. The demo reviewer PIN and the approval workflow are frontend code, not a trusted institutional approval service. This is acceptable only as a clearly labelled demonstration, never as proof of a real authority's approval.

Required design before production:
- A trusted server-side approval record with immutable application/certificate ID, decision, reviewer identity/role, timestamp, and version.
- The issuance function must load that record itself and verify the approved state server-side.
- The approved document hash must be bound to the approval record; any document edit after approval must invalidate approval and require resubmission.
- The browser must not be able to select an arbitrary issuer, approval state, registry, or hash and have the backend accept it.

### High: transaction recovery is not yet safe under ambiguous RPC/database failures

The handler sends a self-transfer and then writes its hash to `causa_issuance_jobs`. It similarly sends the registry transaction and then persists its hash. If the RPC accepts a transaction but the function times out or the database write fails before the hash is stored, a retry may send a second transaction.

Some job status updates and audit inserts are also not checked for database errors. A failed write can therefore leave the database state behind the actual chain state.

Required design before production:
- Persist a unique issuance job and deterministic operation identifiers before broadcasting.
- Use a per-certificate lock/lease or atomic state transition so concurrent requests cannot broadcast duplicate transactions.
- On retry, reconcile the chain using stored nonce/transaction data and registry state before sending anything new.
- Check every database write; do not report completion until PDF storage, certificate record, audit record, and final job state are all confirmed.
- Treat “transaction sent but receipt unavailable” as pending, not as a reason to broadcast again.
- Add recovery tests for RPC timeout before/after broadcast, database outage after broadcast, duplicate request, concurrent requests, reverted transaction, and restart between each step.

### High: the issuance function is not wired to a trusted entity approval event

The current frontend workflow creates demo certificates after a local demo approval. It does not call `causa-issue-certificate` as a trusted backend approval transition. The current issuance endpoint must remain disconnected from the user-facing approval flow until the server-side approval model exists.

### Medium: the two-step blockchain approach needs explicit product decision

The handler currently sends:
1. A native self-transfer with the document hash as transaction data.
2. A registry-contract transaction that stores the credential ID and document hash.

This duplicates evidence and fees. The registry contract already emits a public event containing the credential ID and document hash. Unless ME Network/ME Pass specifically requires a native transfer, prefer one contract registration transaction as the authoritative proof. Keep a self-transfer only if the official ME technical team confirms a concrete requirement and the extra cost/semantics are justified.

Do not confuse EVM transaction `data` (calldata) with a Cosmos transaction memo. They are different mechanisms.

### Medium: verification is currently SHA-256-only

The current QR verification function downloads the private PDF, recalculates SHA-256, and checks revocation/status. It explicitly returns `blockchainRegistered: false` and `verificationMode: "sha256-only"`.

This behavior must remain honest until a Mainnet contract is deployed. Later, verification must additionally query the official Mainnet RPC and registry contract, compare chain ID, registry address, credential ID, document hash, issuer, issue timestamp, and revocation state, and distinguish RPC-unavailable from an invalid certificate.

### Medium: issuance scope is demo-only today

The current handler accepts only `approvalMode: "demo"` and `status: "DEMO_APPROVED"`, writes to the demo storage path, and marks the record as demo. Do not broaden these checks to real permits until a real entity approval model and legal process are established.

## Recommended issuance architecture

1. User submits an application; backend stores versioned application data and documents.
2. Authorized entity reviews the exact version and records approve/reject server-side.
3. On approval, backend freezes the approved PDF bytes and SHA-256 and creates one unique issuance job.
4. CAUSA backend signer checks Mainnet chain ID, registry address/code, signer address, issuer authorization, and available gas.
5. Backend submits one contract registration transaction (unless ME Network confirms another required pattern).
6. Backend waits for finality/receipt and independently reads the contract record back.
7. Backend stores the PDF privately, writes the certificate record and audit trail, then marks the issuance job completed.
8. QR verification checks PDF hash and chain proof independently; it never treats an RPC outage as a valid proof.

## Acceptance test matrix

| Area | Required test | Expected result |
|---|---|---|
| Approval | No approval record | Reject; no transaction |
| Approval | Rejected application | Reject; no transaction |
| Approval | Approval refers to older document version | Reject; require re-review |
| Approval | Approved record, altered PDF/hash | Reject; no transaction |
| Authorization | Caller is not authorized admin/service | Reject; no transaction |
| Network | Mainnet mode absent or not mainnet | Fail closed |
| Network | Chain ID absent, malformed, or wrong | Fail closed |
| Network | RPC URL is not official HTTPS endpoint | Fail closed |
| Registry | No bytecode at configured address | Fail closed |
| Registry | Signer not authorized | Fail closed; no automatic privilege escalation without explicit deployment policy |
| Idempotency | Same certificate requested twice | Return same issuance result; no duplicate transaction |
| Concurrency | Two simultaneous requests for same certificate | One job and one transaction only |
| Recovery | RPC timeout after broadcast | Reconcile; do not blindly resend |
| Recovery | Database failure after broadcast | Retry recovers original transaction |
| Storage | PDF upload or record write fails | Never report completed |
| Verification | PDF bytes differ from stored hash | Invalid |
| Verification | Contract hash/issuer/ID mismatch | Invalid |
| Verification | Certificate revoked | Invalid |
| Verification | RPC unavailable | Show chain proof unavailable/pending; do not claim blockchain verified |

## Work that can proceed without ME Pass developer access

- Build a proper server-side approval table/transition design and migration proposal (do not apply it yet).
- Refactor issuance into a state machine with idempotent transaction recovery.
- Add tests and local contract test tooling.
- Review and harden the contract, ownership, issuer authorization, and revocation policy.
- Keep the QR in SHA-256-only mode until Mainnet parameters and contract deployment are verified.

## Current decision

No changes to production. No deployment. No wallet signing. No Mainnet transaction. This audit is a preparation checklist, not a claim that issuance is production-ready.
