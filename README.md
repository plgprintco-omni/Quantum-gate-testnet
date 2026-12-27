# Quantum Gate Testnet

Quantum Gate is an 8-chain **testnet** bridge and demo UI, together with a Compact vault contract deployed on **Midnight Preview**. This repository is a source snapshot for review, based on the Pass 3 security re-audit from December 26, 2026.

The chains are XRPL Testnet (hub), Solana Devnet, Xahau Testnet, Stellar Testnet, Base Sepolia, BNB Testnet, Hedera Testnet, and Midnight Preview. The Midnight vault is deployed, but the bridge and trading paths do not yet support Midnight transfers.

## Status

| Environment | Status |
| --- | --- |
| Testnet Demo / Preview | **GO** |
| Mainnet / Production | **NO-GO** |

Do not use this software with real funds. Open mainnet blockers are listed in [AUDIT-REPORT.md](AUDIT-REPORT.md), including the undeployed hardened EVM contract, custody and multisig requirements, dependency vulnerabilities, and the single-authority Midnight vault.

## Directory layout

| Path | Contents |
| --- | --- |
| [frontend/](frontend/) | Demo web UI: pages, wallet connection, trading, translations, and guided tour. |
| [server/](server/) | Node.js server that serves the UI and exposes the testnet API. |
| [bridge-engine/](bridge-engine/) | Bridge, fee, and trading logic; Solidity testnet token contract; public testnet deployment addresses in `contracts.json`. |
| [midnight-rail/](midnight-rail/) | Midnight Compact vault contract, generated contract metadata, and Preview deployment and verification scripts. |
| [AUDIT-REPORT.md](AUDIT-REPORT.md) | Pass 3 audit report. |

The audit report uses the original snapshot folder names: `preview/` is now `frontend/`, `bridge/` is now `bridge-engine/`, and `midnight/` is now `midnight-rail/`. `server/` is unchanged. Included source files are byte-for-byte copies of the audited snapshot. The published audit report differs only in that three local audit-environment paths were replaced with generic descriptions.

## Reviewing and running

Install dependencies for review:

```bash
npm ci --prefix bridge-engine
npm ci --prefix midnight-rail
```

This is a review snapshot, not a turnkey deployment. The backend retains hardcoded Windows paths from the original deployment:

- `C:\bcdex\quantum-gate-preview` → `frontend/`
- `C:\bcdex-8chain-testnet-20261226` → `bridge-engine/`
- `C:\bcdex-midnight-rail-20261226` (also `/mnt/c/...`) → `midnight-rail/`

The server reads `QG_PORT` (default `8799`), `QG_WEBROOT`, and `QG_SECRET_FILE`. The bridge expects its own wallets in `wallets/` and its deployment data in `state/contracts.json`; copy `bridge-engine/contracts.json` there for a local setup.

The following are not included: installed dependencies, runtime transaction state, tour audio, token images, vendor scripts, some compiled Midnight artifacts (including `contracts/managed/quantum_gate_vault/contract/index.js` and proving files), and the test runner `bridge-engine/run-all-tests.mjs` referenced by `package.json`. Midnight scripts require the Compact contract to be compiled first. Deployment and live verification scripts can send testnet transactions.

## Security and audit notice

All secrets, `.env` files, and wallet keys are intentionally excluded. Supply your own testnet-only credentials outside the repository, and never commit private keys, seed phrases, or tokens. Public blockchain addresses and transaction hashes are included for verification.

External security reviews and pull requests are welcome.
