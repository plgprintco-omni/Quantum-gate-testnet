import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Bridge fees, in 6-decimal base units.
// XRPL Testnet -> any spoke: 0%.
// Any live spoke -> XRPL Testnet: exactly 0.50%, rounded down to 0.000001 FUZZY.
// The fee is paid in FUZZY to the existing XRPL Fee Vault and attributed to the
// originating spoke in a persistent accounting ledger. No tokens are burned.
export const FEE_VAULT_XRPL = 'rKB59TLGdfTfXJVcx5fb8wkep8k5dRKtsz';
export const FEE_SPOKES = ['solana', 'xahau', 'stellar', 'base_sepolia', 'bnb_testnet', 'hedera_testnet'];

export function formatUnits6(raw) {
  const n = BigInt(raw);
  const whole = n / 1000000n;
  const frac = (n % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return whole.toString() + (frac ? '.' + frac : '');
}

export function calculateBridgeFee(fromChain, amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid bridge fee amount');
  const amountRaw = BigInt(amount) * 1000000n;
  const feeRaw = fromChain === 'xrpl' ? 0n : amountRaw * 50n / 10000n;
  const netRaw = amountRaw - feeRaw;
  return {
    amountRaw, feeRaw, netRaw,
    bridgeFee: Number(formatUnits6(feeRaw)),
    net: Number(formatUnits6(netRaw)),
    feeString: formatUnits6(feeRaw),
    netString: formatUnits6(netRaw),
  };
}

export function feeRecord(fromChain, calc) {
  return {
    bridgeFeeBps: fromChain === 'xrpl' ? 0 : 50,
    bridgeFeeBaseUnits: calc.feeRaw.toString(),
    netDeliveredBaseUnits: calc.netRaw.toString(),
    feeOriginChain: fromChain,
    feeCurrency: 'FUZZY',
    feeSettlementChain: calc.feeRaw > 0n ? 'xrpl' : null,
    feeDestination: calc.feeRaw > 0n ? FEE_VAULT_XRPL : null,
    feeRouting: calc.feeRaw > 0n ? 'XRPL_FEE_VAULT_ATTRIBUTED_TO_ORIGIN_CHAIN' : 'NO_FEE',
  };
}

function feePath(base) { return path.join(base, 'state', 'bridge-fees-by-origin.json'); }
function empty() {
  return { version: 1, currency: 'FUZZY', decimals: 6, chains: {}, transactions: {} };
}
function load(base) {
  const p = feePath(base);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : empty();
}

export function recordBridgeFee(base, record) {
  if (!record.bridgeFee || record.fromChain === 'xrpl') return;
  const calc = record.bridgeFeeBaseUnits !== undefined
    ? BigInt(record.bridgeFeeBaseUnits)
    : BigInt(Math.round(Number(record.bridgeFee) * 1000000));
  const data = load(base);
  const key = String(record.fromChain).toLowerCase() + ':' + String(record.lockTxHash).trim().toLowerCase();
  if (Object.hasOwn(data.transactions, key)) return;
  const origin = record.fromChain;
  const c = data.chains[origin] || { totalBaseUnits: '0', count: 0 };
  c.totalBaseUnits = (BigInt(c.totalBaseUnits) + calc).toString();
  c.count += 1;
  data.chains[origin] = c;
  data.transactions[key] = {
    at: new Date().toISOString(), originChain: origin,
    feeBaseUnits: calc.toString(), feeTxHash: record.feeTxHash || null,
    settlementChain: 'xrpl', destination: FEE_VAULT_XRPL,
  };
  const p = feePath(base);
  const tmp = p + '.' + process.pid + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try {
    const fd = fs.openSync(tmp, 'wx');
    try { fs.writeFileSync(fd, JSON.stringify(data, null, 2)); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    fs.renameSync(tmp, p);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw e;
  }
}

export function getBridgeFeeAccounting(base) {
  const data = load(base);
  const chains = {};
  chains.xrpl = { direction: 'XRPL Testnet -> spoke', feePercent: 0, collected: 0, collectedBaseUnits: '0', count: 0 };
  for (const c of FEE_SPOKES) {
    const e = data.chains[c] || { totalBaseUnits: '0', count: 0 };
    chains[c] = {
      direction: c + ' -> XRPL Testnet', feePercent: 0.5,
      collected: Number(formatUnits6(e.totalBaseUnits)),
      collectedBaseUnits: e.totalBaseUnits, count: e.count,
      settlementChain: 'xrpl', destination: FEE_VAULT_XRPL,
    };
  }
  return { currency: 'FUZZY', decimals: 6, scope: 'Completed transfers since per-origin fee accounting was enabled', chains };
}
