import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as xrpl from 'xrpl';
import { PublicKey, Transaction, TransactionInstruction, sendAndConfirmTransaction } from '@solana/web3.js';
import {
  getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction, unpackAccount,
  createTransferCheckedInstruction, getAccount, getMint, TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import * as StellarSdk from '@stellar/stellar-sdk';
import { calculateBridgeFee, feeRecord, recordBridgeFee } from './bridge-fees.mjs';
import { ethers } from 'ethers';

const XRPL_VAULT = 'rLCuQHGXhcM4tZSPmjEeDji7YSBfmv4qEZ';
const XRPL_ISSUER = 'rGgQSeRX6B53E3tPpSKkEN9BVR52738nwG';
const FEE_VAULT = 'rKB59TLGdfTfXJVcx5fb8wkep8k5dRKtsz';
const XAHAU_VAULT = 'rsjDWHu7eb6BPRS9YVc8xSJDjyknPsE6Gq';
const STELLAR_VAULT = 'GDANRDVTNGW4JR3HXEGJY2TIPJUFDYFQBIAP3UWDFZ7SPSCLX6GUSW4B';
const SOL_MINT = '2GqcLALrGyev1pjAEXxnkkPkW5s2BpvvLT1927t4oS8b';
const SOL_DEVNET_GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const EVM = ['base_sepolia', 'bnb_testnet', 'hedera_testnet'];
const SPOKES = ['solana', 'xahau', 'stellar', ...EVM];
const ZERO = '0x0000000000000000000000000000000000000000';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

export class UserBridgeError extends Error {
  constructor(status, reason, message) {
    super(message || reason);
    this.status = status;
    this.reason = reason;
    this.safe = true;
  }
}
const fail = (reason, message, status = 400) => { throw new UserBridgeError(status, reason, message); };
const hex = s => Buffer.from(String(s), 'utf8').toString('hex').toUpperCase();
const unhex = s => Buffer.from(String(s || ''), 'hex').toString('utf8');
const same = (chain, a, b) => typeof a === 'string' && typeof b === 'string' &&
  (EVM.includes(chain) ? a.toLowerCase() === b.toLowerCase() : a === b);

// Exact decimal conversion to 1e-9 units; supports XRPL scientific notation.
function units(v) {
  const s = String(v);
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m) fail('invalid_amount', 'Invalid token amount.');
  const digits = m[2] + (m[3] || '');
  const shift = 9 + Number(m[4] || 0) - (m[3] || '').length;
  if (Math.abs(shift) > 100) fail('invalid_amount', 'Invalid token amount.');
  let n = BigInt(digits);
  if (shift >= 0) n *= 10n ** BigInt(shift);
  else {
    const div = 10n ** BigInt(-shift);
    if (n % div !== 0n) fail('invalid_amount', 'Token amount has unsupported precision.');
    n /= div;
  }
  return m[1] ? -n : n;
}
function whole(n, scale = 1_000_000n) {
  if (n <= 0n || n % scale !== 0n) fail('invalid_amount', 'Use a positive whole-number amount.');
  const a = Number(n / scale);
  checkAmount(a);
  return a;
}
function checkAmount(a) {
  if (!Number.isSafeInteger(a) || a < 100 || a > 25_000_000)
    fail('invalid_amount', 'Amount must be a whole number between 100 and 25,000,000.');
  return a;
}
async function jsonFetch(url, options = {}) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Testnet RPC returned HTTP ' + r.status);
  return await r.json();
}

