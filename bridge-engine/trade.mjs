import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as xrpl from 'xrpl';
import { PublicKey, Transaction, TransactionInstruction, SystemProgram } from '@solana/web3.js';
import {
  getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction, unpackAccount, unpackMint,
  createTransferCheckedInstruction, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID,
} from '@solana/spl-token';
import * as StellarSdk from '@stellar/stellar-sdk';
import { ethers } from 'ethers';
import { UserBridgeError } from './user-bridge.mjs';
import { getBridgeFeeAccounting } from './bridge-fees.mjs';

const EVM = ['base_sepolia', 'bnb_testnet', 'hedera_testnet'];
const ZERO = '0x0000000000000000000000000000000000000000';
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const fail = (reason, message, status = 400) => { throw new UserBridgeError(status, reason, message); };
const hex = s => Buffer.from(String(s), 'utf8').toString('hex').toUpperCase();
const same = (c, a, b) => typeof a === 'string' && typeof b === 'string' && (EVM.includes(c) ? a.toLowerCase() === b.toLowerCase() : a === b);
const ERC20 = new ethers.Interface([
  'function transfer(address to,uint256 amount) returns (bool)',
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'event Transfer(address indexed from,address indexed to,uint256 value)'
]);

// Fixed testnet reference prices. These are not market prices.
export const POOLS = {
  xrpl:           { native: 'XRP',  decimals: 6,  inputDecimals: 6,  poolNative: '10',     poolToken: '10000', buyDefault: '0.1',      buyMax: '1',        sellMax: '1000', keep: '5' },
  solana:         { native: 'SOL',  decimals: 9,  inputDecimals: 9,  poolNative: '0.01',   poolToken: '10000', buyDefault: '0.0001',   buyMax: '0.0005',   sellMax: '500',  keep: '0.02' },
  xahau:          { native: 'XAH',  decimals: 6,  inputDecimals: 6,  poolNative: '10',     poolToken: '10000', buyDefault: '0.1',      buyMax: '1',        sellMax: '1000', keep: '5' },
  stellar:        { native: 'XLM',  decimals: 7,  inputDecimals: 7,  poolNative: '100',    poolToken: '100000',buyDefault: '0.1',      buyMax: '1',        sellMax: '1000', keep: '5' },
  base_sepolia:   { native: 'ETH',  decimals: 18, inputDecimals: 18, poolNative: '0.001',  poolToken: '10000', buyDefault: '0.00001',  buyMax: '0.00005',  sellMax: '500',  keep: '0.002' },
  bnb_testnet:    { native: 'tBNB', decimals: 18, inputDecimals: 18, poolNative: '0.0001', poolToken: '10000', buyDefault: '0.000001', buyMax: '0.000005', sellMax: '500',  keep: '0.0002' },
  hedera_testnet: { native: 'HBAR', decimals: 18, inputDecimals: 8,  poolNative: '1',      poolToken: '10000', buyDefault: '0.01',     buyMax: '0.05',     sellMax: '500',  keep: '1' },
};

export function parseAmount(value, decimals) {
  if (typeof value !== 'string' && typeof value !== 'number') fail('invalid_amount', 'Enter a positive amount.');
  const s = String(value).trim();
  if (s.length > 100 || !/^(0|[1-9]\d*)(\.\d+)?$/.test(s)) fail('invalid_amount', 'Enter a positive decimal amount.');
  const [w, f = ''] = s.split('.');
  if (f.length > decimals) fail('invalid_amount', 'This asset supports at most ' + decimals + ' decimal places.');
  const n = BigInt(w) * 10n ** BigInt(decimals) + BigInt(f.padEnd(decimals, '0') || '0');
  if (n <= 0n || n >= 2n ** 256n) fail('invalid_amount', 'Enter a positive amount within the supported range.');
  return n;
}
export function fmt(n, decimals) {
  const value = BigInt(n);
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(decimals + 1, '0');
  if (!decimals) return (negative ? '-' : '') + digits;
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  return (negative ? '-' : '') + whole + (fraction ? '.' + fraction : '');
}

// Convert chain-reported decimal values, including XRPL scientific notation.
function chainUnits(value, decimals) {
  const s = String(value);
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m) throw new Error('Invalid chain amount');
  const digits = m[2] + (m[3] || '');
  const shift = decimals + Number(m[4] || 0) - (m[3] || '').length;
  if (Math.abs(shift) > 200) throw new Error('Invalid chain amount');
  let n = BigInt(digits);
  if (shift >= 0) n *= 10n ** BigInt(shift);
  else n /= 10n ** BigInt(-shift);
  return m[1] ? -n : n;
}
const min = (a, b) => a < b ? a : b;

export function constantProduct(reserveIn, reserveOut, input) {
  if (reserveIn <= 0n || reserveOut <= 0n || input <= 0n) fail('insufficient_liquidity', 'This testnet pool has insufficient liquidity.');
  const fee = input * 50n / 10000n;
  const effective = input - fee;
  const output = reserveOut * effective / (reserveIn + effective);
  if (output <= 0n) fail('amount_too_small', 'Amount is too small for this testnet pool.');
  return { fee, output };
}

