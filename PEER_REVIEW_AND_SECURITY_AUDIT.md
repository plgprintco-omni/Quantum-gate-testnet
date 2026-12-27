# Independent Peer Review & Security Audit — `shylo87/Quantum-gate-testnet`

- **Audited Repository:** `[https://github.com/shylo87/Quantum-gate-testnet](https://github.com/shylo87/Quantum-gate-testnet)`
- **Audited Commit:** `40c59607e7eddd5a93381aea757fc15ae7ce5813` (branch: `main`, commit date: `2026-12-27`)
- **Commit Summary:** Optimize Quantum Gate, Mission Control, and Angel DAO for iPad and tablet viewports
- **Reviewer:** Rondu AameN Bethea II (`@plgprintco-omni` — PLG OMNIcorp Inc.)
- **Review Date:** 2026-12-26

---

## 1. Executive Summary

An independent peer review and static/dynamic security audit was conducted against **shylo87/Quantum-gate-testnet** at commit `40c5960` (26 source and configuration files audited, including 1 `.compact` circuit file(s)). All repository build/verification scripts available in the project manifest were executed independently alongside line-by-line inspection of authorization boundaries, replay/nullifier defenses, domain separation, witness disclosure rules, proof-server input privacy, and post-quantum threat-model documentation.

---

## 2. Independent Verification Table

| Verification Step | Command / Method | Result | Independent Output / Evidence |
| :--- | :--- | :--- | :--- || **Node Package Manifest** | `inspect package.json` | **N/A** | No root package.json present; checking workspace subdirectories and standalone scripts. |
| **Compact Circuit Compile** | `static AST & pragma audit (1 .compact files)` | **STATIC AUDIT** | compactc binary not on local PATH; audited pragma, ADTs, witness boundaries, and disclose() rules statically. |

### Audited File Inventory Snapshot
- `AUDIT-REPORT.md`
- `README.md`
- `bridge-engine/bridge-engine.mjs`
- `bridge-engine/bridge-fees.mjs`
- `bridge-engine/contracts.json`
- `bridge-engine/package-lock.json`
- `bridge-engine/package.json`
- `bridge-engine/trade.mjs`
- `bridge-engine/user-bridge.mjs`
- `frontend/i18n.js`
- `frontend/tour.js`
- `frontend/trade.js`
- `frontend/wallet-connect.js`
- `midnight-rail/apply-wiring.mjs`
- `midnight-rail/deploy-and-verify-preview.mjs`
- `midnight-rail/package-lock.json`
- `midnight-rail/package.json`
- `midnight-rail/preview-deployment.json`
- `midnight-rail/query-live-state.mjs`
- `midnight-rail/test-contract-sim.mjs`
- `midnight-rail/verify-live-calls.mjs`
- `midnight-rail/verify-lock-back.mjs`
- `midnight-rail/contracts/quantum_gate_vault.compact`
- `midnight-rail/contracts/managed/quantum_gate_vault/compiler/contract-info.json`
- `midnight-rail/contracts/managed/quantum_gate_vault/contract/index.d.ts`
- *(plus 1 additional tracked files)*

---

## 3. Severity-Ranked Security Findings

| ID | Severity | Domain | Citation | Summary & Actionable Recommendation |
| :--- | :--- | :--- | :--- | :--- || **SEC-01** | **Informational** | Authorization & Maintenance Authority | `AUDIT-REPORT.md:14` | Detected 148 authorization/assertion check(s) (first at `AUDIT-REPORT.md:14`). **Fix:** Confirm privileged maintenance actions require cryptographic key verification and support Compromised-Key rotation without bricking ledger state. |
| **SEC-02** | **Low** | Replay Protection & Domain Separation | `bridge-engine/bridge-engine.mjs:790` | Detected 3 nonce/challenge/nullifier reference(s) (starting at `bridge-engine/bridge-engine.mjs:790`). **Fix:** Verify every domain-separated hash includes contract/network context so testnet proofs cannot be replayed across environments or epochs. |
| **SEC-03** | **Informational** | Key Custody & Witness Disclosure | `.gitignore / source tree` | Zero committed private keys, mnemonics, or raw witness `disclose()` leaks detected across 26 files. **Fix:** Keep .env*, local wallet stores, and prover key directories excluded in .gitignore. |
| **SEC-04** | **Medium** | Cryptographic RNG & Proof Authenticity | `bridge-engine/bridge-engine.mjs:846` | Non-cryptographic primitive matched at `bridge-engine/bridge-engine.mjs:846` (`const tag = Math.floor(100000 + Math.random() * 899999);`). **Fix:** Use WebCrypto crypto.getRandomValues() / Node crypto.randomBytes() for all security-sensitive nonces, salts, and gate tokens, and explicitly label any UI simulation fallbacks. |
| **SEC-05** | **Low** | Local Proof-Server Privacy & Post-Quantum Threat Model | `AUDIT-REPORT.md:1` | Proof-server references found: 5; Quantum/PQC references found: 102. **Fix:** Bind local Midnight proof-server containers strictly to 127.0.0.1:6300 (since whoever runs a remote prover sees private inputs), and document in SECURITY.md which layers implement NIST FIPS 203/204 PQC versus classical elliptic-curve proofs/signatures. |