export function createUserBridge(d) {
  const { CHAIN_META, FUZZY_HEX, BFUZZY_HEX, BASE_DIR } = d;
  const processedPath = path.join(BASE_DIR, 'state', 'processed-txs.json');
  const intentsPath = path.join(BASE_DIR, 'state', 'user-bridge-intents.json');
  const faucetPath = path.join(BASE_DIR, 'state', 'faucet-fuzzy.json');

  function load(p, fallback) {
    if (!fs.existsSync(p)) return fallback;
    // Fail closed if a replay or faucet ledger cannot be read.
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  }
  function save(p, obj) {
    const tmp = p + '.' + process.pid + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeFileSync(fd, JSON.stringify(obj, null, 2)); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    fs.renameSync(tmp, p);
  }
  function update(key, patch) {
    const all = load(processedPath, {});
    all[key] = { ...all[key], ...patch };
    save(processedPath, all);
  }
  function testnetOnly(body) {
    for (const k of ['network', 'cluster', 'environment']) {
      if (body[k] !== undefined && !['testnet', 'devnet', 'preprod'].includes(String(body[k]).toLowerCase()))
        fail('testnet_only', 'Quantum Gate only accepts testnet transactions.');
    }
    if (body.chainId !== undefined) {
      const id = Number(body.chainId);
      if (![84532, 97, 296].includes(id)) fail('testnet_only', 'Only supported EVM testnets are allowed.');
    }
  }
  function route(fromChain, toChain) {
    if (fromChain === 'midnight_testnet' || toChain === 'midnight_testnet' || fromChain === 'midnight' || toChain === 'midnight')
      fail('midnight_contract_pending', 'Midnight Preprod is funded (5,000 tNight). Its Compact ZK contract is pending.');
    const outbound = fromChain === 'xrpl' && SPOKES.includes(toChain);
    const inbound = SPOKES.includes(fromChain) && toChain === 'xrpl';
    if (!outbound && !inbound) fail('invalid_chains', 'Choose XRPL Testnet and one supported testnet destination.');
  }
  function normalizeHash(chain, h) {
    if (typeof h !== 'string') fail('invalid_tx_hash', 'Enter a valid transaction hash.');
    h = h.trim();
    if (chain === 'solana') {
      if (!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(h)) fail('invalid_tx_hash', 'Invalid Solana transaction signature.');
      return h;
    }
    if (EVM.includes(chain)) {
      if (!/^0x[0-9a-fA-F]{64}$/.test(h)) fail('invalid_tx_hash', 'Invalid EVM transaction hash.');
      return h.toLowerCase();
    }
    if (!/^[0-9a-fA-F]{64}$/.test(h)) fail('invalid_tx_hash', 'Invalid transaction hash.');
    return chain === 'stellar' ? h.toLowerCase() : h.toUpperCase();
  }
  function assertUnused(chain, hash) {
    const all = load(processedPath, {});
    const eq = x => typeof x === 'string' && x.trim().toLowerCase() === hash.trim().toLowerCase();
    for (const [key, val] of Object.entries(all)) {
      const i = key.indexOf(':');
      if (key.slice(0, i).trim().toLowerCase() === chain && eq(key.slice(i + 1)))
        fail('replay_detected', 'This transaction has already been processed.', 409);
      if (val && ((val.toChain === chain && eq(val.releaseTxHash)) || (chain === 'xrpl' && eq(val.feeTxHash))))
        fail('replay_detected', 'This transaction has already been processed.', 409);
    }
    for (const h of d.getHistory()) {
      if ((h.fromChain === chain && eq(h.lockTxHash)) || (h.toChain === chain && eq(h.releaseTxHash)))
        fail('replay_detected', 'This transaction has already been processed.', 409);
    }
  }
  function checkUserReplay(body) {
    testnetOnly(body);
    route(body.fromChain, body.toChain);
    const h = normalizeHash(body.fromChain, body.lockTxHash);
    assertUnused(body.fromChain, h);
  }

  function context() {
    const { secret, pub } = d.initAllWallets();
    const c = d.getContracts();
    if (pub.xrpl.vault !== XRPL_VAULT || pub.xrpl.issuer !== XRPL_ISSUER || pub.xrpl.feeVault !== FEE_VAULT ||
        pub.xahau.vault !== XAHAU_VAULT || pub.stellar.vault !== STELLAR_VAULT || c.solanaBfuzzyMint !== SOL_MINT)
      fail('configuration_mismatch', 'Bridge vault configuration does not match the deployed testnet vaults.', 503);
    return { secret, pub, c };
  }
  function validateAddress(chain, a, ctx = context()) {
    if (typeof a !== 'string' || a.length > 100) fail('invalid_address', 'Enter a valid recipient address for ' + CHAIN_META[chain].name + '.');
    let valid = false;
    try {
      if (chain === 'xrpl' || chain === 'xahau') valid = xrpl.isValidClassicAddress(a);
      else if (chain === 'solana') { const p = new PublicKey(a); valid = p.toBase58() === a && PublicKey.isOnCurve(p.toBytes()); }
      else if (chain === 'stellar') valid = StellarSdk.StrKey.isValidEd25519PublicKey(a);
      else if (EVM.includes(chain)) valid = /^0x[0-9a-fA-F]{40}$/.test(a) && ethers.isAddress(a) && a.toLowerCase() !== ZERO;
    } catch (_) {}
    if (!valid) fail('invalid_address', 'Invalid ' + CHAIN_META[chain].name + ' address.');
    const { pub, c } = ctx;
    let blocked = [];
    if (chain === 'xrpl') blocked = [XRPL_VAULT, XRPL_ISSUER, FEE_VAULT];
    if (chain === 'xahau') blocked = [XAHAU_VAULT, pub.xahau.issuer];
    if (chain === 'stellar') blocked = [STELLAR_VAULT, pub.stellar.issuer];
    if (chain === 'solana') blocked = [pub.solana.authority, SOL_MINT, c.solanaVaultAta];
    if (EVM.includes(chain)) blocked = [c[chain + '_bfuzzy_v2']];
    if (blocked.some(b => same(chain, a, b))) fail('invalid_address', 'Use your own wallet address, not a bridge vault or token issuer.');
    return EVM.includes(chain) ? ethers.getAddress(a) : a;
  }

  async function ledger(chain, fn) {
    if (chain !== 'xrpl' && chain !== 'xahau') fail('testnet_only', 'Unsupported ledger.');
    return d.withXrplClient(CHAIN_META[chain].rpc, async client => {
      const info = (await client.request({ command: 'server_info' })).result.info;
      const expected = chain === 'xrpl' ? 1 : 21338;
      if (Number(info.network_id) !== expected) fail('testnet_only', 'RPC network is not the expected testnet.', 503);
      return fn(client);
    });
  }
  async function solana() {
    const conn = await d.getSolanaConnection();
    if (await conn.getGenesisHash() !== SOL_DEVNET_GENESIS) fail('testnet_only', 'Solana RPC is not Devnet.', 503);
    return conn;
  }
  async function evm(chain) {
    if (!EVM.includes(chain)) fail('testnet_only', 'Unsupported EVM testnet.');
    const p = new ethers.JsonRpcProvider(CHAIN_META[chain].rpc, CHAIN_META[chain].chainId, { staticNetwork: true });
    const actual = Number(BigInt(await p.send('eth_chainId', [])));
    if (actual !== CHAIN_META[chain].chainId) {
      p.destroy();
      fail('testnet_only', 'EVM RPC is not the expected testnet.', 503);
    }
    return p;
  }
  const horizon = () => new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
  async function stellarAccount(address) {
    const a = await jsonFetch('https://horizon-testnet.stellar.org/accounts/' + encodeURIComponent(address));
    if (!a) fail('recipient_not_ready', 'Stellar Testnet account does not exist. Fund it with Stellar Friendbot and add the BFUZZY trustline.');
    return a;
  }
  async function line(client, address, currency, issuer) {
    try {
      const r = await client.request({ command: 'account_lines', account: address, peer: issuer, ledger_index: 'validated', limit: 400 });
      return (r.result.lines || []).find(l => l.currency === currency && l.account === issuer) || null;
    } catch (e) {
      if (e?.data?.error === 'actNotFound') return null;
      throw e;
    }
  }
  async function requireLine(client, address, currency, issuer, amount, label) {
    const l = await line(client, address, currency, issuer);
    if (!l || l.freeze || l.freeze_peer || l.deep_freeze || l.deep_freeze_peer)
      fail('trustline_required', label + ' needs an active ' + (currency === FUZZY_HEX ? 'FUZZY' : 'BFUZZY') + ' trustline.');
    if (Number(l.limit) - Number(l.balance) < amount)
      fail('trustline_limit', label + ' trustline limit is too low for this amount.');
    return l;
  }

  async function requireSolanaAta(conn, recipient) {
    const owner = new PublicKey(recipient);
    const mint = new PublicKey(SOL_MINT);
    const ata = getAssociatedTokenAddressSync(mint, owner);
    const info = await conn.getAccountInfo(ata, 'confirmed');
    if (!info) {
      fail('solana_ata_required',
        'The Solana recipient needs a BFUZZY token account on Solana Devnet before bridging. ' +
        'Connect the receiving wallet to Phantom on Solana Devnet and click "Create BFUZZY Token Account in Phantom". ' +
        'The recipient pays approximately 0.00204 Devnet SOL for account rent. ' +
        'BFUZZY mint: ' + SOL_MINT + '. Expected token account: ' + ata.toBase58() + '. ' +
        'If you already sent the source transaction, do not send another payment; create the token account and retry verification.');
    }
    let a;
    try { a = unpackAccount(ata, info, TOKEN_PROGRAM_ID); }
    catch (_) { fail('recipient_not_ready', 'Solana recipient token account cannot receive BFUZZY.'); }
    if (!info.owner.equals(TOKEN_PROGRAM_ID) || a.isFrozen || !a.isInitialized || !a.owner.equals(owner) || !a.mint.equals(mint))
      fail('recipient_not_ready', 'Solana recipient token account cannot receive BFUZZY.');
    return ata;
  }

  async function checkRecipient(ctx, fromChain, toChain, recipient, amount) {
    const { pub, c, secret } = ctx;
    if (toChain === 'xrpl') {
      return ledger('xrpl', async client => {
        const fee = calculateBridgeFee(fromChain, amount).bridgeFee;
        await requireLine(client, recipient, FUZZY_HEX, XRPL_ISSUER, amount - fee, 'XRPL recipient');
        await requireLine(client, FEE_VAULT, FUZZY_HEX, XRPL_ISSUER, fee, 'Fee vault');
        const v = await line(client, XRPL_VAULT, FUZZY_HEX, XRPL_ISSUER);
        if (!v || Number(v.balance) < amount) fail('insufficient_vault_balance', 'XRPL Custody Vault has insufficient FUZZY.');
      });
    }
    if (EVM.includes(toChain)) {
      const p = await evm(toChain);
      try {
        const pair = d.getEvmWalletPair(toChain, secret);
        const art = load(d.EVM_ARTIFACT_PATH, null);
        const t = new ethers.Contract(c[toChain + '_bfuzzy_v2'], art.abi, p);
        if (await t.vaultBalance() < BigInt(amount) * 1_000_000n) fail('insufficient_vault_balance', 'Destination vault has insufficient BFUZZY.');
        if (await t.totalSupply() !== 100_000_000n * 1_000_000n) fail('supply_mismatch', 'Destination token supply check failed.', 503);
        if (await p.getBalance(pair.auth.address) === 0n) fail('needs_testnet_gas', 'Destination bridge needs testnet gas.', 503);
      } finally { p.destroy(); }
    } else if (toChain === 'solana') {
      const conn = await solana();
      const mint = await getMint(conn, new PublicKey(SOL_MINT));
      if (mint.mintAuthority !== null || mint.supply !== 100_000_000n * 1_000_000n)
        fail('supply_mismatch', 'Solana fixed-supply check failed.', 503);
      const v = await getAccount(conn, new PublicKey(c.solanaVaultAta));
      if (v.amount < BigInt(amount) * 1_000_000n) fail('insufficient_vault_balance', 'Solana vault has insufficient BFUZZY.');
      await requireSolanaAta(conn, recipient);
      if (await conn.getBalance(new PublicKey(pub.solana.authority)) < 3_000_000)
        fail('needs_testnet_gas', 'Solana bridge needs more Devnet SOL.', 503);
    } else if (toChain === 'xahau') {
      await ledger('xahau', async client => {
        await requireLine(client, recipient, BFUZZY_HEX, pub.xahau.issuer, amount, 'Xahau recipient');
        const v = await line(client, XAHAU_VAULT, BFUZZY_HEX, pub.xahau.issuer);
        if (!v || Number(v.balance) < amount) fail('insufficient_vault_balance', 'Xahau vault has insufficient BFUZZY.');
      });
    } else if (toChain === 'stellar') {
      const a = await stellarAccount(recipient);
      const l = a.balances.find(b => b.asset_code === 'BFUZZY' && b.asset_issuer === pub.stellar.issuer);
      if (!l || l.is_authorized === false || Number(l.limit) - Number(l.balance) < amount)
        fail('trustline_required', 'Stellar recipient needs an active BFUZZY trustline with sufficient limit.');
      const v = await stellarAccount(STELLAR_VAULT);
      const vl = v.balances.find(b => b.asset_code === 'BFUZZY' && b.asset_issuer === pub.stellar.issuer);
      if (!vl || Number(vl.balance) < amount) fail('insufficient_vault_balance', 'Stellar vault has insufficient BFUZZY.');
    }
  }

  function vaultDelta(meta, vault, currency, issuer) {
    let delta = 0n;
    for (const node of meta.AffectedNodes || []) {
      const n = node.ModifiedNode || node.CreatedNode || node.DeletedNode;
      if (!n || n.LedgerEntryType !== 'RippleState') continue;
      const f = n.FinalFields || n.NewFields;
      if (!f || !f.LowLimit || !f.HighLimit) continue;
      const low = f.LowLimit.issuer, high = f.HighLimit.issuer;
      if (!((low === vault && high === issuer) || (high === vault && low === issuer))) continue;
      if (f.LowLimit.currency !== currency) continue;
      const prev = node.CreatedNode ? 0n :
        units((n.PreviousFields && n.PreviousFields.Balance ? n.PreviousFields.Balance : f.Balance).value);
      const fin = node.DeletedNode ? 0n : units(f.Balance.value);
      delta += low === vault ? fin - prev : prev - fin;
    }
    return delta;
  }

  function bind(actual, expected, chain) {
    if (!same(chain, actual, expected)) fail('recipient_mismatch', 'Recipient does not match the destination signed into the source transaction.');
  }

  async function verifyLedger(chain, hash, toChain, recipient, ctx) {
    return ledger(chain, async client => {
      let t;
      try { t = (await client.request({ command: 'tx', transaction: hash })).result; }
      catch (e) {
        if (e?.data?.error === 'txnNotFound') fail('tx_pending', 'Transaction was not found on ' + CHAIN_META[chain].name + '. Wait for confirmation and retry.', 404);
        throw e;
      }
      if (!t.validated) fail('tx_pending', 'Transaction is not validated yet. Retry shortly.', 425);
      if (String(t.hash || '').toUpperCase() !== hash) fail('invalid_transaction', 'Transaction hash mismatch.');
      const tx = t.tx_json || t;
      const meta = t.meta;
      if (!meta || typeof meta !== 'object' || meta.TransactionResult !== 'tesSUCCESS')
        fail('tx_failed', 'Source transaction did not succeed.');
      const currency = chain === 'xrpl' ? FUZZY_HEX : BFUZZY_HEX;
      const issuer = chain === 'xrpl' ? XRPL_ISSUER : ctx.pub.xahau.issuer;
      const vault = chain === 'xrpl' ? XRPL_VAULT : XAHAU_VAULT;
      if (tx.TransactionType !== 'Payment' || tx.Destination !== vault)
        fail('invalid_transaction', 'Transaction must be a payment into the bridge vault.');
      if (Number(tx.Flags || 0) & 0x00020000) fail('invalid_transaction', 'Partial payments are not accepted.');
      if (chain === 'xahau' && Number(tx.NetworkID) !== 21338) fail('testnet_only', 'Xahau transaction is not a testnet transaction.');
      const sent = tx.Amount || tx.DeliverMax;
      const delivered = meta.delivered_amount || meta.DeliveredAmount;
      for (const a of [sent, delivered]) {
        if (!a || typeof a !== 'object' || a.currency !== currency || a.issuer !== issuer)
          fail('invalid_token', 'Transaction does not contain the exact supported token and issuer.');
      }
      const amount = whole(units(delivered.value), 1_000_000_000n);
      if (units(sent.value) !== units(delivered.value) || vaultDelta(meta, vault, currency, issuer) !== units(delivered.value))
        fail('invalid_amount', 'The amount received by the bridge vault does not match the payment.');

      const memoType = hex(chain === 'xrpl' ? 'bcdex-bridge-dest' : 'bcdex-return-vault');
      const memos = (tx.Memos || []).map(m => m.Memo || {}).filter(m => String(m.MemoType || '').toUpperCase() === memoType);
      const intents = loadIntents();
      const matching = Object.values(intents).filter(i =>
        i.kind === 'manual' && i.fromChain === chain &&
        ((tx.InvoiceID && i.invoiceId === String(tx.InvoiceID).toUpperCase()) ||
         (tx.DestinationTag !== undefined && i.destinationTag === tx.DestinationTag)));
      let bound = false;
      if (memos.length > 1 || matching.length > 1) fail('invalid_transaction', 'Ambiguous bridge destination.');
      if (memos.length === 1) {
        const data = unhex(memos[0].MemoData);
        const expected = chain === 'xrpl' ? toChain + ':' + recipient : recipient;
        if (chain === 'xrpl') {
          const i = data.indexOf(':');
          if (i < 0 || data.slice(0, i) !== toChain) fail('recipient_mismatch', 'Destination chain does not match the signed memo.');
          bind(data.slice(i + 1), recipient, toChain);
        } else bind(data, expected, 'xrpl');
        bound = true;
      }
      if (matching.length === 1) {
        const i = matching[0];
        if (i.sender !== tx.Account || i.toChain !== toChain || i.amount !== amount ||
            tx.DestinationTag !== i.destinationTag ||
            (tx.InvoiceID && String(tx.InvoiceID).toUpperCase() !== i.invoiceId))
          fail('recipient_mismatch', 'Payment does not match the prepared Xaman transfer.');
        bind(i.recipientAddress, recipient, toChain);
        bound = true;
      }
      if (!bound) fail('destination_binding_required', 'Payment must include a Quantum Gate destination memo or be prepared with the Xaman payment link.');
      return { amount, sender: tx.Account, manualIntentId: matching.length === 1 ? matching[0].id : null };
    });
  }

  async function verifyEvm(chain, hash, recipient, ctx) {
    const p = await evm(chain);
    try {
      const rc = await p.getTransactionReceipt(hash);
      if (!rc) fail('tx_pending', 'Transaction was not found or is not confirmed on ' + CHAIN_META[chain].name + '.', 404);
      if (rc.status !== 1) fail('tx_failed', 'Source transaction failed.');
      if (!Number.isSafeInteger(rc.blockNumber)) fail('tx_pending', 'Waiting for source transaction confirmations. Retry shortly.', 425);
      const [latest, finalized] = await Promise.all([p.getBlockNumber(), p.getBlock('finalized').catch(() => null)]);
      const confirmations = latest - rc.blockNumber + 1;
      const isFinalized = !!finalized && Number.isSafeInteger(finalized.number) && finalized.number >= rc.blockNumber;
      if (confirmations < 12 && !isFinalized)
        fail('tx_pending', 'Waiting for finality on ' + CHAIN_META[chain].name + ' (' + Math.max(0, confirmations) + '/12 confirmations). Retry verification shortly.', 425);
      const canonical = await p.getBlock(rc.blockNumber);
      if (!canonical || !rc.blockHash || canonical.hash !== rc.blockHash)
        fail('tx_pending', 'Source transaction is no longer in the canonical chain. Retry verification shortly.', 425);
      const contract = ctx.c[chain + '_bfuzzy_v2'];
      if (!same(chain, rc.to, contract)) fail('invalid_transaction', 'Transaction was not sent to the BFUZZY bridge contract.');
      const iface = new ethers.Interface(load(d.EVM_ARTIFACT_PATH, null).abi);
      let returns = [], transfers = [];
      for (const log of rc.logs) {
        if (!same(chain, log.address, contract)) continue;
        let parsed;
        try { parsed = iface.parseLog(log); } catch (_) { continue; }
        if (!parsed) continue;
        if (parsed.name === 'BridgeReturnToVault') returns.push(parsed.args);
        if (parsed.name === 'Transfer') transfers.push(parsed.args);
      }
      if (returns.length !== 1) fail('invalid_transaction', 'Transaction must contain one returnToVault event.');
      const r = returns[0];
      const moved = transfers.filter(t => same(chain, t.from, r.from) && same(chain, t.to, contract));
      if (moved.length !== 1 || moved[0].value !== r.amount ||
          transfers.some(t => same(chain, t.to, ZERO)) || same(chain, r.from, contract))
        fail('invalid_transaction', 'BFUZZY was not returned to the bridge vault.');
      bind(r.xrplDestination, recipient, 'xrpl');
      return { amount: whole(r.amount), sender: r.from };
    } finally { p.destroy(); }
  }

  async function verifySolana(hash, recipient, ctx) {
    const conn = await solana();
    const t = await conn.getParsedTransaction(hash, { commitment: 'finalized', maxSupportedTransactionVersion: 0 });
    if (!t) fail('tx_pending', 'Transaction was not found on Solana Devnet. Mainnet transactions are not accepted.', 404);
    if (!t.meta || t.meta.err !== null) fail('tx_failed', 'Solana transaction failed.');
    if (t.transaction.signatures[0] !== hash) fail('invalid_transaction', 'Transaction signature mismatch.');
    const keys = t.transaction.message.accountKeys.map(k => k.pubkey.toBase58());
    const all = [...t.transaction.message.instructions, ...(t.meta.innerInstructions || []).flatMap(i => i.instructions)];
    const vault = ctx.c.solanaVaultAta;
    const transfers = [];
    const memos = [];
    for (const ix of all) {
      const program = ix.programId?.toBase58();
      if (program === MEMO) {
        if (typeof ix.parsed === 'string' && ix.parsed.startsWith('RETURN-VAULT:')) memos.push(ix.parsed.slice(13));
      }
      if (program !== TOKEN || !ix.parsed) continue;
      const { type, info } = ix.parsed;
      if (type === 'burn' || type === 'burnChecked' || type === 'mintTo' || type === 'mintToChecked')
        fail('invalid_transaction', 'Only fixed-supply vault transfers are accepted.');
      if ((type === 'transfer' || type === 'transferChecked') && info.destination === vault) {
        const idx = keys.indexOf(info.source);
        const bal = [...(t.meta.preTokenBalances || []), ...(t.meta.postTokenBalances || [])].find(b => b.accountIndex === idx);
        if (!bal || bal.mint !== SOL_MINT || info.source === vault) fail('invalid_token', 'Solana transfer is not BFUZZY.');
        const raw = type === 'transferChecked' ? info.tokenAmount.amount : info.amount;
        transfers.push({ raw: BigInt(raw), sender: bal.owner || info.authority });
      }
    }
    if (transfers.length !== 1 || memos.length !== 1) fail('invalid_transaction', 'Solana transaction must return BFUZZY to the bridge vault with one XRPL destination memo.');
    const vi = keys.indexOf(vault);
    const pre = (t.meta.preTokenBalances || []).find(b => b.accountIndex === vi && b.mint === SOL_MINT);
    const post = (t.meta.postTokenBalances || []).find(b => b.accountIndex === vi && b.mint === SOL_MINT);
    if (!post || BigInt(post.uiTokenAmount.amount) - BigInt(pre ? pre.uiTokenAmount.amount : '0') !== transfers[0].raw)
      fail('invalid_transaction', 'Solana vault balance change does not match the transfer.');
    bind(memos[0], recipient, 'xrpl');
    return { amount: whole(transfers[0].raw), sender: transfers[0].sender };
  }

  async function verifyStellar(hash, recipient, ctx) {
    const base = 'https://horizon-testnet.stellar.org/transactions/' + hash;
    const t = await jsonFetch(base);
    if (!t) fail('tx_pending', 'Transaction was not found on Stellar Testnet.', 404);
    if (!t.successful || t.hash !== hash) fail('tx_failed', 'Stellar transaction did not succeed.');
    const ops = await jsonFetch(base + '/operations?limit=200');
    const records = ops?._embedded?.records || [];
    if (records.length !== 1 || t.operation_count !== 1) fail('invalid_transaction', 'Stellar return must contain exactly one payment.');
    const o = records[0];
    if (o.type !== 'payment' || !o.transaction_successful || o.to !== STELLAR_VAULT || o.from === STELLAR_VAULT ||
        o.asset_code !== 'BFUZZY' || o.asset_issuer !== ctx.pub.stellar.issuer)
      fail('invalid_transaction', 'Stellar transaction must return BFUZZY to the Stellar Bridge Vault.');
    const expected = crypto.createHash('sha256').update('QG-RETURN:' + recipient).digest('hex');
    let memoHex = '';
    if (t.memo_type === 'hash') memoHex = Buffer.from(t.memo || '', 'base64').toString('hex');
    if (memoHex !== expected) fail('recipient_mismatch', 'Stellar memo does not match the XRPL recipient.');
    return { amount: whole(units(o.amount), 1_000_000_000n), sender: o.from };
  }

  async function trackedLedger(client, wallet, tx, key, field) {
    return d.withSigner('ledger:' + String(tx.Account), () => trackedLedgerNow(client, wallet, tx, key, field));
  }
  async function trackedLedgerNow(client, wallet, tx, key, field) {
    const prepared = await client.autofill(tx);
    if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
    const signed = wallet.sign(prepared);
    update(key, { [field]: signed.hash });
    const res = await client.submitAndWait(signed.tx_blob);
    const result = res.result?.meta?.TransactionResult || res.result?.engine_result;
    if (result !== 'tesSUCCESS') throw new Error('Testnet settlement failed: ' + result);
    return signed.hash;
  }

  async function executeUserBridgeLeg(body) {
    checkUserReplay(body);
    const spoke = body.fromChain === 'xrpl' ? body.toChain : body.fromChain;
    return d.exclusiveOperation('external:' + spoke, async () => {
      checkUserReplay(body);
      const { fromChain, toChain } = body;
      const hash = normalizeHash(fromChain, body.lockTxHash);
      const ctx = context();
      const recipient = validateAddress(toChain, body.recipientAddress, ctx);
      let v;
      if (fromChain === 'xrpl' || fromChain === 'xahau') v = await verifyLedger(fromChain, hash, toChain, recipient, ctx);
      else if (EVM.includes(fromChain)) v = await verifyEvm(fromChain, hash, recipient, ctx);
      else if (fromChain === 'solana') v = await verifySolana(hash, recipient, ctx);
      else if (fromChain === 'stellar') v = await verifyStellar(hash, recipient, ctx);
      if (!v) fail('invalid_chains', 'Unsupported chain.');

      const { secret, pub, c } = ctx;
      // Built-in demo and vault accounts cannot be used as external deposit sources.
      const internal = [];
      if (fromChain === 'xrpl') internal.push(...Object.values(pub.xrpl));
      else if (fromChain === 'xahau') internal.push(...Object.values(pub.xahau));
      else if (fromChain === 'stellar') internal.push(...Object.values(pub.stellar));
      else if (fromChain === 'solana') internal.push(...Object.values(pub.solana));
      else internal.push(...Object.values(pub[fromChain]));
      if (internal.some(a => same(fromChain, a, v.sender)))
        fail('builtin_wallet_not_allowed', 'Use an external wallet for this endpoint. Built-in wallets use Instant Demo Wallet mode.');

      const amount = v.amount;
      await checkRecipient(ctx, fromChain, toChain, recipient, amount);
      assertUnused(fromChain, hash);
      const key = fromChain.trim().toLowerCase() + ':' + hash.trim().toLowerCase();
      const all = load(processedPath, {});
      all[key] = {
        at: new Date().toISOString(), direction: fromChain + '->' + toChain,
        mode: 'external_wallet_lock_and_release', amount, sender: v.sender,
        ...(fromChain === 'solana' ? { originalTxHash: hash } : {}),
        recipientAddress: recipient, toChain, status: 'processing',
      };
      save(processedPath, all);

      let releaseTxHash = '', feeTxHash = '';
      const feeCalc = calculateBridgeFee(fromChain, amount);
      const bridgeFee = feeCalc.bridgeFee;
      const netDelivered = feeCalc.net;
      try {
        if (fromChain === 'xrpl') {
          if (EVM.includes(toChain)) {
            const p = await evm(toChain);
            try {
              await d.withSigner('evm:' + toChain + ':authority', async () => {
              const pair = d.getEvmWalletPair(toChain, secret);
              const wallet = new ethers.Wallet(pair.auth.privateKey, p);
              const token = new ethers.Contract(c[toChain + '_bfuzzy_v2'], load(d.EVM_ARTIFACT_PATH, null).abi, wallet);
              const opts = toChain === 'bnb_testnet' ? { gasPrice: ethers.parseUnits('0.1', 'gwei') } : {};
              const req = await token.releaseFromVault.populateTransaction(recipient, BigInt(amount) * 1_000_000n, hash, opts);
              const populated = await wallet.populateTransaction(req);
              const signed = await wallet.signTransaction(populated);
              releaseTxHash = ethers.keccak256(signed);
              update(key, { releaseTxHash });
              const sent = await p.broadcastTransaction(signed);
              const rc = await sent.wait();
              if (!rc || rc.status !== 1) throw new Error('EVM release failed');
              });
            } finally { p.destroy(); }
          } else if (toChain === 'solana') {
            const conn = await solana();
            const auth = d.getSolanaKeypair(secret.solana.authority);
            const mint = new PublicKey(SOL_MINT);
            const owner = new PublicKey(recipient);
            const ata = getAssociatedTokenAddressSync(mint, owner);
            await d.withSigner('solana:authority', async () => {
            await requireSolanaAta(conn, owner.toBase58());
            const tx = new Transaction().add(
              createTransferCheckedInstruction(new PublicKey(c.solanaVaultAta), mint, ata, auth.publicKey, BigInt(amount) * 1_000_000n, 6),
              new TransactionInstruction({ keys: [], programId: new PublicKey(MEMO), data: Buffer.from('VAULT-RELEASE:' + hash.slice(0, 32)) })
            );
            const latest = await conn.getLatestBlockhash('confirmed');
            tx.feePayer = auth.publicKey;
            tx.recentBlockhash = latest.blockhash;
            tx.sign(auth);
            const bs58 = (await import('bs58')).default;
            releaseTxHash = bs58.encode(tx.signature);
            update(key, { releaseTxHash });
            await conn.sendRawTransaction(tx.serialize());
            const confirmation = await conn.confirmTransaction({ signature: releaseTxHash, ...latest }, 'confirmed');
            if (confirmation.value.err) throw new Error('Solana release failed');
            });
          } else if (toChain === 'xahau') {
            releaseTxHash = await ledger('xahau', client => trackedLedger(client, xrpl.Wallet.fromSeed(secret.xahau.vault.seed), {
              TransactionType: 'Payment', Account: XAHAU_VAULT, Destination: recipient,
              Amount: { currency: BFUZZY_HEX, issuer: pub.xahau.issuer, value: String(amount) },
              Memos: [{ Memo: { MemoType: hex('bcdex-vault-release'), MemoData: hex(hash) } }],
            }, key, 'releaseTxHash'));
          } else if (toChain === 'stellar') {
            await d.withSigner('stellar:vault', async () => {
            const server = horizon();
            const kp = StellarSdk.Keypair.fromSecret(secret.stellar.vault.secret);
            const acc = await server.loadAccount(STELLAR_VAULT);
            const tx = new StellarSdk.TransactionBuilder(acc, { fee: '1000', networkPassphrase: StellarSdk.Networks.TESTNET })
              .addOperation(StellarSdk.Operation.payment({
                destination: recipient, asset: new StellarSdk.Asset('BFUZZY', pub.stellar.issuer), amount: String(amount),
              }))
              .addMemo(StellarSdk.Memo.text('VR:' + hash.slice(0, 24))).setTimeout(60).build();
            tx.sign(kp);
            releaseTxHash = Buffer.from(tx.hash()).toString('hex');
            update(key, { releaseTxHash });
            await server.submitTransaction(tx);
            });
          }
        } else {
          await d.withSigner('ledger:' + XRPL_VAULT, () => ledger('xrpl', async client => {
            const wallet = xrpl.Wallet.fromSeed(secret.xrpl.vault.seed);
            releaseTxHash = await trackedLedger(client, wallet, {
              TransactionType: 'Payment', Account: XRPL_VAULT, Destination: recipient,
              Amount: { currency: FUZZY_HEX, issuer: XRPL_ISSUER, value: feeCalc.netString },
              Memos: [{ Memo: { MemoType: hex('bcdex-vault-unlock'), MemoData: hex(fromChain + ':' + hash.slice(0, 48)) } }],
            }, key, 'releaseTxHash');
            if (bridgeFee > 0) {
              feeTxHash = await trackedLedger(client, wallet, {
                TransactionType: 'Payment', Account: XRPL_VAULT, Destination: FEE_VAULT,
                Amount: { currency: FUZZY_HEX, issuer: XRPL_ISSUER, value: feeCalc.feeString },
                Memos: [{ Memo: { MemoType: hex('bcdex-bridge-fee'), MemoData: hex('0.50%:' + fromChain) } }],
              }, key, 'feeTxHash');
            }
          }));
        }
      } catch (e) {
        update(key, { status: 'needs_review' });
        console.error('External testnet bridge settlement needs review:', key, String(e?.message || e).slice(0, 200));
        fail('settlement_needs_review', 'Your source transaction was verified, but settlement did not finish. Do not send another payment. Keep your transaction hash for recovery.', 502);
      }

      let invariant = null;
      try { invariant = await d.getReserveInvariant(); } catch (_) {}
      const record = {
        mode: 'LOCK_AND_RELEASE_ZERO_BURN', walletMode: 'external',
        direction: fromChain + '->' + toChain, fromChain, toChain, amount, bridgeFee, netDelivered,
        ...feeRecord(fromChain, feeCalc),
        sender: v.sender, recipientAddress: recipient,
        lockTxHash: hash, lockExplorerUrl: CHAIN_META[fromChain].explorerTx(hash),
        releaseTxHash, releaseExplorerUrl: CHAIN_META[toChain].explorerTx(releaseTxHash),
        ...(fromChain !== 'xrpl' ? { feeTxHash, feeExplorerUrl: feeTxHash ? CHAIN_META.xrpl.explorerTx(feeTxHash) : null } : {}),
        reserveBacked1to1: invariant ? invariant.backed1to1 : null,
        zeroBurnVerified: invariant ? invariant.zeroBurnVerified : null,
      };
      update(key, { status: 'completed', releaseTxHash, ...(feeTxHash ? { feeTxHash } : {}), ...feeRecord(fromChain, feeCalc) });
      try { recordBridgeFee(BASE_DIR, record); }
      catch (e) { console.error('Bridge fee accounting write failed:', String(e?.message || e).slice(0, 200)); }
      try {
        const intents = loadIntents();
        let changed = false;
        for (const [id, i] of Object.entries(intents)) {
          const exactManual = v.manualIntentId && id === v.manualIntentId;
          const matchingOther = i.kind !== 'manual' && i.fromChain === fromChain && i.toChain === toChain &&
            i.amount === amount && same(fromChain, i.sender, v.sender) && same(toChain, i.recipientAddress, recipient);
          if (exactManual || matchingOther) {
            delete intents[id];
            changed = true;
            if (matchingOther && !exactManual) break;
          }
        }
        if (changed) save(intentsPath, intents);
      } catch (e) {
        console.error('Settled intent cleanup failed:', String(e?.message || e).slice(0, 200));
      }
      d.appendHistory(record);
      return record;
    });
  }

  async function checkSource(ctx, fromChain, sender, amount) {
    const { pub, c } = ctx;
    let balance = 0;
    if (fromChain === 'xrpl' || fromChain === 'xahau') {
      balance = await ledger(fromChain, async client => {
        const l = await line(client, sender, fromChain === 'xrpl' ? FUZZY_HEX : BFUZZY_HEX,
          fromChain === 'xrpl' ? XRPL_ISSUER : pub.xahau.issuer);
        return l ? Number(l.balance) : 0;
      });
    } else if (EVM.includes(fromChain)) {
      const p = await evm(fromChain);
      try {
        const t = new ethers.Contract(c[fromChain + '_bfuzzy_v2'], load(d.EVM_ARTIFACT_PATH, null).abi, p);
        balance = Number(await t.balanceOf(sender)) / 1e6;
      } finally { p.destroy(); }
    } else if (fromChain === 'solana') {
      const conn = await solana();
      const ata = getAssociatedTokenAddressSync(new PublicKey(SOL_MINT), new PublicKey(sender));
      if (await conn.getAccountInfo(ata)) balance = Number((await getAccount(conn, ata)).amount) / 1e6;
    } else if (fromChain === 'stellar') {
      const a = await stellarAccount(sender);
      const l = a.balances.find(b => b.asset_code === 'BFUZZY' && b.asset_issuer === pub.stellar.issuer);
      balance = l ? Number(l.balance) : 0;
    }
    if (balance < amount) fail('insufficient_balance', 'Your ' + CHAIN_META[fromChain].name + ' wallet has ' + balance.toLocaleString('en-US') + ' ' + (fromChain === 'xrpl' ? 'FUZZY' : 'BFUZZY') + '.');
  }

  const MANUAL_INTENT_TTL_MS = 24 * 60 * 60 * 1000;
  const OTHER_INTENT_TTL_MS = 60 * 60 * 1000;
  const MAX_INTENTS_PER_SENDER = 5;
  const MAX_INTENTS = 5000;

  function loadIntents() {
    const all = load(intentsPath, {});
    const now = Date.now();
    let changed = false;
    for (const [id, i] of Object.entries(all)) {
      const ttl = i && i.kind === 'manual' ? MANUAL_INTENT_TTL_MS : OTHER_INTENT_TTL_MS;
      if (!i || !Number.isFinite(i.createdAt) || now - i.createdAt >= ttl || i.status === 'settled' || i.settled === true) {
        delete all[id];
        changed = true;
      }
    }
    if (changed) save(intentsPath, all);
    return all;
  }

  function saveIntent(intent) {
    const all = loadIntents();
    const active = Object.values(all).filter(i =>
      i.kind === intent.kind && i.fromChain === intent.fromChain &&
      same(intent.fromChain, i.sender, intent.sender)).length;
    if (active >= MAX_INTENTS_PER_SENDER) {
      fail('too_many_sender_intents',
        'This wallet already has ' + MAX_INTENTS_PER_SENDER + ' active prepared transfers. Complete an existing transfer or wait for it to expire.', 429);
    }
    if (Object.keys(all).length >= MAX_INTENTS) fail('too_many_requests', 'Too many prepared transfers. Try again later.', 429);
    all[intent.id] = intent;
    save(intentsPath, all);
  }

  async function prepareUserBridge(body) {
    testnetOnly(body);
    const { fromChain, toChain } = body;
    route(fromChain, toChain);
    const ctx = context();
    const { pub, c } = ctx;
    const amount = checkAmount(Number(body.amount));
    const sender = validateAddress(fromChain, body.senderAddress, ctx);
    const recipient = validateAddress(toChain, body.recipientAddress, ctx);
    await checkSource(ctx, fromChain, sender, amount);
    await checkRecipient(ctx, fromChain, toChain, recipient, amount);

    const id = crypto.randomBytes(16).toString('hex');
    const base = { id, createdAt: Date.now(), fromChain, toChain, sender, recipientAddress: recipient, amount };
    if (fromChain === 'xrpl' || fromChain === 'xahau') {
      const destination = fromChain === 'xrpl' ? XRPL_VAULT : XAHAU_VAULT;
      const currency = fromChain === 'xrpl' ? FUZZY_HEX : BFUZZY_HEX;
      const issuer = fromChain === 'xrpl' ? XRPL_ISSUER : pub.xahau.issuer;
      const tx = {
        TransactionType: 'Payment', Account: sender, Destination: destination,
        Amount: { currency, issuer, value: String(amount) },
        Memos: [{ Memo: {
          MemoType: hex(fromChain === 'xrpl' ? 'bcdex-bridge-dest' : 'bcdex-return-vault'),
          MemoData: hex(fromChain === 'xrpl' ? toChain + ':' + recipient : recipient),
        } }],
      };
      if (body.wallet === 'xaman') {
        const existing = new Set(Object.values(loadIntents()).map(i => i.destinationTag));
        let tag;
        do { tag = crypto.randomInt(1, 4294967295); } while (existing.has(tag));
        const invoiceId = crypto.randomBytes(32).toString('hex').toUpperCase();
        saveIntent({ ...base, kind: 'manual', destinationTag: tag, invoiceId });
        const params = new URLSearchParams({
          amount: String(amount), network: fromChain === 'xrpl' ? 'XRPL' : 'XAHAU',
          dt: String(tag), issuer, currency, invoiceid: invoiceId,
        });
        return {
          intentId: id, manual: true, destination, amount, currency, issuer, destinationTag: tag, invoiceId,
          url: 'https://xaman.app/detect/request:' + destination + '?' + params.toString(),
        };
      }
      const prepared = await ledger(fromChain, client => client.autofill(tx));
      if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
      return { transaction: prepared };
    }
    if (EVM.includes(fromChain)) {
      const iface = new ethers.Interface(load(d.EVM_ARTIFACT_PATH, null).abi);
      return {
        to: c[fromChain + '_bfuzzy_v2'],
        data: iface.encodeFunctionData('returnToVault', [BigInt(amount) * 1_000_000n, recipient]),
        chainId: '0x' + CHAIN_META[fromChain].chainId.toString(16),
      };
    }
    if (fromChain === 'solana') {
      const conn = await solana();
      const mint = new PublicKey(SOL_MINT), owner = new PublicKey(sender);
      const ata = getAssociatedTokenAddressSync(mint, owner);
      const tx = new Transaction().add(
        createTransferCheckedInstruction(ata, mint, new PublicKey(c.solanaVaultAta), owner, BigInt(amount) * 1_000_000n, 6),
        new TransactionInstruction({ keys: [], programId: new PublicKey(MEMO), data: Buffer.from('RETURN-VAULT:' + recipient) })
      );
      tx.feePayer = owner;
      tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
      return { serialized: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64') };
    }
    if (fromChain === 'stellar') {
      const acc = await horizon().loadAccount(sender);
      const tx = new StellarSdk.TransactionBuilder(acc, { fee: '1000', networkPassphrase: StellarSdk.Networks.TESTNET })
        .addOperation(StellarSdk.Operation.payment({
          destination: STELLAR_VAULT, asset: new StellarSdk.Asset('BFUZZY', pub.stellar.issuer), amount: String(amount),
        }))
        .addMemo(StellarSdk.Memo.hash(crypto.createHash('sha256').update('QG-RETURN:' + recipient).digest()))
        .setTimeout(180).build();
      const xdr = tx.toXDR();
      saveIntent({ ...base, kind: 'stellar', message: Buffer.from(tx.hash()).toString('hex') });
      return { intentId: id, xdr, networkPassphrase: StellarSdk.Networks.TESTNET };
    }
  }

  async function prepareTrustline(body) {
    testnetOnly(body);
    const ctx = context();
    const chain = body.chain;
    if (!['xrpl', 'xahau', 'stellar', 'solana'].includes(chain)) fail('invalid_chains', 'This chain does not need a trustline.');
    const address = validateAddress(chain, body.address, ctx);
    if (chain === 'solana') {
      const conn = await solana();
      const owner = new PublicKey(address);
      const mint = new PublicKey(SOL_MINT);
      const ata = getAssociatedTokenAddressSync(mint, owner);
      if (await conn.getAccountInfo(ata, 'confirmed')) {
        await requireSolanaAta(conn, address);
        return { exists: true, ata: ata.toBase58(), mint: SOL_MINT };
      }
      if (await conn.getBalance(owner, 'confirmed') < 2_100_000)
        fail('needs_testnet_gas', 'Your Phantom wallet needs at least 0.0021 Solana Devnet SOL to create its BFUZZY token account. Get Devnet SOL from https://faucet.solana.com/.');
      // The recipient is both payer and fee payer. The bridge authority does not sign or pay.
      const tx = new Transaction().add(createAssociatedTokenAccountIdempotentInstruction(owner, ata, owner, mint));
      tx.feePayer = owner;
      const latest = await conn.getLatestBlockhash('confirmed');
      tx.recentBlockhash = latest.blockhash;
      return {
        exists: false, ata: ata.toBase58(), mint: SOL_MINT,
        serialized: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64'),
      };
    }
    if (chain === 'stellar') {
      const acc = await horizon().loadAccount(address).catch(() => null);
      if (!acc) fail('account_not_found', 'Fund this Stellar Testnet account with Friendbot first.');
      const tx = new StellarSdk.TransactionBuilder(acc, { fee: '1000', networkPassphrase: StellarSdk.Networks.TESTNET })
        .addOperation(StellarSdk.Operation.changeTrust({
          asset: new StellarSdk.Asset('BFUZZY', ctx.pub.stellar.issuer), limit: '1000000000',
        })).setTimeout(180).build();
      const id = crypto.randomBytes(16).toString('hex');
      saveIntent({ id, kind: 'stellar', createdAt: Date.now(), sender: address, message: Buffer.from(tx.hash()).toString('hex') });
      return { intentId: id, xdr: tx.toXDR(), networkPassphrase: StellarSdk.Networks.TESTNET };
    }
    const tx = {
      TransactionType: 'TrustSet', Account: address,
      LimitAmount: {
        currency: chain === 'xrpl' ? FUZZY_HEX : BFUZZY_HEX,
        issuer: chain === 'xrpl' ? XRPL_ISSUER : ctx.pub.xahau.issuer,
        value: '1000000000',
      },
    };
    if (body.wallet === 'xaman') {
      const { Account, ...simple } = tx;
      return { url: 'https://xaman.app/detect/' + hex(JSON.stringify(simple)).toLowerCase(), transaction: tx };
    }
    return { transaction: await ledger(chain, client => client.autofill(tx)) };
  }

  async function submitStellar(body) {
    testnetOnly(body);
    const intents = loadIntents();
    const i = typeof body.intentId === 'string' && Object.hasOwn(intents, body.intentId) ? intents[body.intentId] : null;
    if (!i || i.kind !== 'stellar') fail('invalid_intent', 'Stellar signing request expired. Prepare the transaction again.');
    if (typeof body.signedXdr !== 'string') fail('invalid_transaction', 'Missing signed Stellar transaction.');
    let tx;
    try { tx = new StellarSdk.Transaction(body.signedXdr, StellarSdk.Networks.TESTNET); }
    catch (_) { fail('invalid_transaction', 'Invalid Stellar Testnet transaction.'); }
    if (Buffer.from(tx.hash()).toString('hex') !== i.message || tx.source !== i.sender)
      fail('invalid_transaction', 'Signed Stellar transaction differs from the prepared testnet transaction.');
    try {
      const r = await horizon().submitTransaction(tx);
      return { hash: r.hash };
    } catch (e) {
      const existing = await jsonFetch('https://horizon-testnet.stellar.org/transactions/' + i.message).catch(() => null);
      if (existing?.successful) return { hash: i.message };
      fail('stellar_submit_failed', 'Stellar Testnet rejected the transaction.');
    }
  }

  async function findManual(body) {
    testnetOnly(body);
    const intents = loadIntents();
    const i = typeof body.intentId === 'string' && Object.hasOwn(intents, body.intentId) ? intents[body.intentId] : null;
    if (!i || i.kind !== 'manual') fail('invalid_intent', 'Unknown, expired, or already settled Xaman payment request. If you already paid, use Verify an existing transaction.');
    return ledger(i.fromChain, async client => {
      const r = await client.request({ command: 'account_tx', account: i.sender, ledger_index_min: -1, ledger_index_max: -1, limit: 50, forward: false });
      for (const entry of r.result.transactions || []) {
        const tx = entry.tx_json || entry.tx || {};
        const meta = entry.meta || {};
        if (entry.validated && meta.TransactionResult === 'tesSUCCESS' && tx.TransactionType === 'Payment' &&
            tx.Account === i.sender && tx.DestinationTag === i.destinationTag &&
            tx.Destination === (i.fromChain === 'xrpl' ? XRPL_VAULT : XAHAU_VAULT)) {
          return { found: true, lockTxHash: entry.hash || tx.hash };
        }
      }
      return { found: false };
    });
  }

  async function faucetFuzzy(body, ip) {
    testnetOnly(body);
    const ctx = context();
    const address = validateAddress('xrpl', body.address, ctx);
    if (Object.values(ctx.pub.xrpl).includes(address)) fail('invalid_address', 'Use your own external XRPL Testnet wallet.');
    return d.exclusiveOperation('faucet', async () => {
      const now = Date.now();
      const state = load(faucetPath, []);
      const ipHash = crypto.createHash('sha256').update(String(ip)).digest('hex');
      const day = state.filter(x => now - x.at < 24 * 60 * 60 * 1000);
      if (day.some(x => x.address === address))
        fail('faucet_rate_limited', 'This wallet already received testnet FUZZY in the last 24 hours.', 429);
      if (day.filter(x => x.ip === ipHash && now - x.at < 60 * 60 * 1000).length >= 3 || day.length >= 100)
        fail('faucet_rate_limited', 'Testnet faucet limit reached. Try again later.', 429);
      return d.withSigner('ledger:' + ctx.pub.xrpl.user, () => ledger('xrpl', async client => {
        await requireLine(client, address, FUZZY_HEX, XRPL_ISSUER, 10000, 'Your XRPL wallet');
        const wallet = xrpl.Wallet.fromSeed(ctx.secret.xrpl.user.seed);
        const source = await line(client, wallet.address, FUZZY_HEX, XRPL_ISSUER);
        if (!source || Number(source.balance) < 25_000_000 + 10000)
          fail('faucet_unavailable', 'The testnet faucet has reached its available distribution limit.', 503);
        const prepared = await client.autofill({
          TransactionType: 'Payment', Account: wallet.address, Destination: address,
          Amount: { currency: FUZZY_HEX, issuer: XRPL_ISSUER, value: '10000' },
          Memos: [{ Memo: { MemoType: hex('qg-testnet-faucet'), MemoData: hex('10000') } }],
        });
        if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
        const signed = wallet.sign(prepared);
        const entry = { at: now, address, ip: ipHash, amount: 10000, hash: signed.hash, status: 'submitted' };
        save(faucetPath, [...day, entry]);
        const res = await client.submitAndWait(signed.tx_blob);
        if (res.result?.meta?.TransactionResult !== 'tesSUCCESS')
          fail('faucet_failed', 'Testnet faucet transaction did not succeed.', 502);
        const latest = load(faucetPath, []);
        const e = latest.find(x => x.hash === signed.hash);
        if (e) e.status = 'completed';
        save(faucetPath, latest);
        return { address, amount: 10000, currency: 'FUZZY', network: 'XRPL Testnet', txHash: signed.hash, explorerUrl: CHAIN_META.xrpl.explorerTx(signed.hash) };
      }));
    });
  }

  function getUserBridgeConfig() {
    const { pub, c } = context();
    return {
      testnetOnly: true,
      xrpl: { vault: XRPL_VAULT, issuer: XRPL_ISSUER, feeVault: FEE_VAULT, currency: FUZZY_HEX },
      xahau: { vault: XAHAU_VAULT, issuer: pub.xahau.issuer, currency: BFUZZY_HEX },
      solana: { mint: SOL_MINT, vault: c.solanaVaultAta },
      stellar: { vault: STELLAR_VAULT, issuer: pub.stellar.issuer },
      base_sepolia: { contract: c.base_sepolia_bfuzzy_v2 },
      bnb_testnet: { contract: c.bnb_testnet_bfuzzy_v2 },
      hedera_testnet: { contract: c.hedera_testnet_bfuzzy_v2 },
    };
  }

  return { executeUserBridgeLeg, checkUserReplay, prepareUserBridge, prepareTrustline, submitStellar, findManual, faucetFuzzy, getUserBridgeConfig,
    tradeHelpers: { context, ledger, solana, evm, line, requireSolanaAta, vaultDelta, normalizeHash, assertUnused, testnetOnly } };
}