export function createTrade(d, h) {
  const { CHAIN_META, FUZZY_HEX, BFUZZY_HEX, BASE_DIR } = d;
  const file = n => path.join(BASE_DIR, 'state', n);
  const poolPath = file('trade-pools.json');
  const intentPath = file('trade-intents.json');
  const processedPath = file('processed-txs.json');
  const load = (p, fallback) => fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
  const save = (p, obj) => d.writeJsonAtomic(p, obj);
  const horizon = () => new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function chainCheck(chain) {
    if (chain === 'midnight_testnet' || chain === 'midnight')
      fail('midnight_contract_pending', 'Midnight Preprod is funded (5,000 tNIGHT). Its Compact ZK contract is pending.');
    if (typeof chain !== 'string' || !Object.hasOwn(POOLS, chain)) fail('invalid_chains', 'Choose a supported testnet chain.');
    return POOLS[chain];
  }
  function accounts(chain, ctx = h.context()) {
    const { pub, c } = ctx;
    if (chain === 'xrpl') return { pool: pub.xrpl.vault, tokenPool: pub.xrpl.vault, user: pub.xrpl.user, currency: FUZZY_HEX, issuer: pub.xrpl.issuer, token: 'FUZZY' };
    if (chain === 'xahau') return { pool: pub.xahau.vault, tokenPool: pub.xahau.vault, user: pub.xahau.user, currency: BFUZZY_HEX, issuer: pub.xahau.issuer, token: 'BFUZZY' };
    if (chain === 'stellar') return { pool: pub.stellar.vault, tokenPool: pub.stellar.vault, user: pub.stellar.user, issuer: pub.stellar.issuer, token: 'BFUZZY' };
    if (chain === 'solana') return { pool: pub.solana.authority, tokenPool: c.solanaVaultAta, user: pub.solana.user, mint: c.solanaBfuzzyMint, token: 'BFUZZY' };
    return { pool: pub[chain].authority, tokenPool: pub[chain].authority, user: pub[chain].user, contract: c[chain + '_bfuzzy_v2'], token: 'BFUZZY' };
  }
  function internal(chain, address, ctx = h.context()) {
    const a = accounts(chain, ctx);
    return [...Object.values(ctx.pub[chain] || {}), a.contract, a.tokenPool, a.mint].some(x => same(chain, address, x));
  }
  function address(chain, a, ctx = h.context(), opts = {}) {
    if (typeof a !== 'string' || !a || a.length > 100) fail('invalid_address', 'Enter a valid ' + CHAIN_META[chain].name + ' address.');
    let ok = false;
    try {
      if (chain === 'xrpl' || chain === 'xahau') ok = xrpl.isValidClassicAddress(a);
      else if (chain === 'solana') { const p = new PublicKey(a); ok = p.toBase58() === a && (opts.allowOffCurve || PublicKey.isOnCurve(p.toBytes())); }
      else if (chain === 'stellar') ok = StellarSdk.StrKey.isValidEd25519PublicKey(a);
      else if (EVM.includes(chain)) ok = /^0x[0-9a-fA-F]{40}$/.test(a) && ethers.isAddress(a) && a.toLowerCase() !== ZERO;
    } catch (_) {}
    if (!ok) fail('invalid_address', 'Invalid ' + CHAIN_META[chain].name + ' address.');
    return EVM.includes(chain) ? ethers.getAddress(a) : a;
  }
  async function withEvm(chain, fn) {
    const p = await h.evm(chain);
    try { return await fn(p); } finally { p.destroy(); }
  }
  async function stellarAccount(a) {
    const r = await fetch('https://horizon-testnet.stellar.org/accounts/' + encodeURIComponent(a), { signal: AbortSignal.timeout(20000) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Stellar RPC unavailable');
    return r.json();
  }

  function currencyCode(v) {
    if (typeof v !== 'string') fail('invalid_token', 'Enter the token currency code.');
    const s = v.trim();
    if (/^[0-9a-fA-F]{40}$/.test(s)) {
      if (/^0+$/.test(s)) fail('invalid_token', 'Invalid token currency code.');
      return s.toUpperCase();
    }
    if (s.toUpperCase() === 'XRP' || s.toUpperCase() === 'XAH') fail('invalid_token', 'Choose the native coin to send the native asset.');
    if (/^[A-Za-z0-9?!@#$%^&*<>(){}\[\]|]{3}$/.test(s)) return s;
    const b = Buffer.from(s, 'utf8');
    if (b.length >= 1 && b.length <= 20 && /^[A-Za-z0-9._-]+$/.test(s)) return b.toString('hex').toUpperCase().padEnd(40, '0');
    fail('invalid_token', 'Enter a valid currency code (3 characters, up to 20 letters or digits, or 40 hexadecimal characters).');
  }

  async function resolveAsset(chain, asset, ctx = h.context()) {
    const cfg = chainCheck(chain);
    const a = accounts(chain, ctx);
    if (!asset || typeof asset !== 'object' || Array.isArray(asset)) fail('invalid_token', 'Choose an asset.');
    const allowed = ['type', 'contract', 'mint', 'issuer', 'currency'];
    if (Object.keys(asset).some(k => !allowed.includes(k))) fail('invalid_token', 'Invalid asset details.');
    if (asset.type === 'native') return { type: 'native', symbol: cfg.native, decimals: cfg.decimals, inputDecimals: cfg.inputDecimals };
    if (asset.type === 'fuzzy') {
      return { type: 'token', standard: true, symbol: a.token, decimals: 6, inputDecimals: 6,
        contract: a.contract, mint: a.mint, issuer: a.issuer, currency: chain === 'stellar' ? 'BFUZZY' : a.currency };
    }
    if (asset.type !== 'custom') fail('invalid_token', 'Choose a native coin, FUZZY/BFUZZY, or a custom token.');
    if (EVM.includes(chain)) {
      const contract = address(chain, asset.contract, ctx);
      return withEvm(chain, async p => {
        if (await p.getCode(contract) === '0x') fail('invalid_token', 'No token contract exists at that address on ' + CHAIN_META[chain].name + '.');
        let decimals;
        try { decimals = Number(await new ethers.Contract(contract, ERC20, p).decimals()); }
        catch (_) { fail('invalid_token', 'This contract does not expose ERC-20 decimals.'); }
        if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) fail('invalid_token', 'Unsupported ERC-20 decimals.');
        return { type: 'token', symbol: 'ERC-20 ' + contract.slice(0, 6) + '…' + contract.slice(-4), decimals, inputDecimals: decimals, contract };
      });
    }
    if (chain === 'solana') {
      const mint = address(chain, asset.mint, ctx, { allowOffCurve: true });
      const conn = await h.solana();
      const m = new PublicKey(mint);
      const info = await conn.getAccountInfo(m, 'confirmed');
      if (!info || !(info.owner.equals(TOKEN_PROGRAM_ID) || info.owner.equals(TOKEN_2022_PROGRAM_ID)))
        fail('invalid_token', 'No SPL token mint exists at that address on Solana Devnet.');
      let decoded;
      try { decoded = unpackMint(m, info, info.owner); } catch (_) { fail('invalid_token', 'That Solana address is not a token mint.'); }
      if (!decoded.isInitialized) fail('invalid_token', 'That Solana token mint is not initialized.');
      return { type: 'token', symbol: 'SPL ' + mint.slice(0, 6) + '…' + mint.slice(-4), decimals: decoded.decimals,
        inputDecimals: decoded.decimals, mint, program: info.owner.toBase58() };
    }
    const issuer = address(chain, asset.issuer, ctx);
    if (chain === 'stellar') {
      const currency = typeof asset.currency === 'string' ? asset.currency.trim() : '';
      if (!/^[A-Za-z0-9]{1,12}$/.test(currency)) fail('invalid_token', 'Stellar asset codes must be 1 to 12 letters or digits.');
      return { type: 'token', symbol: currency, decimals: 7, inputDecimals: 7, issuer, currency };
    }
    const currency = currencyCode(asset.currency);
    return { type: 'token', symbol: asset.currency.trim(), decimals: 15, inputDecimals: 15, issuer, currency };
  }

  function solProgram(asset) { return new PublicKey(asset.program || TOKEN_PROGRAM_ID.toBase58()); }
  function solAta(asset, owner) {
    return getAssociatedTokenAddressSync(new PublicKey(asset.mint), new PublicKey(owner), false, solProgram(asset));
  }
  async function solToken(conn, ata, asset, owner) {
    const info = await conn.getAccountInfo(ata, 'confirmed');
    if (!info) return null;
    let a;
    try { a = unpackAccount(ata, info, solProgram(asset)); }
    catch (_) { fail('recipient_not_ready', 'The Solana token account is invalid.'); }
    if (a.isFrozen || !a.isInitialized || a.mint.toBase58() !== asset.mint || (owner && a.owner.toBase58() !== owner))
      fail('recipient_not_ready', 'The Solana token account cannot be used for this transfer.');
    return a;
  }

  async function balance(chain, owner, asset, ctx = h.context(), vault = false) {
    if (chain === 'xrpl' || chain === 'xahau') {
      return h.ledger(chain, async client => {
        if (asset.type === 'native') {
          try {
            const r = await client.request({ command: 'account_info', account: owner, ledger_index: 'validated' });
            return BigInt(r.result.account_data.Balance);
          } catch (e) { if (e?.data?.error === 'actNotFound') return 0n; throw e; }
        }
        const l = await h.line(client, owner, asset.currency, asset.issuer);
        return l ? chainUnits(l.balance, asset.decimals) : 0n;
      });
    }
    if (chain === 'solana') {
      const conn = await h.solana();
      if (asset.type === 'native') return BigInt(await conn.getBalance(new PublicKey(owner), 'confirmed'));
      const ata = vault ? new PublicKey(ctx.c.solanaVaultAta) : solAta(asset, owner);
      const t = await solToken(conn, ata, asset, owner);
      return t ? t.amount : 0n;
    }
    if (chain === 'stellar') {
      const acc = await stellarAccount(owner);
      if (!acc) return 0n;
      const l = acc.balances.find(b => asset.type === 'native' ? b.asset_type === 'native' :
        b.asset_code === asset.currency && b.asset_issuer === asset.issuer);
      return l ? chainUnits(l.balance, asset.decimals) : 0n;
    }
    return withEvm(chain, async p => {
      if (asset.type === 'native') return p.getBalance(owner);
      const t = new ethers.Contract(asset.contract, ERC20, p);
      return BigInt(await t.balanceOf(vault && asset.standard ? asset.contract : owner));
    });
  }

  async function readyToReceive(chain, recipient, asset, amount, ctx, allowCreate = false) {
    if (asset.type === 'native') {
      if (chain === 'xrpl' || chain === 'xahau') {
        const exists = await h.ledger(chain, async client => {
          try { return (await client.request({ command: 'account_info', account: recipient, ledger_index: 'validated' })).result.account_data; }
          catch (e) { if (e?.data?.error === 'actNotFound') return null; throw e; }
        });
        if (!exists && amount < 1000000n) fail('recipient_not_ready', 'The receiving account does not exist. Creating it requires at least 1 ' + POOLS[chain].native + '.');
      } else if (chain === 'stellar') {
        if (!await stellarAccount(recipient) && amount < 10000000n)
          fail('recipient_not_ready', 'The receiving Stellar account does not exist. Creating it requires at least 1 XLM.');
      }
      return { create: false };
    }
    if (chain === 'xrpl' || chain === 'xahau') {
      await h.ledger(chain, async client => {
        if (recipient === asset.issuer) return;
        const l = await h.line(client, recipient, asset.currency, asset.issuer);
        if (!l || l.freeze || l.freeze_peer || l.deep_freeze || l.deep_freeze_peer)
          fail('trustline_required', 'The receiving wallet needs an active ' + asset.symbol + ' trustline on ' + CHAIN_META[chain].name + '.');
        if (chainUnits(l.limit, asset.decimals) - chainUnits(l.balance, asset.decimals) < amount)
          fail('trustline_limit', 'The receiving wallet trustline limit is too low.');
      });
      return { create: false };
    }
    if (chain === 'solana') {
      const conn = await h.solana();
      if (asset.standard && !allowCreate) {
        await h.requireSolanaAta(conn, recipient);
        return { create: false };
      }
      const t = await solToken(conn, solAta(asset, recipient), asset, recipient);
      if (!t && !allowCreate) fail('solana_ata_required', 'The Solana recipient needs a BFUZZY token account before buying. Create it in Phantom; your wallet pays the account rent.');
      return { create: !t };
    }
    if (chain === 'stellar') {
      if (recipient === asset.issuer) return { create: false };
      const acc = await stellarAccount(recipient);
      const l = acc?.balances.find(b => b.asset_code === asset.currency && b.asset_issuer === asset.issuer);
      if (!l || l.is_authorized === false)
        fail('trustline_required', 'The receiving wallet needs an active ' + asset.symbol + ' trustline on Stellar Testnet.');
      if (chainUnits(l.limit, 7) - chainUnits(l.balance, 7) < amount) fail('trustline_limit', 'The receiving wallet trustline limit is too low.');
      return { create: false };
    }
    if (same(chain, recipient, asset.contract)) fail('invalid_address', 'Do not send tokens directly to the token contract.');
    return { create: false };
  }

  function bridgeFees(chain) {
    const f = getBridgeFeeAccounting(BASE_DIR);
    return BigInt(f.chains[chain]?.collectedBaseUnits || '0');
  }
  function syncFees(state, chain) {
    const p = state.pools[chain];
    if (!p) return false;
    const fees = bridgeFees(chain);
    const applied = BigInt(p.bridgeFeesApplied || '0');
    if (fees > applied) {
      p.token = (BigInt(p.token) + fees - applied).toString();
      p.bridgeFeesApplied = fees.toString();
      return true;
    }
    return false;
  }

  async function livePool(chain) {
    const cfg = chainCheck(chain);
    const ctx = h.context();
    const a = accounts(chain, ctx);
    const nativeAsset = await resolveAsset(chain, { type: 'native' }, ctx);
    const tokenAsset = await resolveAsset(chain, { type: 'fuzzy' }, ctx);
    const [nativeLive, tokenLive] = await Promise.all([
      balance(chain, a.pool, nativeAsset, ctx),
      balance(chain, a.pool, tokenAsset, ctx, true),
    ]);
    let state = load(poolPath, { version: 1, pools: {}, usage: {} });
    if (!state.pools[chain]) {
      let n = parseAmount(cfg.poolNative, cfg.decimals);
      let t = parseAmount(cfg.poolToken, 6);
      const keep = parseAmount(cfg.keep, cfg.decimals);
      const available = nativeLive > keep ? nativeLive - keep : 0n;
      if (available <= 0n || tokenLive <= 0n) fail('insufficient_liquidity', 'This chain does not currently have enough testnet liquidity.', 503);
      if (available < n) { t = t * available / n; n = available; }
      const fees = bridgeFees(chain);
      state.pools[chain] = { native: n.toString(), token: (t + fees).toString(), bridgeFeesApplied: fees.toString(),
        poolFeesNative: '0', poolFeesToken: '0', swaps: 0, createdAt: new Date().toISOString() };
      save(poolPath, state);
    } else if (syncFees(state, chain)) save(poolPath, state);
    return { state, pool: state.pools[chain], nativeLive, tokenLive, ctx, a, nativeAsset, tokenAsset };
  }

  function sideCheck(side) {
    if (side !== 'buy' && side !== 'sell') fail('invalid_side', 'Choose Buy or Sell.');
  }
  function inputAmount(chain, side, amount) {
    const cfg = chainCheck(chain);
    sideCheck(side);
    const dec = side === 'buy' ? cfg.decimals : 6;
    const raw = parseAmount(amount, side === 'buy' ? cfg.inputDecimals : 6) *
      (side === 'buy' ? 10n ** BigInt(cfg.decimals - cfg.inputDecimals) : 1n);
    const max = side === 'buy' ? parseAmount(cfg.buyMax, cfg.decimals) : parseAmount(cfg.sellMax, 6);
    if (raw > max) fail('amount_limit', 'Maximum per testnet ' + side + ' is ' + fmt(max, dec) + ' ' + (side === 'buy' ? cfg.native : (chain === 'xrpl' ? 'FUZZY' : 'BFUZZY')) + '.');
    return raw;
  }
  function calculate(chain, pool, side, input) {
    const n = BigInt(pool.native), t = BigInt(pool.token);
    return side === 'buy' ? constantProduct(n, t, input) : constantProduct(t, n, input);
  }
  function publicQuote(chain, side, input, live, fixed) {
    const cfg = POOLS[chain], a = live.a, p = live.pool;
    const q = fixed || calculate(chain, p, side, input);
    const inDec = side === 'buy' ? cfg.decimals : 6;
    const outDec = side === 'buy' ? 6 : cfg.decimals;
    return {
      testnetOnly: true, chain, side, chainName: CHAIN_META[chain].name,
      nativeAsset: cfg.native, tokenAsset: a.token,
      inputAsset: side === 'buy' ? cfg.native : a.token,
      outputAsset: side === 'buy' ? a.token : cfg.native,
      amountIn: fmt(input, inDec), amountOut: fmt(q.output, outDec),
      poolFee: fmt(q.fee, inDec), poolFeeBps: 50,
      poolAddress: a.pool,
      depositAddress: side === 'buy' ? a.pool : a.tokenPool,
      reserves: {
        native: fmt(BigInt(p.native), cfg.decimals), token: fmt(BigInt(p.token), 6),
        liveNativeBalance: fmt(live.nativeLive, cfg.decimals), liveTokenBalance: fmt(live.tokenLive, 6),
        bridgeFeesAttributed: fmt(BigInt(p.bridgeFeesApplied || '0'), 6),
        poolFeesNative: fmt(BigInt(p.poolFeesNative || '0'), cfg.decimals),
        poolFeesToken: fmt(BigInt(p.poolFeesToken || '0'), 6),
        bridgeFeeSettlement: 'Bridge fees are attributed to their origin chain and currently settle in the XRPL Fee Vault.',
      },
      limits: { buyMax: cfg.buyMax, sellMax: cfg.sellMax, buyDefault: cfg.buyDefault, sellDefault: '100' },
      model: 'CONSTANT_PRODUCT_TESTNET',
      checkedAt: new Date().toISOString(),
    };
  }

  async function poolQuote(query) {
    const chain = query.chain || 'xrpl';
    const side = query.side || 'buy';
    const cfg = chainCheck(chain);
    sideCheck(side);
    const amount = query.amount === undefined || query.amount === '' ? (side === 'buy' ? cfg.buyDefault : '100') : query.amount;
    const input = inputAmount(chain, side, amount);
    const live = await livePool(chain);
    return publicQuote(chain, side, input, live);
  }

  function today() { return new Date().toISOString().slice(0, 10); }
  function checkUsage(chain, demo) {
    const s = load(poolPath, { pools: {}, usage: {} });
    const u = s.usage?.[today()] || {};
    const count = Number(u[chain] || 0);
    const demoCount = Number(u[chain + ':demo'] || 0);
    if (count >= 100 || (demo && demoCount >= 40))
      fail('daily_limit', 'The daily testnet limit for ' + CHAIN_META[chain].name + ' has been reached. Try again tomorrow.', 429);
  }
  function addUsage(state, chain, demo) {
    const day = today();
    state.usage = { [day]: state.usage?.[day] || {} };
    const u = state.usage[day];
    u[chain] = Number(u[chain] || 0) + 1;
    if (demo) u[chain + ':demo'] = Number(u[chain + ':demo'] || 0) + 1;
  }

  const backing = new Map();
  let backingCompleted = 0;
  async function reserveBacking(chain, output, id) {
    const before = backingCompleted;
    let inv;
    try { inv = await d.getReserveInvariant(); } catch (_) { inv = null; }
    if (!inv || inv.rpcStatus !== 'ok' || !inv.backed1to1 || !inv.zeroBurnVerified)
      fail('reserve_unavailable', 'The 1:1 reserve check is unavailable or degraded. No swap payout was made. Retry verification shortly.', 503);
    let pending = 0;
    for (const [k, v] of backing) if (k !== id) pending += v;
    const needed = Number(fmt(output, 6));
    const available = Number(inv.surplus) - pending - (backingCompleted - before);
    if (!Number.isFinite(available) || available + 1e-9 < needed)
      fail('insufficient_backing', 'The testnet pool does not have enough surplus backing for this swap.', 503);
    backing.set(id, needed);
  }
  function finishBacking(id, used) {
    if (!backing.has(id)) return;
    const v = backing.get(id);
    backing.delete(id);
    if (used) backingCompleted += v;
  }

  async function checkLiquidity(chain, side, output, recipient, live) {
    const cfg = POOLS[chain];
    const p = live.pool;
    if (side === 'buy') {
      if (BigInt(p.token) < output || live.tokenLive < output) fail('insufficient_liquidity', 'The testnet pool has insufficient token liquidity.');
      const asset = live.tokenAsset;
      await readyToReceive(chain, recipient, asset, output, live.ctx);
      const keep = parseAmount(cfg.keep, cfg.decimals);
      if (live.nativeLive < keep / 2n) fail('needs_testnet_gas', CHAIN_META[chain].name + ' pool needs more testnet gas.', 503);
    } else {
      if (BigInt(p.native) < output) fail('insufficient_liquidity', 'The testnet pool has insufficient native liquidity.');
      const keep = parseAmount(cfg.keep, cfg.decimals);
      if (live.nativeLive - output < keep) fail('insufficient_liquidity', 'This payout would reduce the testnet gas reserve too far.');
      await readyToReceive(chain, recipient, live.nativeAsset, output, live.ctx);
    }
  }

  function intents() {
    const all = load(intentPath, {});
    const now = Date.now();
    let changed = false;
    for (const [id, i] of Object.entries(all)) {
      if (!i || !Number.isFinite(i.createdAt) || now - i.createdAt >= 24 * 60 * 60 * 1000) { delete all[id]; changed = true; }
    }
    if (changed) save(intentPath, all);
    return all;
  }
  function saveIntent(i) {
    const all = load(intentPath, {});
    const now = Date.now();
    for (const [id, old] of Object.entries(all)) {
      if (!old || !Number.isFinite(old.createdAt) || now - old.createdAt >= 24 * 60 * 60 * 1000) delete all[id];
    }
    const active = Object.values(all).filter(x => x.chain === i.chain && same(i.chain, x.sender, i.sender));
    if (active.length >= 5) {
      // Replace only the oldest unsigned preparation is unsafe because the server cannot know
      // whether it was signed. Keep the cap and let the user reuse or wait.
      fail('too_many_sender_intents', 'This wallet already has 5 active prepared requests on this chain. Complete one or wait for it to expire.', 429);
    }
    if (Object.keys(all).length >= 5000) fail('too_many_requests', 'Too many prepared requests. Try again later.', 429);
    all[i.id] = i;
    save(intentPath, all);
  }
  function removeIntent(id) {
    const all = load(intentPath, {});
    if (Object.hasOwn(all, id)) { delete all[id]; save(intentPath, all); }
  }

  function normalizeHash(chain, hash) { return h.normalizeHash(chain, hash); }
  function assertUnused(chain, hash) { return h.assertUnused(chain, hash); }
  function replayKey(chain, hash) { return chain.trim().toLowerCase() + ':' + hash.trim().toLowerCase(); }
  function updateProcessed(key, patch) {
    const all = load(processedPath, {});
    all[key] = { ...all[key], ...patch };
    save(processedPath, all);
  }

  function xamanPayment(chain, destination, asset, amount, tag) {
    const params = new URLSearchParams({ amount: fmt(amount, asset.decimals), network: chain === 'xrpl' ? 'XRPL' : 'XAHAU' });
    if (tag !== undefined) params.set('dt', String(tag));
    if (asset.type !== 'native') { params.set('issuer', asset.issuer); params.set('currency', asset.currency); }
    return 'https://xaman.app/detect/request:' + destination + '?' + params.toString();
  }

  // Build an unsigned user transaction. The browser independently checks every field before signing.
  async function buildUserTx(chain, sender, recipient, asset, amount, ctx, opts = {}) {
    const memo = opts.memo || null;
    if (chain === 'xrpl' || chain === 'xahau') {
      const value = asset.type === 'native' ? amount.toString() :
        { currency: asset.currency, issuer: asset.issuer, value: fmt(amount, asset.decimals) };
      const tx = { TransactionType: 'Payment', Account: sender, Destination: recipient, Amount: value };
      if (opts.tag !== undefined) tx.DestinationTag = opts.tag;
      if (memo) tx.Memos = [{ Memo: { MemoType: hex('qg-swap'), MemoData: hex(memo) } }];
      if (opts.wallet === 'xaman') {
        return { manual: true, destination: recipient, amount: fmt(amount, asset.decimals), destinationTag: opts.tag ?? null,
          url: xamanPayment(chain, recipient, asset, amount, opts.tag), transaction: tx };
      }
      const prepared = await h.ledger(chain, client => client.autofill(tx));
      if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
      return { transaction: prepared };
    }
    if (EVM.includes(chain)) {
      const chainId = '0x' + CHAIN_META[chain].chainId.toString(16);
      if (asset.type === 'native') return { transaction: { from: sender, to: recipient, value: '0x' + amount.toString(16), data: '0x', chainId } };
      return { transaction: { from: sender, to: asset.contract, value: '0x0', data: ERC20.encodeFunctionData('transfer', [recipient, amount]), chainId } };
    }
    if (chain === 'solana') {
      const conn = await h.solana();
      const owner = new PublicKey(sender);
      const tx = new Transaction();
      if (asset.type === 'native') {
        tx.add(SystemProgram.transfer({ fromPubkey: owner, toPubkey: new PublicKey(recipient), lamports: amount }));
      } else {
        const program = solProgram(asset);
        const source = solAta(asset, sender);
        const destination = opts.solanaVault ? new PublicKey(ctx.c.solanaVaultAta) : solAta(asset, recipient);
        if (opts.createAta) tx.add(createAssociatedTokenAccountIdempotentInstruction(owner, destination, new PublicKey(recipient), new PublicKey(asset.mint), program));
        tx.add(createTransferCheckedInstruction(source, new PublicKey(asset.mint), destination, owner, amount, asset.decimals, [], program));
      }
      if (memo) tx.add(new TransactionInstruction({ keys: [], programId: new PublicKey(MEMO), data: Buffer.from('QG-SWAP:' + memo) }));
      tx.feePayer = owner;
      tx.recentBlockhash = (await conn.getLatestBlockhash('confirmed')).blockhash;
      return { serialized: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64') };
    }
    if (chain === 'stellar') {
      const acc = await horizon().loadAccount(sender);
      const stellarAsset = asset.type === 'native' ? StellarSdk.Asset.native() : new StellarSdk.Asset(asset.currency, asset.issuer);
      const builder = new StellarSdk.TransactionBuilder(acc, { fee: '1000', networkPassphrase: StellarSdk.Networks.TESTNET });
      if (asset.type === 'native' && !await stellarAccount(recipient)) {
        builder.addOperation(StellarSdk.Operation.createAccount({ destination: recipient, startingBalance: fmt(amount, 7) }));
      } else {
        builder.addOperation(StellarSdk.Operation.payment({ destination: recipient, asset: stellarAsset, amount: fmt(amount, 7) }));
      }
      if (memo) builder.addMemo(StellarSdk.Memo.hash(crypto.createHash('sha256').update('QG-SWAP:' + memo).digest()));
      const tx = builder.setTimeout(180).build();
      return { xdr: tx.toXDR(), networkPassphrase: StellarSdk.Networks.TESTNET, stellarHash: Buffer.from(tx.hash()).toString('hex') };
    }
    fail('invalid_chains', 'Unsupported chain.');
  }

  function walletCheck(chain, wallet) {
    const allowed = EVM.includes(chain) ? ['metamask'] : chain === 'solana' ? ['phantom'] :
      chain === 'stellar' ? ['freighter'] : ['crossmark', 'gemwallet', 'xaman'];
    if (!allowed.includes(wallet)) fail('invalid_wallet', 'Choose a supported testnet wallet for this chain.');
  }

  async function prepareSwap(body) {
    h.testnetOnly(body);
    const { chain, side, wallet } = body;
    chainCheck(chain); sideCheck(side); walletCheck(chain, wallet);
    const ctx = h.context();
    const sender = address(chain, body.senderAddress, ctx);
    if (internal(chain, sender, ctx)) fail('builtin_wallet_not_allowed', 'Use an external wallet for this action.');
    const input = inputAmount(chain, side, body.amount);
    checkUsage(chain, false);
    const live = await livePool(chain);
    const q = calculate(chain, live.pool, side, input);
    if (body.minReceive !== undefined) {
      const minimum = parseAmount(body.minReceive, side === 'buy' ? 6 : POOLS[chain].decimals);
      if (q.output < minimum) fail('quote_changed', 'The pool quote changed. Review the new quote and try again.', 409);
    }
    const inputAsset = side === 'buy' ? live.nativeAsset : live.tokenAsset;
    const senderBalance = await balance(chain, sender, inputAsset, ctx);
    if (senderBalance < input) fail('insufficient_balance', 'Your wallet has ' + fmt(senderBalance, inputAsset.decimals) + ' ' + inputAsset.symbol + ' on ' + CHAIN_META[chain].name + '.');
    await checkLiquidity(chain, side, q.output, sender, live);
    if (side === 'buy') {
      const id = crypto.randomUUID();
      try { await reserveBacking(chain, q.output, id); } finally { finishBacking(id, false); }
    }

    // Reuse an identical preparation to avoid exhausting the per-wallet limit.
    const all = intents();
    let intent = Object.values(all).find(i => i.kind === 'swap' && i.chain === chain && i.side === side &&
      same(chain, i.sender, sender) && i.input === input.toString() && i.wallet === wallet &&
      Date.now() - i.createdAt < 10 * 60 * 1000 && !i.submitted);
    const fresh = !intent;
    if (fresh) {
      const id = crypto.randomBytes(16).toString('hex');
      intent = { id, kind: 'swap', chain, side, sender, wallet, input: input.toString(),
        output: q.output.toString(), fee: q.fee.toString(), createdAt: Date.now() };
      if (wallet === 'xaman') {
        const tags = new Set(Object.values(all).map(i => i.tag));
        let tag; do { tag = crypto.randomInt(1, 4294967295); } while (tags.has(tag));
        intent.tag = tag;
      }
    } else {
      intent = { ...intent, output: q.output.toString(), fee: q.fee.toString() };
    }
    const destination = side === 'buy' ? live.a.pool : live.a.tokenPool;
    const prepared = await buildUserTx(chain, sender, destination, inputAsset, input, ctx, {
      memo: intent.id, tag: intent.tag, wallet, solanaVault: chain === 'solana' && side === 'sell'
    });
    if (chain === 'stellar') {
      intent.stellarHashes = [...(intent.stellarHashes || []), prepared.stellarHash].slice(-10);
    }
    if (fresh) saveIntent(intent);
    else {
      const latest = intents();
      if (!latest[intent.id]) fail('invalid_intent', 'Prepare the swap again.');
      latest[intent.id] = intent;
      save(intentPath, latest);
    }
    return { intentId: intent.id, quote: publicQuote(chain, side, input, live, q), prepared,
      asset: inputAsset, recipient: destination };
  }

  async function verifyDeposit(chain, hash, intent, ctx) {
    const a = accounts(chain, ctx);
    const buy = intent.side === 'buy';
    const expected = BigInt(intent.input);
    const sender = intent.sender;
    const destination = buy ? a.pool : a.tokenPool;
    const mismatch = () => fail('invalid_transaction', 'The on-chain transaction does not match the prepared swap.');
    const timeCheck = ms => {
      if (!Number.isFinite(ms) || ms < intent.createdAt - 120000) fail('invalid_transaction', 'The transaction was made before this swap was prepared.');
    };

    if (chain === 'xrpl' || chain === 'xahau') {
      return h.ledger(chain, async client => {
        let t;
        try { t = (await client.request({ command: 'tx', transaction: hash })).result; }
        catch (e) {
          if (e?.data?.error === 'txnNotFound') fail('tx_pending', 'Waiting for the transaction on ' + CHAIN_META[chain].name + '.', 404);
          throw e;
        }
        if (!t.validated) fail('tx_pending', 'Waiting for ledger validation.', 425);
        if (String(t.hash || '').toUpperCase() !== hash) mismatch();
        const tx = t.tx_json || t, meta = t.meta;
        if (!meta || typeof meta !== 'object' || meta.TransactionResult !== 'tesSUCCESS') fail('tx_failed', 'The source transaction failed.');
        if (chain === 'xahau' && Number(tx.NetworkID) !== 21338) fail('testnet_only', 'Xahau transaction is not a testnet transaction.');
        if (tx.TransactionType !== 'Payment' || tx.Account !== sender || tx.Destination !== destination) mismatch();
        if (Number(tx.Flags || 0) & 0x00020000) fail('invalid_transaction', 'Partial payments are not accepted.');
        const sent = tx.Amount ?? tx.DeliverMax;
        const delivered = meta.delivered_amount ?? meta.DeliveredAmount;
        if (buy) {
          if (typeof sent !== 'string' || typeof delivered !== 'string' || !/^\d+$/.test(sent) || !/^\d+$/.test(delivered) ||
              BigInt(sent) !== expected || BigInt(delivered) !== expected) mismatch();
        } else {
          for (const v of [sent, delivered]) {
            if (!v || typeof v !== 'object' || v.currency !== a.currency || v.issuer !== a.issuer ||
                chainUnits(v.value, 6) !== expected) mismatch();
          }
          if (h.vaultDelta(meta, destination, a.currency, a.issuer) !== expected * 1000n) mismatch();
        }
        const memos = (tx.Memos || []).map(m => m.Memo || {});
        if (intent.wallet === 'xaman') {
          if (tx.DestinationTag !== intent.tag) mismatch();
        } else if (memos.length !== 1 || String(memos[0].MemoType || '').toUpperCase() !== hex('qg-swap') ||
                   String(memos[0].MemoData || '').toUpperCase() !== hex(intent.id)) mismatch();
        const date = t.date ?? tx.date ?? t.close_time_iso;
        timeCheck(typeof date === 'number' ? (date + 946684800) * 1000 : Date.parse(date));
      });
    }
    if (EVM.includes(chain)) {
      return withEvm(chain, async p => {
        const rc = await p.getTransactionReceipt(hash);
        if (!rc) fail('tx_pending', 'Waiting for the transaction on ' + CHAIN_META[chain].name + '.', 404);
        if (rc.status !== 1) fail('tx_failed', 'The source transaction failed.');
        if (!Number.isSafeInteger(rc.blockNumber)) fail('tx_pending', 'Waiting for confirmations.', 425);
        const [latest, finalized] = await Promise.all([p.getBlockNumber(), p.getBlock('finalized').catch(() => null)]);
        const confirmations = latest - rc.blockNumber + 1;
        const isFinalized = !!finalized && Number.isSafeInteger(finalized.number) && finalized.number >= rc.blockNumber;
        if (confirmations < 12 && !isFinalized)
          fail('tx_pending', 'Waiting for finality on ' + CHAIN_META[chain].name + ' (' + Math.max(0, confirmations) + '/12 confirmations).', 425);
        const block = await p.getBlock(rc.blockNumber);
        if (!block || !rc.blockHash || block.hash !== rc.blockHash) fail('tx_pending', 'Waiting for the canonical transaction block.', 425);
        timeCheck(block.timestamp * 1000);
        const tx = await p.getTransaction(hash);
        if (!tx || !same(chain, tx.from, sender) || !same(chain, rc.from, sender)) mismatch();
        if (tx.chainId !== undefined && Number(tx.chainId) !== CHAIN_META[chain].chainId) fail('testnet_only', 'Transaction is not on the expected testnet.');
        if (buy) {
          if (!same(chain, tx.to, destination) || !same(chain, rc.to, destination) || tx.value !== expected ||
              (tx.data && tx.data !== '0x')) mismatch();
        } else {
          if (!same(chain, tx.to, a.contract) || tx.value !== 0n) mismatch();
          const expectedData = ERC20.encodeFunctionData('transfer', [destination, expected]);
          if (String(tx.data).toLowerCase() !== expectedData.toLowerCase()) mismatch();
          const transfers = [];
          for (const log of rc.logs) {
            if (!same(chain, log.address, a.contract)) continue;
            let parsed; try { parsed = ERC20.parseLog(log); } catch (_) { continue; }
            if (parsed?.name === 'Transfer') transfers.push(parsed.args);
          }
          if (transfers.length !== 1 || !same(chain, transfers[0].from, sender) ||
              !same(chain, transfers[0].to, destination) || transfers[0].value !== expected) mismatch();
        }
      });
    }
    if (chain === 'solana') {
      const conn = await h.solana();
      const t = await conn.getParsedTransaction(hash, { commitment: 'finalized', maxSupportedTransactionVersion: 0 });
      if (!t) fail('tx_pending', 'Waiting for Solana Devnet finality.', 404);
      if (!t.meta || t.meta.err !== null) fail('tx_failed', 'The Solana transaction failed.');
      if (t.transaction.signatures[0] !== hash) mismatch();
      timeCheck(Number(t.blockTime) * 1000);
      const keys = t.transaction.message.accountKeys;
      if (!keys.some(k => k.pubkey.toBase58() === sender && k.signer)) mismatch();
      const ixs = t.transaction.message.instructions;
      if ((t.meta.innerInstructions || []).some(i => (i.instructions || []).length)) mismatch();
      let transfers = 0, memos = 0;
      for (const ix of ixs) {
        const program = ix.programId?.toBase58();
        if (program === MEMO && ix.parsed === 'QG-SWAP:' + intent.id) { memos++; continue; }
        if (buy && program === '11111111111111111111111111111111' && ix.parsed?.type === 'transfer') {
          const info = ix.parsed.info;
          if (info.source !== sender || info.destination !== destination || BigInt(info.lamports) !== expected) mismatch();
          transfers++; continue;
        }
        if (!buy && program === TOKEN_PROGRAM_ID.toBase58() && ix.parsed?.type === 'transferChecked') {
          const info = ix.parsed.info;
          if (info.authority !== sender || info.mint !== a.mint || info.destination !== destination ||
              BigInt(info.tokenAmount.amount) !== expected) mismatch();
          transfers++; continue;
        }
        mismatch();
      }
      if (transfers !== 1 || memos !== 1) mismatch();
      return;
    }
    if (chain === 'stellar') {
      const get = async url => {
        const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (r.status === 404) return null;
        if (!r.ok) throw new Error('Stellar RPC unavailable');
        return r.json();
      };
      const base = 'https://horizon-testnet.stellar.org/transactions/' + hash;
      const t = await get(base);
      if (!t) fail('tx_pending', 'Waiting for the Stellar Testnet transaction.', 404);
      if (!t.successful || t.hash !== hash) fail('tx_failed', 'The Stellar transaction failed.');
      timeCheck(Date.parse(t.created_at));
      const ops = await get(base + '/operations?limit=200');
      const records = ops?._embedded?.records || [];
      if (records.length !== 1 || t.operation_count !== 1) mismatch();
      const o = records[0];
      if (o.type !== 'payment' || !o.transaction_successful || o.from !== sender || o.to !== destination ||
          chainUnits(o.amount, 7) !== (buy ? expected : expected * 10n)) mismatch();
      if (buy ? o.asset_type !== 'native' : (o.asset_code !== 'BFUZZY' || o.asset_issuer !== a.issuer)) mismatch();
      const expectedMemo = crypto.createHash('sha256').update('QG-SWAP:' + intent.id).digest('hex');
      if (t.memo_type !== 'hash' || Buffer.from(t.memo || '', 'base64').toString('hex') !== expectedMemo) mismatch();
      return;
    }
    fail('invalid_chains', 'Unsupported chain.');
  }

  // Send from a built-in testnet account. No minting or burning.
  async function sendBuiltIn(chain, fromRole, recipient, asset, amount, reference, onSigned, ctx) {
    const { secret, pub, c } = ctx;
    const demo = fromRole === 'user';
    const a = accounts(chain, ctx);
    if (chain === 'xrpl' || chain === 'xahau') {
      const entry = demo ? secret[chain].user : secret[chain].vault;
      return d.withSigner('ledger:' + entry.address, () => h.ledger(chain, async client => {
        const wallet = xrpl.Wallet.fromSeed(entry.seed);
        const tx = { TransactionType: 'Payment', Account: entry.address, Destination: recipient,
          Amount: asset.type === 'native' ? amount.toString() :
            { currency: asset.currency, issuer: asset.issuer, value: fmt(amount, asset.decimals) },
          Memos: [{ Memo: { MemoType: hex('qg-testnet-trade'), MemoData: hex(String(reference).slice(0, 100)) } }] };
        const prepared = await client.autofill(tx);
        if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
        const signed = wallet.sign(prepared);
        if (onSigned) onSigned(signed.hash);
        const res = await client.submitAndWait(signed.tx_blob);
        const result = res.result?.meta?.TransactionResult || res.result?.engine_result;
        if (result !== 'tesSUCCESS') throw new Error('Testnet settlement failed: ' + result);
        return signed.hash;
      }));
    }
    if (EVM.includes(chain)) {
      return d.withSigner('evm:' + chain + ':' + (demo ? 'demo-user' : 'authority'), () => withEvm(chain, async p => {
        const pair = d.getEvmWalletPair(chain, secret);
        const wallet = new ethers.Wallet(demo ? pair.user.privateKey : pair.auth.privateKey, p);
        const opts = chain === 'bnb_testnet' ? { gasPrice: ethers.parseUnits('0.1', 'gwei') } : {};
        let req;
        if (asset.type === 'native') req = { to: recipient, value: amount, ...opts };
        else if (!demo && asset.standard) {
          const token = new ethers.Contract(asset.contract, load(d.EVM_ARTIFACT_PATH, null).abi, wallet);
          const ref = crypto.createHash('sha256').update('QG-TRADE:' + reference).digest('hex');
          req = await token.releaseFromVault.populateTransaction(recipient, amount, ref, opts);
        } else {
          // Demo sells return BFUZZY to the actual EVM vault without burning.
          const target = recipient;
          if (asset.standard && same(chain, target, a.tokenPool) && demo && reference.startsWith('demo-sell:')) {
            const token = new ethers.Contract(asset.contract, load(d.EVM_ARTIFACT_PATH, null).abi, wallet);
            req = await token.returnToVault.populateTransaction(amount, pub.xrpl.user, opts);
          } else {
            req = { to: asset.contract, value: 0n, data: ERC20.encodeFunctionData('transfer', [target, amount]), ...opts };
          }
        }
        const populated = await wallet.populateTransaction(req);
        const signed = await wallet.signTransaction(populated);
        const hash = ethers.keccak256(signed);
        if (onSigned) onSigned(hash);
        const sent = await p.broadcastTransaction(signed);
        const rc = await sent.wait();
        if (!rc || rc.status !== 1) throw new Error('EVM testnet transaction failed');
        return hash;
      }));
    }
    if (chain === 'solana') {
      return d.withSigner(demo ? 'solana:demo-user' : 'solana:authority', async () => {
        const conn = await h.solana();
        const kp = d.getSolanaKeypair(demo ? secret.solana.user : secret.solana.authority);
        const tx = new Transaction();
        if (asset.type === 'native') tx.add(SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: new PublicKey(recipient), lamports: amount }));
        else {
          const mint = new PublicKey(asset.mint);
          const source = demo ? solAta(asset, kp.publicKey.toBase58()) : new PublicKey(c.solanaVaultAta);
          const destination = recipient === pub.solana.authority ? new PublicKey(c.solanaVaultAta) : solAta(asset, recipient);
          if (!demo && asset.standard) await h.requireSolanaAta(conn, recipient);
          tx.add(createTransferCheckedInstruction(source, mint, destination, kp.publicKey, amount, asset.decimals));
        }
        tx.add(new TransactionInstruction({ keys: [], programId: new PublicKey(MEMO), data: Buffer.from('QG-TRADE:' + String(reference).slice(0, 80)) }));
        const latest = await conn.getLatestBlockhash('confirmed');
        tx.feePayer = kp.publicKey; tx.recentBlockhash = latest.blockhash; tx.sign(kp);
        const bs58 = (await import('bs58')).default;
        const hash = bs58.encode(tx.signature);
        if (onSigned) onSigned(hash);
        await conn.sendRawTransaction(tx.serialize());
        const result = await conn.confirmTransaction({ signature: hash, ...latest }, 'confirmed');
        if (result.value.err) throw new Error('Solana testnet transaction failed');
        return hash;
      });
    }
    if (chain === 'stellar') {
      return d.withSigner(demo ? 'stellar:demo-user' : 'stellar:vault', async () => {
        const server = horizon();
        const kp = StellarSdk.Keypair.fromSecret(demo ? secret.stellar.user.secret : secret.stellar.vault.secret);
        const acc = await server.loadAccount(kp.publicKey());
        const stellarAsset = asset.type === 'native' ? StellarSdk.Asset.native() : new StellarSdk.Asset(asset.currency, asset.issuer);
        const tx = new StellarSdk.TransactionBuilder(acc, { fee: '1000', networkPassphrase: StellarSdk.Networks.TESTNET })
          .addOperation(StellarSdk.Operation.payment({ destination: recipient, asset: stellarAsset, amount: fmt(amount, 7) }))
          .addMemo(StellarSdk.Memo.text('QG:' + String(reference).slice(0, 24))).setTimeout(60).build();
        tx.sign(kp);
        const hash = Buffer.from(tx.hash()).toString('hex');
        if (onSigned) onSigned(hash);
        await server.submitTransaction(tx);
        return hash;
      });
    }
    fail('invalid_chains', 'Unsupported chain.');
  }

  function reservePool(chain, side, input, q, demo) {
    const state = load(poolPath, null);
    if (!state?.pools?.[chain]) throw new Error('Pool state missing');
    syncFees(state, chain);
    const p = state.pools[chain];
    const outKey = side === 'buy' ? 'token' : 'native';
    const inKey = side === 'buy' ? 'native' : 'token';
    if (BigInt(p[outKey]) < q.output) fail('insufficient_liquidity', 'The testnet pool has insufficient liquidity.');
    p[inKey] = (BigInt(p[inKey]) + input).toString();
    p[outKey] = (BigInt(p[outKey]) - q.output).toString();
    const feeKey = side === 'buy' ? 'poolFeesNative' : 'poolFeesToken';
    p[feeKey] = (BigInt(p[feeKey] || '0') + q.fee).toString();
    p.swaps = Number(p.swaps || 0) + 1;
    addUsage(state, chain, demo);
    save(poolPath, state);
  }

  async function payout(chain, side, recipient, input, q, key, reference, mode, ctx) {
    const asset = await resolveAsset(chain, { type: side === 'buy' ? 'fuzzy' : 'native' }, ctx);
    let outputHash = '';
    try {
      outputHash = await sendBuiltIn(chain, 'pool', recipient, asset, q.output, reference,
        hash => updateProcessed(key, { releaseTxHash: hash }), ctx);
    } catch (e) {
      updateProcessed(key, { status: 'needs_review' });
      console.error('Testnet swap settlement needs review:', key, String(e?.code || e?.name || 'Error').slice(0, 100));
      fail('settlement_needs_review', 'Your deposit was recorded, but the swap payout did not finish. Do not send another payment. Keep your transaction hash for recovery.', 502);
    }
    updateProcessed(key, { status: 'completed', releaseTxHash: outputHash });
    const cfg = POOLS[chain];
    const token = chain === 'xrpl' ? 'FUZZY' : 'BFUZZY';
    const record = {
      mode: 'TESTNET_POOL_SWAP_ZERO_BURN', walletMode: mode, chain, side,
      fromChain: chain, toChain: chain,
      amountIn: fmt(input, side === 'buy' ? cfg.decimals : 6),
      amountOut: fmt(q.output, side === 'buy' ? 6 : cfg.decimals),
      inputAsset: side === 'buy' ? cfg.native : token,
      outputAsset: side === 'buy' ? token : cfg.native,
      poolFee: fmt(q.fee, side === 'buy' ? cfg.decimals : 6), poolFeeBps: 50,
      recipientAddress: recipient,
      lockTxHash: load(processedPath, {})[key]?.sourceTxHash || reference,
      releaseTxHash: outputHash,
    };
    record.lockExplorerUrl = CHAIN_META[chain].explorerTx(record.lockTxHash);
    record.releaseExplorerUrl = CHAIN_META[chain].explorerTx(outputHash);
    try { d.appendHistory(record); } catch (_) { console.error('Swap history write failed'); }
    return record;
  }

  async function executeUserSwap(body) {
    h.testnetOnly(body);
    const { chain } = body;
    chainCheck(chain);
    const hash = normalizeHash(chain, body.txHash);
    assertUnused(chain, hash);
    if (typeof body.intentId !== 'string' || !/^[a-f0-9]{32}$/.test(body.intentId)) fail('invalid_intent', 'A prepared swap is required.');
    return d.exclusiveOperation('trade:' + chain, async () => {
      assertUnused(chain, hash);
      const all = intents();
      const intent = Object.hasOwn(all, body.intentId) ? all[body.intentId] : null;
      if (!intent || intent.kind !== 'swap' || intent.chain !== chain) fail('invalid_intent', 'Unknown, expired, or already settled swap request.');
      const ctx = h.context();
      await verifyDeposit(chain, hash, intent, ctx);
      if (internal(chain, intent.sender, ctx)) fail('builtin_wallet_not_allowed', 'Use an external wallet for this action.');
      const input = BigInt(intent.input);
      const q = { output: BigInt(intent.output), fee: BigInt(intent.fee) };
      const live = await livePool(chain);
      await checkLiquidity(chain, intent.side, q.output, intent.sender, live);
      const reservation = crypto.randomUUID();
      let claimed = false;
      try {
        if (intent.side === 'buy') await reserveBacking(chain, q.output, reservation);
        assertUnused(chain, hash);
        // Another request must not settle the same prepared intent with a different transaction.
        if (!Object.hasOwn(load(intentPath, {}), intent.id)) fail('invalid_intent', 'This swap request was already settled.', 409);
        const key = replayKey(chain, hash);
        reservePool(chain, intent.side, input, q, false);
        d.checkAndRecordReplay(chain, hash, {
          mode: 'external_swap', side: intent.side, sender: intent.sender, toChain: chain,
          recipientAddress: intent.sender, sourceTxHash: hash, intentId: intent.id, status: 'processing'
        });
        claimed = true;
        removeIntent(intent.id);
        return { swap: await payout(chain, intent.side, intent.sender, input, q, key, hash, 'external', ctx) };
      } finally { finishBacking(reservation, claimed); }
    });
  }

  async function executeDemoSwap(body) {
    h.testnetOnly(body);
    const { chain, side } = body;
    chainCheck(chain); sideCheck(side);
    const input = inputAmount(chain, side, body.amount);
    return d.exclusiveOperation('trade:' + chain, async () => {
      checkUsage(chain, true);
      const live = await livePool(chain);
      const { ctx, a } = live;
      const q = calculate(chain, live.pool, side, input);
      if (body.minReceive !== undefined) {
        const minimum = parseAmount(body.minReceive, side === 'buy' ? 6 : POOLS[chain].decimals);
        if (q.output < minimum) fail('quote_changed', 'The pool quote changed. Review the new quote and try again.', 409);
      }
      const inputAsset = side === 'buy' ? live.nativeAsset : live.tokenAsset;
      const userBalance = await balance(chain, a.user, inputAsset, ctx);
      if (userBalance < input) fail('insufficient_balance', 'The Instant Demo Wallet has ' + fmt(userBalance, inputAsset.decimals) + ' ' +
        inputAsset.symbol + ' on ' + CHAIN_META[chain].name + '.' + (side === 'sell' ? ' Buy some first, then try selling.' : ''));
      await checkLiquidity(chain, side, q.output, a.user, live);
      const reservation = crypto.randomUUID();
      let deposited = false;
      try {
        if (side === 'buy') await reserveBacking(chain, q.output, reservation);
        reservePool(chain, side, input, q, true);
        const reference = 'demo-' + side + ':' + crypto.randomBytes(16).toString('hex');
        let sourceHash;
        try {
          sourceHash = await sendBuiltIn(chain, 'user', side === 'buy' ? a.pool : a.tokenPool, inputAsset, input, reference, null, ctx);
          deposited = true;
        } catch (e) {
          // Preserve a conservative record if the deposit outcome is unknown.
          const state = load(poolPath, null);
          state.incidents = [...(state.incidents || []), { at: new Date().toISOString(), chain, side, reference, status: 'demo_deposit_needs_review' }].slice(-100);
          save(poolPath, state);
          throw e;
        }
        d.checkAndRecordReplay(chain, sourceHash, { mode: 'demo_swap', side, sender: a.user, toChain: chain,
          recipientAddress: a.user, sourceTxHash: sourceHash, status: 'processing' });
        const key = replayKey(chain, sourceHash);
        return { swap: await payout(chain, side, a.user, input, q, key, sourceHash, 'demo', ctx) };
      } finally { finishBacking(reservation, deposited); }
    });
  }

  async function prepareTransfer(body) {
    h.testnetOnly(body);
    const { chain, wallet } = body;
    chainCheck(chain); walletCheck(chain, wallet);
    const ctx = h.context();
    const sender = address(chain, body.senderAddress, ctx);
    const recipient = address(chain, body.recipientAddress, ctx);
    if (same(chain, sender, recipient)) fail('invalid_address', 'Enter a recipient different from your sending wallet.');
    const asset = await resolveAsset(chain, body.asset, ctx);
    let amount = parseAmount(body.amount, asset.inputDecimals);
    if (asset.type === 'native') amount *= 10n ** BigInt(asset.decimals - asset.inputDecimals);
    if (chain === 'solana' && amount > 18446744073709551615n) fail('invalid_amount', 'Amount is too large for Solana.');
    const have = await balance(chain, sender, asset, ctx);
    if (have < amount) fail('insufficient_balance', 'Your wallet has ' + fmt(have, asset.decimals) + ' ' + asset.symbol + '.');
    const ready = await readyToReceive(chain, recipient, asset, amount, ctx, chain === 'solana');
    const prepared = await buildUserTx(chain, sender, recipient, asset, amount, ctx, { wallet, createAta: ready.create });
    let intentId = null;
    if (chain === 'stellar') {
      intentId = crypto.randomBytes(16).toString('hex');
      saveIntent({ id: intentId, kind: 'stellar', chain, sender, createdAt: Date.now(), stellarHashes: [prepared.stellarHash] });
    }
    return { intentId, prepared, asset, recipient, amountRaw: amount.toString(), createsTokenAccount: ready.create };
  }

  async function submitTradeStellar(body) {
    h.testnetOnly(body);
    const all = intents();
    const i = typeof body.intentId === 'string' && Object.hasOwn(all, body.intentId) ? all[body.intentId] : null;
    if (!i || i.chain !== 'stellar' || !['stellar', 'swap'].includes(i.kind)) fail('invalid_intent', 'Stellar signing request expired. Prepare the transaction again.');
    if (typeof body.signedXdr !== 'string') fail('invalid_transaction', 'Missing signed Stellar transaction.');
    let tx;
    try { tx = new StellarSdk.Transaction(body.signedXdr, StellarSdk.Networks.TESTNET); }
    catch (_) { fail('invalid_transaction', 'Invalid Stellar Testnet transaction.'); }
    const hash = Buffer.from(tx.hash()).toString('hex');
    if (!(i.stellarHashes || []).includes(hash) || tx.source !== i.sender)
      fail('invalid_transaction', 'Signed Stellar transaction differs from the prepared testnet transaction.');
    try {
      const r = await horizon().submitTransaction(tx);
      if (i.kind === 'stellar') removeIntent(i.id);
      return { hash: r.hash };
    } catch (e) {
      const existing = await fetch('https://horizon-testnet.stellar.org/transactions/' + hash, { signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (existing?.ok && (await existing.json()).successful) {
        if (i.kind === 'stellar') removeIntent(i.id);
        return { hash };
      }
      fail('stellar_submit_failed', 'Stellar Testnet rejected the transaction.');
    }
  }

  async function findTradeManual(body) {
    h.testnetOnly(body);
    const all = intents();
    const i = typeof body.intentId === 'string' && Object.hasOwn(all, body.intentId) ? all[body.intentId] : null;
    if (!i || i.kind !== 'swap' || i.wallet !== 'xaman') fail('invalid_intent', 'Unknown, expired, or already settled Xaman request.');
    const a = accounts(i.chain);
    const destination = i.side === 'buy' ? a.pool : a.tokenPool;
    return h.ledger(i.chain, async client => {
      const r = await client.request({ command: 'account_tx', account: i.sender, ledger_index_min: -1, ledger_index_max: -1, limit: 50, forward: false });
      for (const entry of r.result.transactions || []) {
        const tx = entry.tx_json || entry.tx || {};
        if (entry.validated && entry.meta?.TransactionResult === 'tesSUCCESS' && tx.TransactionType === 'Payment' &&
            tx.Account === i.sender && tx.Destination === destination && tx.DestinationTag === i.tag)
          return { found: true, txHash: entry.hash || tx.hash };
      }
      return { found: false };
    });
  }

  async function executeDemoTransfer(body) {
    h.testnetOnly(body);
    const { chain } = body;
    const cfg = chainCheck(chain);
    const ctx = h.context();
    const recipient = address(chain, body.recipientAddress, ctx);
    if (!body.asset || !['native', 'fuzzy'].includes(body.asset.type))
      fail('external_wallet_required', 'Connect your testnet wallet to send a custom token.');
    const asset = await resolveAsset(chain, body.asset, ctx);
    const a = accounts(chain, ctx);
    if (same(chain, recipient, a.user)) fail('invalid_address', 'Enter a recipient different from the Instant Demo Wallet.');
    if (internal(chain, recipient, ctx)) fail('invalid_address', 'Use a personal testnet wallet address, not a bridge vault or issuer.');
    let amount = parseAmount(body.amount, asset.inputDecimals);
    if (asset.type === 'native') amount *= 10n ** BigInt(asset.decimals - asset.inputDecimals);
    const max = asset.type === 'native' ? parseAmount(cfg.buyMax, cfg.decimals) : parseAmount('100', 6);
    if (amount > max) fail('amount_limit', 'Instant Demo Wallet transfers are limited to ' + fmt(max, asset.decimals) + ' ' + asset.symbol + '. Connect your own testnet wallet to send more.');
    return d.exclusiveOperation('trade:' + chain, async () => {
      checkUsage(chain, true);
      const have = await balance(chain, a.user, asset, ctx);
      if (have < amount) fail('insufficient_balance', 'The Instant Demo Wallet has ' + fmt(have, asset.decimals) + ' ' + asset.symbol + ' on ' + CHAIN_META[chain].name + '.');
      await readyToReceive(chain, recipient, asset, amount, ctx);
      if (!load(poolPath, null)?.pools?.[chain]) await livePool(chain);
      const state = load(poolPath, null);
      addUsage(state, chain, true);
      save(poolPath, state);
      const reference = 'demo-transfer:' + crypto.randomBytes(16).toString('hex');
      const hash = await sendBuiltIn(chain, 'user', recipient, asset, amount, reference, null, ctx);
      d.checkAndRecordReplay(chain, hash, { mode: 'demo_transfer', toChain: chain, releaseTxHash: hash, status: 'completed' });
      const record = { mode: 'TESTNET_SAME_CHAIN_TRANSFER', walletMode: 'demo', chain, fromChain: chain, toChain: chain,
        amount: fmt(amount, asset.decimals), asset: asset.symbol, recipientAddress: recipient,
        releaseTxHash: hash, releaseExplorerUrl: CHAIN_META[chain].explorerTx(hash) };
      try { d.appendHistory(record); } catch (_) {}
      return { transfer: record };
    });
  }

  return { poolQuote, prepareSwap, executeUserSwap, executeDemoSwap, prepareTransfer,
    submitTradeStellar, findTradeManual, executeDemoTransfer };
}