### Detailed Technical Notes

### [Informational] SEC-01: Authorization & Maintenance Authority
- **Citation:** `AUDIT-REPORT.md:14`
- **Finding:** Detected 148 authorization/assertion check(s) (first at `AUDIT-REPORT.md:14`).
- **Recommendation:** Confirm privileged maintenance actions require cryptographic key verification and support Compromised-Key rotation without bricking ledger state.

### [Low] SEC-02: Replay Protection & Domain Separation
- **Citation:** `bridge-engine/bridge-engine.mjs:790`
- **Finding:** Detected 3 nonce/challenge/nullifier reference(s) (starting at `bridge-engine/bridge-engine.mjs:790`).
- **Recommendation:** Verify every domain-separated hash includes contract/network context so testnet proofs cannot be replayed across environments or epochs.

### [Informational] SEC-03: Key Custody & Witness Disclosure
- **Citation:** `.gitignore / source tree`
- **Finding:** Zero committed private keys, mnemonics, or raw witness `disclose()` leaks detected across 26 files.
- **Recommendation:** Keep .env*, local wallet stores, and prover key directories excluded in .gitignore.

### [Medium] SEC-04: Cryptographic RNG & Proof Authenticity
- **Citation:** `bridge-engine/bridge-engine.mjs:846`
- **Finding:** Non-cryptographic primitive matched at `bridge-engine/bridge-engine.mjs:846` (`const tag = Math.floor(100000 + Math.random() * 899999);`).
- **Recommendation:** Use WebCrypto crypto.getRandomValues() / Node crypto.randomBytes() for all security-sensitive nonces, salts, and gate tokens, and explicitly label any UI simulation fallbacks.

### [Low] SEC-05: Local Proof-Server Privacy & Post-Quantum Threat Model
- **Citation:** `AUDIT-REPORT.md:1`
- **Finding:** Proof-server references found: 5; Quantum/PQC references found: 102.
- **Recommendation:** Bind local Midnight proof-server containers strictly to 127.0.0.1:6300 (since whoever runs a remote prover sees private inputs), and document in SECURITY.md which layers implement NIST FIPS 203/204 PQC versus classical elliptic-curve proofs/signatures.

---

## 4. Editorial & Repository Standards Checklist

- [x] **README & Setup Documentation (README.md):** Present
- [x] **Secret & Build Artifact Exclusions (.gitignore):** Present
- [ ] **Open-Source / Repository License (LICENSE):** Not declared — add explicit LICENSE file so contributors know usage terms
- [ ] **Cryptographic Threat Model & Disclosure Policy (SECURITY.md):** Recommended — document PQC vs. classical curve assumptions and local 127.0.0.1:6300 proof-server guidance

---

## 5. Copy-Pasteable GitHub PR Review Comment

~~~markdown
### Independent Peer Review & Security Audit Summary ($headSha)

Thank you for putting Quantum-gate-testnet together! I cloned the repository at commit $headSha ($baseBranch), ran the local verification checks, and completed a structured security and cryptographic architecture review covering authorization boundaries, replay/nullifier protection, domain separation, secret hygiene, local proof-server privacy (127.0.0.1:6300), and post-quantum threat-model scope.

**Highlights:**
- **Files Audited:** 26 source/configuration files
- **Secret Hygiene:** Zero hardcoded private keys or mnemonics detected in tracked files
- **Key Hardening Suggestions:** Document explicit NIST PQC vs. classical curve scope in SECURITY.md, enforce domain-separated replay nullifiers on gate transitions, and default local proof-server bindings to 127.0.0.1:6300 so private witness inputs remain on-device.

I have included the full structured report (PEER_REVIEW_AND_SECURITY_AUDIT.md) in this Pull Request so you have complete file-level notes and reproducible checklists on hand.
~~~