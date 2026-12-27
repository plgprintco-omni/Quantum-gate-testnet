# Quantum Gate (QG) — Re-Audit R3 (9-Tier Standard Security Audit)

**Audit time:** Saturday, December 26, 2026, 8:34–8:45 PM AST (America/Glace_Bay)
**Baseline:** `REAUDIT-REPORT.md` (re-audit at ~3:45 PM AST, December 26, 2026)
**Mode:** Defensive and read-only. Nothing on `jarvis` was modified or restarted. No bridge, swap, transfer, or faucet transaction was sent. Live probes were GET requests plus POST requests that carried no session token or an invalid one, so every one of them was rejected before any handler ran. Secret files were not read (`wallets-secret.json`, `C:\bcdex\quantum-gate-secrets\`, `the audit environment's secret directory`, `.env`, `D:`).

---

## Verdicts

| Environment | Previous (3:45 PM AST) | Now (R3) | Why |
| :--- | :--- | :--- | :--- |
| **Testnet Demo / Preview** | GO | **GO** | None of the earlier fixes regressed. The new buy/sell/transfer routes require an allowed Origin plus a valid session (live: 403 without a token and 403 with an invalid token on all 7 new POST routes). They also have per-IP rate limits, per-chain locks, daily caps, replay protection, finality checks, and client-side checks of the prepared transaction before signing. The new frontend code (trade, tour, i18n, mobile) has no exploitable DOM XSS, and CSP/HSTS are still served. The new findings are Low or Info for testnet. |
| **Mainnet / Production** | NO-GO | **NO-GO** | Every earlier mainnet gate is still open (QG-06, QG-07, QG-08, QG-10, R-01, custody/multisig). New mainnet gates: the Midnight Compact vault is custodial and controlled by one authority, has no on-chain replay binding, and is deployed on **Preview** rather than Preprod, while the bridge path still refuses Midnight (QG-16). Prepared swap quotes stay valid for 24 h (QG-14). Pool accounting is virtual and adds bridge fees that physically sit in the XRPL Fee Vault (QG-15). |

### Counts
| Status | Count | IDs |
| :--- | :---: | :--- |
| VERIFIED FIXED (no regression) | 9 | QG-01 (caveat R-01), QG-02, QG-03, QG-04, QG-05, QG-09, QG-11, QG-12, QG-13 |
| VERIFIED PARTIAL (unchanged) | 4 | QG-06, QG-07, QG-08, QG-10 |
| Prior caveats still present | 3 | R-01, R-02, R-03 |
| New findings | 5 | QG-14 (Low), QG-15 (Low), QG-16 (Medium, mainnet), QG-17 (Low), QG-18 (Info) |
| Regressions | 0 | — |

---

## What changed since 3:45 PM AST

Hashes were computed read-only on `jarvis` with PowerShell `Get-FileHash` (jarvis clock is Atlantic Standard Time). The frontend files were taken from the live HTTPS responses, and every one matched the `jarvis` hash. `server.cjs`, `bridge-engine.mjs`, and the state files were pulled read-only as gzip+base64 over PowerShell. `trade.mjs` and `user-bridge.mjs` were byte-identical copies already on the box. The snapshot is in `the Pass 3 source snapshot`.

### Modified files
| File | Last write (AST) | SHA256 at 3:45 PM | SHA256 now | Live = jarvis |
| :--- | :--- | :--- | :--- | :---: |
| `quantum-gate-preview\index.html` | 19:53:27 | `b882b6d2…6c00fb4` | `9587b7e6debe7eaca5c534792f3fbeaa9c091662f6adcc4ed67fe6eead87b9fb` | YES |
| `quantum-gate-preview\network.html` | 19:53:27 | `9f22f75d…d6998607` | `5718673a87f55c812a9393c82f5f299cd63450fefc1ff3c17e4a6f5144f91bb3` | YES |
| `quantum-gate-preview\angel-dao.html` | 19:53:27 | `a31e8943…b83522b9` | `2332e73d01f3ad735cb239ddf38e3b7e46f59c9f03f1da175daf08718306850d` | YES |
| `quantum-gate-preview\styles.css` | 16:59:53 | `35fa2b52…6635ae` | `340ec5b9fa64277b6b50250195c57f9b048d31b2c9dd3a79b0108f523a765833` | YES |
| `quantum-gate-preview\wallet-connect.js` | 15:58:36 | `e9f6e53e…68532a` | `acee7f91b765bc58ccba82d531b4b04183dff5afbf0e002e5bc5a8ad96a37b3f` | YES |
| `quantum-gate-server\server.cjs` | 17:02:18 | `69cb68cb…4855701c` | `90c79eaa8f068645815745a392230e227091990f5197a1c99718bf53e5edb3a2` | n/a (not served) |
| `bcdex-8chain…\bridge-engine.mjs` | 17:58:15 | `dff22adc…51cf1594` | `dae13e101df9ecee3042606c3a705ca58380eafb26624b7a1953d352c63cce6c` | n/a |
| `bcdex-8chain…\user-bridge.mjs` | 15:55:41 | `2fa25108…b85f60a` | `c4a88bbaeae8990b687cb5a1d12bc4221f632f007b3a2710491f60d981a34945` | n/a |

### New files
| File | Last write (AST) | Size | SHA256 |
| :--- | :--- | ---: | :--- |
| `quantum-gate-preview\trade.js` | 16:36:00 | 68,421 | `07e07328f148e3b64287b03272da34b4c718cf36debe8eb123754a7b62ca61d9` |
| `quantum-gate-preview\trade.css` | 16:36:00 | 7,782 | `c6a7bd745b3f5f22781e6cc67af91512cec73bf95a6a112be1b0bc1d575f5fc0` |
| `quantum-gate-preview\tour.js` | 17:34:58 | 41,786 | `a725f56ec78fc30c6f4d174130642e09f41029d1f35e27e5002a5522f373b25a` |
| `quantum-gate-preview\tour.css` | 17:34:58 | 9,203 | `2180cf9932422aebbff6d4b525bd432bfec7e739a0ee9f1eb0cdbbe385ddd8ef` |
| `quantum-gate-preview\i18n.js` | 17:44:11 | 1,206,777 | `f6595c46ce22f2e6548b3d864fff1ff93809bad7878ee5d6b5cf53276bd31eb1` |
| `quantum-gate-preview\i18n.css` | 17:44:11 | 7,976 | `9077ce06962e32e474fc6c4d4f2cc5721f2e4fc62b7c75ce2fd303308dc213b6` |
| `quantum-gate-preview\mobile.css` | 19:53:22 | 5,038 | `4e38698a0d912ba23384e4e50bdb713942571f60e960124d3978dec5056b2d76` |
| `quantum-gate-preview\assets\tour-audio\*.mp3` (15 files) | 16:58–16:59 | — | e.g. `step-ad-fees.mp3` `e6fb0088…af312cd` |
| `quantum-gate-preview\assets\tokens\*` (21 logo images) | 16:24 | — | images only |
| `bcdex-8chain…\trade.mjs` | 15:55:41 | 63,643 | `22b0e2ba531e685075cd7d2329a264f502f48c2bcfc1f6b0a39f3e0089955c9e` |
| `bcdex-8chain…\state\trade-pools.json` | 16:24:31 | 1,857 | `d1a476cdb1a5451f7a46ae094d2e2bcc52620f59cb65c355462eac0d8d455084` |
| `bcdex-8chain…\state\trade-intents.json` | 20:29:35 | 339 | `6e088652cf183f88f1b69c6054669d49c9c4f2678e84775468409f33e070776c` |
| `bcdex-8chain…\state\bridge-fees-by-origin.json` | 16:04:37 | 567 | `39615a5959dc0ab9fddbfb97aeb9b0c3fe69a9fb909805b632189e4423e9e042` |
| `bcdex-8chain…\state\contracts.json` (modified 17:58, Midnight Preview fields added) | 17:58:15 | 2,537 | `cb3362527bf3419d452927ca85d66996857e82fd910a4d1c6ec3ea5400d053c8` |
| `C:\bcdex-midnight-rail-20261226\contracts\quantum_gate_vault.compact` (new folder, outside the three listed roots but imported by the live engine) | 16:44:10 | 2,667 | `563d5cb4f9b0c775d145154df427796e04edd85ffdbc9a132bd083b4cdd573ab` |
| `C:\bcdex-midnight-rail-20261226\query-live-state.mjs` | 17:58:15 | 1,278 | `ea350013ea1eeaaafa4816c9d7a107a69fbf5e1ca57ff51fa29411aeb80260ec` |
| `C:\bcdex-midnight-rail-20261226\preview-deployment.json` | 17:57:02 | 1,565 | `563c1f89b27209bdb342ed7ef8a547ea1f200d311309b5ac3bd4bd8325856750` |

Unchanged since 3:45 PM: `wallet-connect.css`, `bridge-fees.mjs`, `package.json`, `package-lock.json`, `contracts/BFuzzyTestnet.sol` (`064a6668…655103d8`), vendor scripts. Backup folders under `quantum-gate-server\backup-*` were listed but are not served (see live checks).

### What the changes do
- **Buy / Sell / Transfer (new):** `trade.js` UI, `trade.mjs` engine, and 7 POST routes plus `GET /api/testnet/pool-quote` in `server.cjs:380-471`, `:802-809`. Same-chain constant-product testnet pools (0.50% pool fee) are kept as virtual reserves in `state/trade-pools.json`, backed by the bridge vault accounts.
- **Tour with voice narration (new):** `tour.js`, `tour.css`, and 15 MP3 files.
- **Language selector / translator (new):** `i18n.js` (about 1.2 MB of translation data) and `i18n.css`.
- **Mobile layout:** `mobile.css`, plus viewport and stylesheet changes on all three pages.
- **Midnight:** a Compact contract `quantum_gate_vault.compact` was deployed on **Midnight Preview**; the deployment record `preview-deployment.json` says `deployedAt 2026-12-26T21:49:07Z` = **5:49 PM AST**. The engine now reads its state for the reserve check (`bridge-engine.mjs:1225-1233`) and reports Midnight as `PASSED_LIVE_ONCHAIN`.

---

## Status of earlier findings

| ID | Sev | R3 status | Evidence (audit-r3-src) |
| :--- | :--- | :--- | :--- |
| QG-01 | High | **FIXED, no regression** (R-01 caveat remains) | `server/server.cjs:67-85` session verification unchanged; new trade handler requires allowed Origin and session (`:390-394`), checks `X-QG-Chain` (`:395-398`), rate-limits per group (`:399-412`), and takes its lock synchronously before reading the body (`:417-418`). Live: all 7 trade POSTs return 403 without a token or with an invalid one; a POST with no Origin returns 403 `forbidden_origin`. |
| QG-02 | High | **FIXED, no regression** | `user-bridge.mjs:229`, `:278`, `:564`, `:815`; trade reuses the same check (`trade.mjs:272`, `:820`). Solana buys require the recipient's ATA, and ATA creation is paid by the user (`trade.mjs:527`, payer = owner). |
| QG-03 | High | **FIXED, no regression** | `user-bridge.mjs:390-395`, `:424`. The new swap deposit verification repeats the same rules: EVM ≥ 12 confirmations or finalized plus canonical block hash (`trade.mjs:669-676`), Solana `finalized` (`:701`), XRPL/Xahau `validated` (`:636`). |
| QG-04 | High | **FIXED, no regression** | `user-bridge.mjs:690`. Trade intents have their own 24 h TTL, a cap of 5 per sender per chain, and a global cap of 5,000 (`trade.mjs:448-473`). |
| QG-05 | High | **FIXED, no regression** | `wallet-connect.js:889` `padStart(64, '0')`. The only change to this file is the trade UI hook (`:731`, `:1144-1155`). |
| QG-06 | High | **PARTIAL, unchanged** | `BFuzzyTestnet.sol` hash unchanged. Read-only `eth_getCode`: Base Sepolia and BNB Testnet 2,840 bytes, sha256 `2f446454cce0575a…`, no `paused()` selector (`5c975abb`). Hedera 2,840 bytes, sha256 `3b82eab9bb63155c…`, no `paused()`. The hardened contract is still not deployed. Issuer blackholing and multisig were not changed. |
| QG-07 | Medium | **PARTIAL, unchanged** | Source only; same deployment evidence as QG-06. |
| QG-08 | Medium | **PARTIAL, unchanged** | `bridge-fees.mjs:23` `feeRaw = fromChain === 'xrpl' ? 0n : amountRaw * 50n / 10000n`; `:41-43` fees settle to the XRPL Fee Vault and are only attributed to the origin chain. Live status confirms XRPL 0%, spokes 0.5%, Solana collected 0.5. |
| QG-09 | Medium | **FIXED, no regression** | `bridge-engine.mjs:1144-1153`, `:1235-1238`. The Midnight query runs inside `track()`, so a Midnight indexer failure marks the status degraded and sets `backed1to1: false`. Live: `rpcStatus: ok`. |
| QG-10 | Medium | **PARTIAL, unchanged** | `package-lock.json` unchanged; Trivy still reports 4 CVEs. |
| QG-11 | Low | **FIXED, no regression** | CSP with per-page inline script hashes (`server.cjs:746-763`), HSTS (`:552`). New `innerHTML` uses are static markup or escaped (see frontend review). Live: CSP and HSTS on every page and asset checked. |
| QG-12 | Low | **FIXED, no regression** | `bridge-engine.mjs:144` atomic writes; trade uses `writeJsonAtomic` (`trade.mjs:90`) and the shared normalized replay ledger (`:929-934`). |
| QG-13 | Info | **FIXED, no regression** | `wallet-connect.js:202`. |
| R-01 | Low / mainnet Medium | **Still present** | `GET /api/testnet/session` still hands a token to any caller. The new demo swap and demo transfer routes spend built-in wallet funds and are protected by the same token, so R-01 now covers more endpoints. Daily caps limit the damage (`trade.mjs:392-399`: 100 actions per chain per day, 40 of them demo). |
| R-02 | Low | **Still present** | Same global intent cap pattern, now also in trade intents (`trade.mjs:470`). |
| R-03 | Info | **Still present** | Unchanged minor items. |

---

## New findings

### QG-14 — LOW (testnet) / MEDIUM (mainnet) — A prepared swap keeps its quoted output for up to 24 hours
- **Where:** `bridge/trade.mjs:589-590` stores `output` and `fee` in the intent at prepare time. `:919` settles with `BigInt(intent.output)` and does not recompute the price. `:453` expires intents only after 24 h. A repeat prepare reuses and refreshes an intent only within 10 minutes (`:583-585`), but older intents stay usable.
- **Scenario:** A user prepares a swap, waits, and submits the deposit later. If the pool moved against the user, they prepare again and use the new intent. If it moved in their favor, they settle the old intent at the old, better output. `minReceive` is checked only at prepare (`:568-571`).
- **Impact:** A free option against the pool. The loss per swap is bounded by the per-swap caps (`buyMax` 1 XRP / 0.0005 SOL etc., `sellMax` 500–1000 tokens) and by the liquidity checks at settlement (`:921`, `:435-445`). Testnet only today.
- **Fix:** Give swap intents a short quote lifetime (for example 2–5 minutes), or recompute the output at settlement and enforce `minReceive` there.

### QG-15 — LOW — Pool reserves are virtual, demo swaps update them before the deposit lands, and attributed bridge fees inflate the token reserve
- **Where:** `trade.mjs:309-333` keeps pool reserves in JSON rather than reading them from chain. `:296-307` `syncFees` adds bridge fees attributed to the origin chain to the virtual token reserve, but those fee tokens are physically in the XRPL Fee Vault (`bridge-fees-by-origin.json`: settlement chain `xrpl`, destination `rKB59…RKtsz`). `:965` `reservePool` runs before the demo deposit is sent (`:969`); if the deposit fails, the reserves stay changed and only an incident is logged (`:971-976`).
- **Impact:** Price distortion and accounting drift. Payouts are still bounded by live balances (`:435`, `:443`) and by the XRPL surplus check for buys (`:410-423`), so this does not by itself make the bridge insolvent. Current distortion is tiny (Solana `bridgeFeesApplied` = 0.5 BFUZZY).
- **Fix:** Only count fees that are actually held by that chain's pool, roll back `reservePool` when a demo deposit fails, and reconcile virtual reserves against live balances.

### QG-16 — MEDIUM (mainnet gate) — Midnight Compact vault is custodial, single-authority, has no replay binding, and is on Preview while the bridge still refuses Midnight
- **Where:** `midnight/contracts/quantum_gate_vault.compact:29-45` `releaseFromVault` and `:48-66` `lockToVault` both authorize only by `persistentHash(localAuthoritySecret()) == authority`. `lockToVault` takes `sender` as a parameter chosen by the authority, so the authority can move any holder's balance back to the vault without that holder's consent. There is no XRPL transaction key, so replay protection is off-chain only. There is no pause and no authority rotation. `balances` is an internal ledger, not a transferable token.
- **Deployment:** `preview-deployment.json` shows network `preview`, contract `7318c6280c7ff310d77b3dcca001afa3416fb1e04e87ac1a38ebbc817b1cac2f`, fixed supply 100,000,000, and a 250,000 release followed by a lock back to vault 100,000,000 / bridged 0. The Midnight Preview indexer returns the contract (latest action `ContractCall`). The earlier funded wallet was on **Preprod**.
- **Integration:** The user bridge still rejects Midnight (`user-bridge.mjs:110-111`), trade rejects it (`trade.mjs:95-96`), and the demo bridge throws "not yet live" for Midnight. Yet status reports `liveExecutable: true`, `PASSED_LIVE_ONCHAIN`.
- **Fix:** Bind each release and lock to a unique XRPL transaction id stored on-chain, require holder authorization (or document the custodial model and put the authority behind multisig), add pause and rotation, decide Preview vs Preprod, and connect Midnight to the bridge before calling it live.

### QG-17 — LOW — Midnight status and UI disagree
- **Where:** `bridge-engine.mjs:1401-1402` marks Midnight live. `user-bridge.mjs:111` and `trade.mjs:96` still say "Midnight Preprod … Compact ZK contract is pending". `trade.js:402`, `:517-518`, `:544` and `wallet-connect.js:643`, `:770`, `:778` show "Compact ZK pending" / "Preprod". Live `GET /api/testnet/pool-quote?chain=midnight_testnet…` returns 400 `midnight_contract_pending`.
- **Impact:** Misleading status for testers and reviewers. Not exploitable.
- **Fix:** Report Midnight as "contract deployed on Preview, bridge integration pending" until the bridge path supports it, and use one network name everywhere.

### QG-18 — INFO — Stellar prepared transactions are not decoded in the browser before signing
- **Where:** `preview/trade.js:970-974` checks only the testnet network passphrase, then asks Freighter to sign the server-provided XDR. XRPL, EVM, and Solana prepared transactions are fully checked field by field (`:895-964`).
- **Impact:** The server checks the signed hash against the prepared hash (`trade.mjs:1020-1021`), and Freighter shows the transaction to the user, so the risk needs a compromised server or TLS. Defense-in-depth only.
- **Fix:** Decode the XDR in the browser and verify source, destination, asset, amount, and memo before signing.

---

## Frontend review of new code
- `trade.js`: no `innerHTML`, `eval`, or `document.write`. Builds DOM nodes. Sends `X-QG-Session` and retries once on `invalid_session` (`:173-190`). Checks prepared swaps (`:859-871`) and transfers (`:1096-1114`) against the user's request. EVM chain id is checked against the wallet (`:921-922`), Solana genesis hash must be Devnet (`:929`), custom-token transfers ask for confirmation (`:1132`).
- `tour.js`: `innerHTML` at `:326`, `:333`, `:765`, `:876`, `:998` uses only static strings, step numbers, and static step text (`:747-754`). Page navigation uses fixed file names (`:818`, `:915`). Audio loads from `./assets/tour-audio/` (same origin, allowed by `media-src 'self'`).
- `i18n.js`: translations are written with `nodeValue` and `setAttribute` on `placeholder`, `aria-label`, `title`, `alt` only (`:232`, `:252`, `:270`). `?lang=` is normalized against the known language list (`:600-615`). Flag SVGs are static.
- `index.html` token modal escapes names and addresses (`:1546-1564`). `network.html` uses `qgEsc`/`qgUrl` (`:1738-1760`, `:1842-1891`). `angel-dao.html` changes are stylesheet and script includes only.

---

## Tool delta

| Tool | 3:45 PM re-audit | R3 | Delta |
| :--- | :--- | :--- | :--- |
| Semgrep JS/TS/HTML (`p/security-audit`, `p/secrets`, `p/javascript`, `p/nodejs`) over preview, server, bridge, midnight | 0 results | 1 ERROR: `react-insecure-request` at `midnight/deploy-and-verify-preview.mjs:48`, caused by the local proof server URL `http://127.0.0.1:6300` (`:26`). Loopback only; false positive. | No real new issues |
| Semgrep Solidity (`r/solidity`, `p/secrets`) | 31 INFO | 31 INFO, all gas/style in `BFuzzyTestnet.sol`. Compact is not a Solidity language, so it was reviewed manually. | No change |
| Trivy (`vuln,secret`) bridge lockfile | 4 CVEs | 4 CVEs: `bigint-buffer 1.1.5` CVE-2025-3194 HIGH; `stream-json 1.9.1` CVE-2026-104182, CVE-2026-104183, CVE-2026-71429 MEDIUM. 0 secrets. | No change |
| Trivy Midnight lockfile | n/a | 0 CVEs, 0 secrets | New lockfile clean |

Tool output: `local audit tool output (not included)`.

---

## Live endpoint checks (read-only)

| Request | Result |
| :--- | :--- |
| `GET /` | 200; CSP + HSTS; SHA256 `9587b7e6…87b9fb` = jarvis `index.html` |
| `GET /network.html` | 200; CSP + HSTS; `5718673a…f91bb3` matches |
| `GET /angel-dao.html` | 200; CSP + HSTS; `2332e73d…06850d` matches |
| `GET /trade.js`, `/tour.js`, `/i18n.js`, `/mobile.css`, `/wallet-connect.js` | 200 each; CSP + HSTS; all hashes match jarvis |
| `GET /assets/tour-audio/step-ad-fees.mp3` | 200; hash matches |
| `GET /index.html.bak-20261226-modal`, `/server.cjs` | 404 (backups and server code not served) |
| `GET /api/testnet/status` | 200; `backed1to1: true`, `zeroBurnVerified: true`, `rpcStatus: "ok"`, surplus 12,004,477.56 FUZZY |
| `GET /api/testnet/session` | 200; `ttlMs: 600000`, `Cache-Control: no-store` |
| `POST /api/testnet/bridge` no token / invalid token | 403 / 403 `invalid_session` |
| `POST` swap, swap-user, swap-prepare, transfer-prepare, transfer-demo, trade-stellar, trade-find — no token / invalid token | 403 / 403 `invalid_session` on all 7 |
| `POST /api/testnet/swap` with no Origin | 403 `forbidden_origin` |
| `GET /api/testnet/pool-quote?chain=xrpl&side=buy&amount=0.1` | 200; output 97.563464 FUZZY, pool fee 0.50% |
| `GET /api/testnet/pool-quote?chain=midnight_testnet…` | 400 `midnight_contract_pending` |
| `GET https://starship.bcdex.app/network.html?foo=bar` | 301 → `https://quantumgate.bcdex.app/network.html?foo=bar` |
| Solana Devnet mint `2Gqc…oS8b` | `mintAuthority: null`, `freezeAuthority: null`, supply 100,000,000 |

---

## 8-chain testnet deployment (from live `/api/testnet/status`)

| Chain | Status | Live executable | Vault | Circulating | Fixed supply | Notes |
| :--- | :--- | :---: | ---: | ---: | ---: | :--- |
| XRPL Testnet (hub) | PASSED_LIVE_ONCHAIN | yes | 12,604,851.48 FUZZY | — | — | Issuer `rGgQSe…38nwG`, vault `rLCuQH…v4qEZ`, fee vault `rKB59T…RKtsz` |
| Solana Devnet | PASSED_LIVE_ONCHAIN | yes | 99,899,626.08 | 100,373.92 | 100,000,000 | mint authority null |
| Xahau Testnet | PASSED_LIVE_ONCHAIN | yes | 100,000,000 | 0 | 100,000,000 | |
| Stellar Testnet | PASSED_LIVE_ONCHAIN | yes | 99,500,000 | 500,000 | 100,000,000 | |
| Base Sepolia | PASSED_LIVE_ONCHAIN | yes | 100,000,000 | 0 | 100,000,000 | original bytecode, no `paused()` |
| BNB Testnet | PASSED_LIVE_ONCHAIN | yes | 100,000,000 | 0 | 100,000,000 | original bytecode, no `paused()` |
| Hedera Testnet | PASSED_LIVE_ONCHAIN | yes | 100,000,000 | 0 | 100,000,000 | original bytecode, no `paused()` |
| Midnight **Preview** | PASSED_LIVE_ONCHAIN (status) | reported yes, but bridge/trade refuse it | 100,000,000 | 0 | 100,000,000 | Compact contract `7318c628…b1cac2f` deployed 5:49 PM AST; was "Preprod funded, ZK pending" at 3:45 PM |

No EVM redeploy happened: the EVM contracts still lack the hardened `paused()` selector.

---

*Not assessed:* secret files, Cloudflare dashboard/WAF, OS permissions on jarvis, Midnight prover keys (binary, not reviewed), and on-chain issuer master-key status for Xahau/Stellar. This is a point-in-time defensive review, not a guarantee of production safety.
