import { createUserBridge } from './user-bridge.mjs';
import { createTrade } from './trade.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { calculateBridgeFee, feeRecord, recordBridgeFee, getBridgeFeeAccounting } from './bridge-fees.mjs';
import * as xrpl from 'xrpl';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  setAuthority,
  AuthorityType,
  createTransferInstruction,
  getAccount,
  getMint,
} from '@solana/spl-token';
import * as StellarSdk from '@stellar/stellar-sdk';
import { ethers } from 'ethers';
import * as bip39 from 'bip39';
import { bech32 } from 'bech32';

export const BASE_DIR = 'C:\\bcdex-8chain-testnet-20261226';
const WALLETS_SECRET_PATH = path.join(BASE_DIR, 'wallets', 'wallets-secret.json');
const WALLETS_PUBLIC_PATH = path.join(BASE_DIR, 'wallets', 'wallets-public.json');
const CONTRACTS_PATH = path.join(BASE_DIR, 'state', 'contracts.json');
const PROCESSED_TXS_PATH = path.join(BASE_DIR, 'state', 'processed-txs.json');
const HISTORY_PATH = path.join(BASE_DIR, 'state', 'history.json');
const REPORT_PATH = path.join(BASE_DIR, 'test-report-public.json');
const EVM_ARTIFACT_PATH = path.join(BASE_DIR, 'contracts', 'BFuzzyTestnet.artifact.json');

export const FUZZY_HEX = '46555A5A59000000000000000000000000000000'; // "FUZZY"
export const BFUZZY_HEX = '4246555A5A590000000000000000000000000000'; // "BFUZZY"
export const BRIDGE_FEE_BPS = 50; // 0.50%
export const SPOKE_FIXED_SUPPLY = 100_000_000;

const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');

export const CHAIN_META = {
  xrpl: {
    id: 'xrpl',
    name: 'XRPL Testnet',
    role: 'Hub Custody Vault',
    rpc: 'wss://s.altnet.rippletest.net:51233',
    faucet: 'https://faucet.altnet.rippletest.net/accounts',
    explorerTx: (h) => `https://testnet.xrpl.org/transactions/${h}`,
    explorerAddr: (a) => `https://testnet.xrpl.org/accounts/${a}`,
    nativeSymbol: 'XRP',
  },
  solana: {
    id: 'solana',
    name: 'Solana Devnet',
    role: 'Fixed-Supply Lock-and-Release Vault (SPL)',
    rpc: 'https://api.devnet.solana.com',
    faucet: 'https://faucet.solana.com/',
    explorerTx: (h) => `https://explorer.solana.com/tx/${h}?cluster=devnet`,
    explorerAddr: (a) => `https://solscan.io/account/${a}?cluster=devnet`,
    nativeSymbol: 'SOL',
  },
  xahau: {
    id: 'xahau',
    name: 'Xahau Testnet',
    role: 'Fixed-Supply Lock-and-Release Vault (IOU)',
    rpc: 'wss://xahau-test.net',
    faucet: 'https://xahau-test.net/accounts',
    explorerTx: (h) => `https://test.xahauexplorer.com/en/tx/${h}`,
    explorerAddr: (a) => `https://test.xahauexplorer.com/en/explorer/${a}`,
    nativeSymbol: 'XAH',
  },
  stellar: {
    id: 'stellar',
    name: 'Stellar Testnet',
    role: 'Fixed-Supply Lock-and-Release Vault (Asset)',
    rpc: 'https://horizon-testnet.stellar.org',
    faucet: 'https://friendbot.stellar.org/',
    explorerTx: (h) => `https://stellar.expert/explorer/testnet/tx/${h}`,
    explorerAddr: (a) => `https://stellar.expert/explorer/testnet/account/${a}`,
    nativeSymbol: 'XLM',
  },
  base_sepolia: {
    id: 'base_sepolia',
    name: 'Base Sepolia',
    role: 'Fixed-Supply Lock-and-Release Vault (ERC-20)',
    chainId: 84532,
    rpc: 'https://sepolia.base.org',
    faucet: 'https://portal.cdp.coinbase.com/products/faucet',
    explorerTx: (h) => `https://sepolia.basescan.org/tx/${h}`,
    explorerAddr: (a) => `https://sepolia.basescan.org/address/${a}`,
    nativeSymbol: 'ETH',
  },
  bnb_testnet: {
    id: 'bnb_testnet',
    name: 'BNB Smart Chain Testnet',
    role: 'Fixed-Supply Lock-and-Release Vault (BEP-20)',
    chainId: 97,
    rpc: 'https://data-seed-prebsc-1-s1.binance.org:8545',
    faucet: 'https://www.bnbchain.org/en/testnet-faucet',
    explorerTx: (h) => `https://testnet.bscscan.com/tx/${h}`,
    explorerAddr: (a) => `https://testnet.bscscan.com/address/${a}`,
    nativeSymbol: 'tBNB',
  },
  hedera_testnet: {
    id: 'hedera_testnet',
    name: 'Hedera Testnet',
    role: 'Fixed-Supply Lock-and-Release Vault (EVM ERC-20)',
    chainId: 296,
    rpc: 'https://testnet.hashio.io/api',
    faucet: 'https://portal.hedera.com/faucet',
    explorerTx: (h) => `https://hashscan.io/testnet/transaction/${h}`,
    explorerAddr: (a) => `https://hashscan.io/testnet/account/${a}`,
    nativeSymbol: 'HBAR',
  },
  midnight_testnet: {
    id: 'midnight_testnet',
    name: 'Midnight Preview',
    role: 'Fixed-Supply Lock-and-Release Vault (Privacy ZK)',
    rpc: 'https://rpc.preview.midnight.network/',
    faucet: 'https://faucet.preview.midnight.network/',
    explorerTx: (h) => `https://preview.midnightexplorer.com/tx/${h}`,
    explorerAddr: () => `https://preview.midnightexplorer.com/`,
    nativeSymbol: 'tNIGHT',
  },
};

function readJson(p, fallback) {
  try {
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = p + '.' + process.pid + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try {
    const fd = fs.openSync(tmp, 'wx');
    try { fs.writeFileSync(fd, JSON.stringify(obj, null, 2), 'utf8'); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
    fs.renameSync(tmp, p);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw e;
  }
}

function writeJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function toHex(str) {
  return Buffer.from(str, 'utf8').toString('hex').toUpperCase();
}

// ============================================================================
// 1. WALLET GENERATION & MIGRATION (DEDICATED SPOKE BRIDGE VAULTS)
// ============================================================================
export function initAllWallets() {
  if (fs.existsSync(WALLETS_SECRET_PATH) && fs.existsSync(WALLETS_PUBLIC_PATH)) {
    const secret = readJson(WALLETS_SECRET_PATH, {});
    const pub = readJson(WALLETS_PUBLIC_PATH, {});
    let changed = false;

    // Ensure dedicated Spoke Bridge Vault accounts exist for Xahau & Stellar
    if (secret.xahau && !secret.xahau.vault) {
      const xv = xrpl.Wallet.generate();
      secret.xahau.vault = { address: xv.address, seed: xv.seed };
      pub.xahau.vault = xv.address;
      changed = true;
    }
    if (secret.stellar && !secret.stellar.vault) {
      const sv = StellarSdk.Keypair.random();
      secret.stellar.vault = { address: sv.publicKey(), secret: sv.secret() };
      pub.stellar.vault = sv.publicKey();
      changed = true;
    }
    if (changed) {
      writeJson(WALLETS_SECRET_PATH, secret);
      writeJson(WALLETS_PUBLIC_PATH, pub);
    }
    return { secret, pub };
  }

  const xrplIssuer = xrpl.Wallet.generate();
  const xrplVault = xrpl.Wallet.generate();
  const xrplFeeVault = xrpl.Wallet.generate();
  const xrplUser = xrpl.Wallet.generate();

  const solAuth = Keypair.generate();
  const solUser = Keypair.generate();

  const xahauIssuer = xrpl.Wallet.generate();
  const xahauVault = xrpl.Wallet.generate();
  const xahauUser = xrpl.Wallet.generate();

  const xlmIssuer = StellarSdk.Keypair.random();
  const xlmVault = StellarSdk.Keypair.random();
  const xlmUser = StellarSdk.Keypair.random();

  const evmAuth = ethers.Wallet.createRandom();
  const evmUser = ethers.Wallet.createRandom();
  const hederaAuth = ethers.Wallet.createRandom();
  const hederaUser = ethers.Wallet.createRandom();

  const midnightMnemonic = bip39.generateMnemonic(256);
  const midnightSeed = bip39.mnemonicToSeedSync(midnightMnemonic);
  const midnightPubBytes = crypto.createHash('sha256').update(midnightSeed.subarray(0, 32)).digest();
  const midnightAddr = bech32.encode('mn_shield-addr_test', bech32.toWords(midnightPubBytes), 120);

  const secret = {
    createdAt: new Date().toISOString(),
    warning: 'EPHEMERAL TESTNET-ONLY WALLETS — ZERO REAL VALUE',
    xrpl: {
      issuer: { address: xrplIssuer.address, seed: xrplIssuer.seed },
      vault: { address: xrplVault.address, seed: xrplVault.seed },
      feeVault: { address: xrplFeeVault.address, seed: xrplFeeVault.seed },
      user: { address: xrplUser.address, seed: xrplUser.seed },
    },
    solana: {
      authority: { address: solAuth.publicKey.toBase58(), secretKey: Array.from(solAuth.secretKey) },
      user: { address: solUser.publicKey.toBase58(), secretKey: Array.from(solUser.secretKey) },
    },
    xahau: {
      issuer: { address: xahauIssuer.address, seed: xahauIssuer.seed },
      vault: { address: xahauVault.address, seed: xahauVault.seed },
      user: { address: xahauUser.address, seed: xahauUser.seed },
    },
    stellar: {
      issuer: { address: xlmIssuer.publicKey(), secret: xlmIssuer.secret() },
      vault: { address: xlmVault.publicKey(), secret: xlmVault.secret() },
      user: { address: xlmUser.publicKey(), secret: xlmUser.secret() },
    },
    evm: {
      authority: { address: evmAuth.address, privateKey: evmAuth.privateKey },
      user: { address: evmUser.address, privateKey: evmUser.privateKey },
    },
    hedera: {
      authority: { address: hederaAuth.address, privateKey: hederaAuth.privateKey },
      user: { address: hederaUser.address, privateKey: hederaUser.privateKey },
    },
    midnight: {
      authority: { address: midnightAddr, mnemonic: midnightMnemonic },
    },
  };

  const pub = {
    createdAt: secret.createdAt,
    xrpl: {
      issuer: secret.xrpl.issuer.address,
      vault: secret.xrpl.vault.address,
      feeVault: secret.xrpl.feeVault.address,
      user: secret.xrpl.user.address,
    },
    solana: {
      authority: secret.solana.authority.address,
      user: secret.solana.user.address,
    },
    xahau: {
      issuer: secret.xahau.issuer.address,
      vault: secret.xahau.vault.address,
      user: secret.xahau.user.address,
    },
    stellar: {
      issuer: secret.stellar.issuer.address,
      vault: secret.stellar.vault.address,
      user: secret.stellar.user.address,
    },
    base_sepolia: {
      authority: secret.evm.authority.address,
      user: secret.evm.user.address,
    },
    bnb_testnet: {
      authority: secret.evm.authority.address,
      user: secret.evm.user.address,
    },
    hedera_testnet: {
      authority: secret.hedera.authority.address,
      user: secret.hedera.user.address,
    },
    midnight_testnet: {
      authority: secret.midnight.authority.address,
    },
  };

  writeJson(WALLETS_SECRET_PATH, secret);
  writeJson(WALLETS_PUBLIC_PATH, pub);
  return { secret, pub };
}

// ============================================================================
// 2. ANTI-REPLAY LEDGER & HISTORY
// ============================================================================
export function normalizeReplayKey(chain, txHash) {
  if (typeof txHash !== 'string' || !txHash.trim()) throw new Error('Invalid transaction hash');
  return String(chain).trim().toLowerCase() + ':' + txHash.trim().toLowerCase();
}
function normalizedStoredKey(key) {
  const i = key.indexOf(':');
  if (i < 0) return key.trim().toLowerCase();
  return key.slice(0, i).trim().toLowerCase() + ':' + key.slice(i + 1).trim().toLowerCase();
}
export function checkAndRecordReplay(chain, txHash, meta = {}) {
  const key = normalizeReplayKey(chain, txHash);
  const ledger = fs.existsSync(PROCESSED_TXS_PATH) ? JSON.parse(fs.readFileSync(PROCESSED_TXS_PATH, 'utf8')) : {};
  for (const existing of Object.keys(ledger)) {
    if (normalizedStoredKey(existing) === key) {
      throw new Error('REPLAY_DETECTED: ' + key + ' already processed at ' + ledger[existing]?.at);
    }
  }
  // Only the replay key is lowercased. Solana signatures sent to RPC retain their original base58 case.
  ledger[key] = { at: new Date().toISOString(), ...meta, ...(String(chain).trim().toLowerCase() === 'solana' ? { originalTxHash: txHash.trim() } : {}) };
  writeJsonAtomic(PROCESSED_TXS_PATH, ledger);
  return true;
}

export function appendHistory(entry) {
  const hist = readJson(HISTORY_PATH, []);
  hist.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), ...entry });
  writeJson(HISTORY_PATH, hist.slice(0, 100));
}

export function getHistory() {
  return readJson(HISTORY_PATH, []);
}

export function getContracts() {
  return readJson(CONTRACTS_PATH, {});
}

function saveContracts(c) {
  writeJson(CONTRACTS_PATH, c);
}

// ============================================================================
// 3. XRPL & XAHAU HELPERS
// ============================================================================
async function withXrplClient(rpcUrl, fn) {
  const client = new xrpl.Client(rpcUrl, { connectionTimeout: 20000 });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.disconnect().catch(() => {});
  }
}

async function fundXrplLikeFaucet(faucetUrl, address) {
  const resp = await fetch(faucetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination: address }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Faucet ${faucetUrl} failed (${resp.status}): ${txt.slice(0, 160)}`);
  }
  return await resp.json();
}

async function getXrplNativeBalance(client, address) {
  try {
    const info = await client.request({ command: 'account_info', account: address, ledger_index: 'validated' });
    return Number(info.result.account_data.Balance) / 1_000_000;
  } catch {
    return 0;
  }
}

async function getXrplTokenBalance(client, address, currencyHex, issuer, strict = false) {
  try {
    const lines = await client.request({ command: 'account_lines', account: address, peer: issuer, ledger_index: 'validated' });
    if (strict && !Array.isArray(lines.result?.lines)) throw new Error('Invalid account lines response');
    const line = (lines.result.lines || []).find((l) => l.currency === currencyHex && l.account === issuer);
    if (strict && !line) throw new Error('Required reserve trustline missing');
    const balance = line ? Number(line.balance) : 0;
    if (strict && !Number.isFinite(balance)) throw new Error('Invalid reserve balance');
    return balance;
  } catch (e) {
    if (strict) throw e;
    return 0;
  }
}

async function submitXrplTx(client, wallet, tx) {
  return withSigner('ledger:' + String(tx.Account || wallet.classicAddress || wallet.address), () => submitXrplTxNow(client, wallet, tx));
}
async function submitXrplTxNow(client, wallet, tx) {
  const prepared = await client.autofill(tx);
  if (Number(prepared.Fee || 0) < 5000) prepared.Fee = '5000';
  const signed = wallet.sign(prepared);
  const res = await client.submitAndWait(signed.tx_blob);
  const result = res.result?.meta?.TransactionResult || res.result?.engine_result;
  if (result !== 'tesSUCCESS') {
    throw new Error(`XRPL/Xahau tx failed: ${result}`);
  }
  return res.result.hash;
}

export async function setupXrplTestnet() {
  const { secret } = initAllWallets();
  const contracts = getContracts();
  return await withXrplClient(CHAIN_META.xrpl.rpc, async (client) => {
    for (const r of ['issuer', 'vault', 'feeVault', 'user']) {
      const addr = secret.xrpl[r].address;
      const bal = await getXrplNativeBalance(client, addr);
      if (bal < 5) {
        await fundXrplLikeFaucet(CHAIN_META.xrpl.faucet, addr);
        await sleep(2500);
      }
    }

    const issuerW = xrpl.Wallet.fromSeed(secret.xrpl.issuer.seed);
    const vaultW = xrpl.Wallet.fromSeed(secret.xrpl.vault.seed);
    const feeVaultW = xrpl.Wallet.fromSeed(secret.xrpl.feeVault.seed);
    const userW = xrpl.Wallet.fromSeed(secret.xrpl.user.seed);

    if (!contracts.xrplSetupDone) {
      await submitXrplTx(client, issuerW, {
        TransactionType: 'AccountSet',
        Account: issuerW.address,
        SetFlag: xrpl.AccountSetAsfFlags.asfDefaultRipple,
      });
      for (const w of [vaultW, feeVaultW, userW]) {
        await submitXrplTx(client, w, {
          TransactionType: 'TrustSet',
          Account: w.address,
          LimitAmount: { currency: FUZZY_HEX, issuer: issuerW.address, value: '1000000000' },
        });
      }
      const issueHash = await submitXrplTx(client, issuerW, {
        TransactionType: 'Payment',
        Account: issuerW.address,
        Destination: userW.address,
        Amount: { currency: FUZZY_HEX, issuer: issuerW.address, value: String(SPOKE_FIXED_SUPPLY) },
      });
      contracts.xrplSetupDone = true;
      contracts.xrplFuzzyIssuer = issuerW.address;
      contracts.xrplInitialMintTx = issueHash;
      saveContracts(contracts);
    }

    return {
      status: 'READY',
      issuer: issuerW.address,
      vaultFuzzy: await getXrplTokenBalance(client, vaultW.address, FUZZY_HEX, issuerW.address),
      userFuzzy: await getXrplTokenBalance(client, userW.address, FUZZY_HEX, issuerW.address),
      feeVaultFuzzy: await getXrplTokenBalance(client, feeVaultW.address, FUZZY_HEX, issuerW.address),
    };
  });
}

// Fixed-Supply Lock-and-Release Vault setup for Xahau Testnet
export async function setupXahauTestnet() {
  const { secret, pub } = initAllWallets();
  const contracts = getContracts();
  return await withXrplClient(CHAIN_META.xahau.rpc, async (client) => {
    const issuerBal = await getXrplNativeBalance(client, secret.xahau.issuer.address);
    if (issuerBal < 5) {
      const fResp = await fundXrplLikeFaucet(CHAIN_META.xahau.faucet, secret.xahau.issuer.address);
      if (fResp?.account?.address && fResp?.account?.secret) {
        secret.xahau.issuer = { address: fResp.account.address, seed: fResp.account.secret };
        pub.xahau.issuer = fResp.account.address;
        writeJson(WALLETS_SECRET_PATH, secret);
        writeJson(WALLETS_PUBLIC_PATH, pub);
      }
      await sleep(4000);
    }

    const issuerW = xrpl.Wallet.fromSeed(secret.xahau.issuer.seed);
    const vaultW = xrpl.Wallet.fromSeed(secret.xahau.vault.seed);
    const userW = xrpl.Wallet.fromSeed(secret.xahau.user.seed);

    for (const [label, w] of [['vault', vaultW], ['user', userW]]) {
      const b = await getXrplNativeBalance(client, w.address);
      if (b < 5) {
        console.log(`[Xahau] Funding ${label} (${w.address}) with 50 XAH from issuer...`);
        await submitXrplTx(client, issuerW, {
          TransactionType: 'Payment',
          Account: issuerW.address,
          Destination: w.address,
          Amount: '50000000',
        });
      }
    }

    if (!contracts.xahauSetupDone) {
      await submitXrplTx(client, issuerW, {
        TransactionType: 'AccountSet',
        Account: issuerW.address,
        SetFlag: xrpl.AccountSetAsfFlags.asfDefaultRipple,
      });
      await submitXrplTx(client, userW, {
        TransactionType: 'TrustSet',
        Account: userW.address,
        LimitAmount: { currency: BFUZZY_HEX, issuer: issuerW.address, value: '1000000000' },
      });
      contracts.xahauSetupDone = true;
      contracts.xahauBfuzzyIssuer = issuerW.address;
      saveContracts(contracts);
    }

    if (!contracts.xahauVaultFunded) {
      console.log('[Xahau] Setting BFUZZY trustline on XAHAU_BRIDGE_VAULT...');
      await submitXrplTx(client, vaultW, {
        TransactionType: 'TrustSet',
        Account: vaultW.address,
        LimitAmount: { currency: BFUZZY_HEX, issuer: issuerW.address, value: '1000000000' },
      });
      const existingUserBal = await getXrplTokenBalance(client, userW.address, BFUZZY_HEX, issuerW.address);
      const toVault = SPOKE_FIXED_SUPPLY - existingUserBal;
      console.log(`[Xahau] Funding XAHAU_BRIDGE_VAULT ONCE with fixed supply ${toVault} BFUZZY (zero-burn vault)...`);
      const fundTx = await submitXrplTx(client, issuerW, {
        TransactionType: 'Payment',
        Account: issuerW.address,
        Destination: vaultW.address,
        Amount: { currency: BFUZZY_HEX, issuer: issuerW.address, value: String(toVault) },
      });
      contracts.xahauVaultFunded = true;
      contracts.xahauFixedSupply = SPOKE_FIXED_SUPPLY;
      contracts.xahauVaultFundTx = fundTx;
      saveContracts(contracts);
    }

    return {
      status: 'READY',
      issuer: issuerW.address,
      vault: vaultW.address,
      vaultBfuzzy: await getXrplTokenBalance(client, vaultW.address, BFUZZY_HEX, issuerW.address),
      userBfuzzy: await getXrplTokenBalance(client, userW.address, BFUZZY_HEX, issuerW.address),
    };
  });
}

// ============================================================================
// 4. SOLANA DEVNET HELPERS (FIXED-SUPPLY VAULT + REVOKED MINT AUTHORITY)
// ============================================================================
function getSolanaKeypair(entry) {
  return Keypair.fromSecretKey(Uint8Array.from(entry.secretKey));
}

async function getSolanaConnection() {
  return new Connection(CHAIN_META.solana.rpc, 'confirmed');
}

export async function setupSolanaDevnet() {
  const { secret } = initAllWallets();
  const contracts = getContracts();
  const conn = await getSolanaConnection();
  const auth = getSolanaKeypair(secret.solana.authority);
  const user = getSolanaKeypair(secret.solana.user);

  const authBal = (await conn.getBalance(auth.publicKey)) / LAMPORTS_PER_SOL;
  if (authBal < 0.05) {
    throw new Error(`Solana Devnet authority (${auth.publicKey.toBase58()}) needs free faucet SOL from https://faucet.solana.com/`);
  }

  const userBal = (await conn.getBalance(user.publicKey)) / LAMPORTS_PER_SOL;
  if (userBal < 0.005 && authBal >= 0.03) {
    const { SystemProgram } = await import('@solana/web3.js');
    const tx = new Transaction().add(
      SystemProgram.transfer({ fromPubkey: auth.publicKey, toPubkey: user.publicKey, lamports: Math.round(0.01 * LAMPORTS_PER_SOL) })
    );
    await sendAndConfirmTransaction(conn, tx, [auth]);
  }

  if (!contracts.solanaBfuzzyMint) {
    console.log('[Solana] Deploying Fixed-Supply SPL BFUZZY mint (100M once, then revoking mint authority)...');
    const mint = await createMint(conn, auth, auth.publicKey, null, 6);
    const vaultAta = await getOrCreateAssociatedTokenAccount(conn, auth, mint, auth.publicKey);
    const userAta = await getOrCreateAssociatedTokenAccount(conn, auth, mint, user.publicKey);
    await mintTo(conn, auth, mint, vaultAta.address, auth, BigInt(SPOKE_FIXED_SUPPLY) * 1_000_000n);
    // Permanently revoke mint authority — fixed supply forever, zero reminting!
    await setAuthority(conn, auth, mint, auth.publicKey, AuthorityType.MintTokens, null);
    contracts.solanaBfuzzyMint = mint.toBase58();
    contracts.solanaVaultAta = vaultAta.address.toBase58();
    contracts.solanaUserAta = userAta.address.toBase58();
    contracts.solanaFixedSupply = SPOKE_FIXED_SUPPLY;
    contracts.solanaMintRevoked = true;
    saveContracts(contracts);
  }

  const vaultAcc = await getAccount(conn, new PublicKey(contracts.solanaVaultAta));
  const userAcc = await getAccount(conn, new PublicKey(contracts.solanaUserAta));
  return {
    status: 'READY',
    mint: contracts.solanaBfuzzyMint,
    vaultBfuzzy: Number(vaultAcc.amount) / 1e6,
    userBfuzzy: Number(userAcc.amount) / 1e6,
  };
}

// ============================================================================
// 5. STELLAR TESTNET HELPERS (FIXED-SUPPLY LOCK-AND-RELEASE VAULT)
// ============================================================================
export async function setupStellarTestnet() {
  const { secret } = initAllWallets();
  const contracts = getContracts();
  const server = new StellarSdk.Horizon.Server(CHAIN_META.stellar.rpc);
  const issuerKp = StellarSdk.Keypair.fromSecret(secret.stellar.issuer.secret);
  const vaultKp = StellarSdk.Keypair.fromSecret(secret.stellar.vault.secret);
  const userKp = StellarSdk.Keypair.fromSecret(secret.stellar.user.secret);

  for (const [label, kp] of [['XLM_BRIDGE_ISSUER', issuerKp], ['XLM_BRIDGE_VAULT', vaultKp], ['XLM_TEST_USER', userKp]]) {
    try {
      await server.loadAccount(kp.publicKey());
    } catch {
      console.log(`[Stellar] Funding ${label} (${kp.publicKey()}) via Friendbot...`);
      const r = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
      if (!r.ok) throw new Error(`Stellar Friendbot failed: ${r.status}`);
      await sleep(1500);
    }
  }

  const asset = new StellarSdk.Asset('BFUZZY', issuerKp.publicKey());

  if (!contracts.stellarSetupDone) {
    const userAcc = await server.loadAccount(userKp.publicKey());
    const tx = new StellarSdk.TransactionBuilder(userAcc, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: StellarSdk.Networks.TESTNET,
    })
      .addOperation(StellarSdk.Operation.changeTrust({ asset, limit: '1000000000' }))
      .setTimeout(60)
      .build();
    tx.sign(userKp);
    await server.submitTransaction(tx);
    contracts.stellarSetupDone = true;
    contracts.stellarBfuzzyIssuer = issuerKp.publicKey();
    saveContracts(contracts);
  }

  if (!contracts.stellarVaultFunded) {
    console.log('[Stellar] Setting BFUZZY trustline on XLM_BRIDGE_VAULT...');
    const vaultAcc = await server.loadAccount(vaultKp.publicKey());
    const trustTx = new StellarSdk.TransactionBuilder(vaultAcc, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: StellarSdk.Networks.TESTNET,
    })
      .addOperation(StellarSdk.Operation.changeTrust({ asset, limit: '1000000000' }))
      .setTimeout(60)
      .build();
    trustTx.sign(vaultKp);
    await server.submitTransaction(trustTx);

    // Check current circulating user balance so vault + user == 100,000,000 exact!
    const userAcc = await server.loadAccount(userKp.publicKey());
    const userLine = userAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === issuerKp.publicKey());
    const existingUserBal = userLine ? Number(userLine.balance) : 0;
    const toVault = SPOKE_FIXED_SUPPLY - existingUserBal;

    console.log(`[Stellar] Funding XLM_BRIDGE_VAULT ONCE with fixed supply ${toVault} BFUZZY (zero-burn vault)...`);
    const issuerAcc = await server.loadAccount(issuerKp.publicKey());
    const fundTx = new StellarSdk.TransactionBuilder(issuerAcc, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: StellarSdk.Networks.TESTNET,
    })
      .addOperation(StellarSdk.Operation.payment({ destination: vaultKp.publicKey(), asset, amount: String(toVault) }))
      .addMemo(StellarSdk.Memo.text('FIXED-VAULT-INIT'))
      .setTimeout(60)
      .build();
    fundTx.sign(issuerKp);
    const resp = await server.submitTransaction(fundTx);

    contracts.stellarVaultFunded = true;
    contracts.stellarFixedSupply = SPOKE_FIXED_SUPPLY;
    contracts.stellarVaultFundTx = resp.hash;
    saveContracts(contracts);
  }

  const vaultAcc = await server.loadAccount(vaultKp.publicKey());
  const userAcc = await server.loadAccount(userKp.publicKey());
  const vLine = vaultAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === issuerKp.publicKey());
  const uLine = userAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === issuerKp.publicKey());
  return {
    status: 'READY',
    issuer: issuerKp.publicKey(),
    vault: vaultKp.publicKey(),
    vaultBfuzzy: vLine ? Number(vLine.balance) : 0,
    userBfuzzy: uLine ? Number(uLine.balance) : 0,
  };
}

// ============================================================================
// 6. EVM TESTNET HELPERS (FIXED-SUPPLY VAULT CONTRACT)
// ============================================================================
function getEvmWalletPair(chainIdKey, secret) {
  if (chainIdKey === 'hedera_testnet') {
    return { auth: secret.hedera.authority, user: secret.hedera.user };
  }
  return { auth: secret.evm.authority, user: secret.evm.user };
}

export async function checkAndSetupEvmChain(chainKey) {
  const { secret } = initAllWallets();
  const contracts = getContracts();
  const meta = CHAIN_META[chainKey];
  const pair = getEvmWalletPair(chainKey, secret);
  const provider = new ethers.JsonRpcProvider(meta.rpc);
  let balWei = 0n;
  try {
    balWei = await provider.getBalance(pair.auth.address);
  } catch (e) {
    return { status: 'NEEDS_TESTNET_GAS', nativeBalance: 0, error: e.message?.slice(0, 120) };
  }
  const nativeBalance = Number(ethers.formatEther(balWei));
  const minAuthBal = chainKey === 'bnb_testnet' ? 0.0004 : 0.002;
  if (nativeBalance < minAuthBal) {
    return { status: 'NEEDS_TESTNET_GAS', nativeBalance, address: pair.auth.address };
  }

  const authWallet = new ethers.Wallet(pair.auth.privateKey, provider);
  const userWallet = new ethers.Wallet(pair.user.privateKey, provider);

  const userBal = Number(ethers.formatEther(await provider.getBalance(userWallet.address)));
  const minUserGas = chainKey === 'hedera_testnet' ? 0.5 : 0.0005;
  const topUpGas = chainKey === 'hedera_testnet' ? '1.5' : '0.001';
  if (userBal < minUserGas && nativeBalance >= Number(topUpGas) + 0.5) {
    console.log(`[${meta.name}] Funding user wallet ${userWallet.address} with ${topUpGas} ${meta.nativeSymbol} for returnToVault gas...`);
    const sendTx = await authWallet.sendTransaction({ to: userWallet.address, value: ethers.parseEther(topUpGas) });
    await sendTx.wait();
  }

  const contractKey = `${chainKey}_bfuzzy_v2`;
  if (!contracts[contractKey]) {
    console.log(`[${meta.name}] Deploying Fixed-Supply Lock-and-Release BFuzzyTestnet ERC-20...`);
    const artifact = readJson(EVM_ARTIFACT_PATH, null);
    if (!artifact) throw new Error('Missing compiled BFuzzyTestnet.artifact.json');
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, authWallet);
    const bnbOpts = chainKey === 'bnb_testnet' ? { gasPrice: ethers.parseUnits('0.1', 'gwei') } : {};
    const deployed = await factory.deploy(bnbOpts);
    await deployed.waitForDeployment();
    contracts[contractKey] = await deployed.getAddress();
    contracts[`${contractKey}_deployTx`] = deployed.deploymentTransaction()?.hash || '';
    saveContracts(contracts);
  }

  const artifact = readJson(EVM_ARTIFACT_PATH, null);
  const token = new ethers.Contract(contracts[contractKey], artifact.abi, provider);
  const vaultBal = Number(await token.vaultBalance()) / 1e6;
  const circ = Number(await token.circulatingSupply()) / 1e6;
  return {
    status: 'READY',
    nativeBalance,
    contractAddress: contracts[contractKey],
    vaultBalance: vaultBal,
    circulatingSupply: circ,
  };
}

// ============================================================================
// 7. CORE BRIDGE EXECUTION — FIXED-SUPPLY LOCK-AND-RELEASE VAULTS (ZERO BURN)
// ============================================================================
let bridgeQueue = Promise.resolve();
export function exclusiveBridge(fn) {
  const run = bridgeQueue.then(fn, fn);
  bridgeQueue = run.catch(() => {});
  return run;
}

const operationQueues = new Map();
function enqueue(map, key, fn) {
  const previous = map.get(key) || Promise.resolve();
  const run = previous.then(fn, fn);
  const tail = run.catch(() => {});
  map.set(key, tail);
  tail.then(() => { if (map.get(key) === tail) map.delete(key); });
  return run;
}
export function exclusiveOperation(key, fn) {
  return enqueue(operationQueues, key, fn);
}

// Different operations may run concurrently, but one signing account must not
// reuse a sequence number or nonce. These locks cover only the shared signer.
const signerQueues = new Map();
const signerContext = new AsyncLocalStorage();
export function withSigner(key, fn) {
  const held = signerContext.getStore();
  if (held && held.has(key)) return Promise.resolve().then(fn);
  return enqueue(signerQueues, key, async () => {
    const next = new Set(held || []);
    next.add(key);
    return signerContext.run(next, fn);
  });
}

export function executeBridgeLeg(fromChain, toChain, rawAmount) {
  const spoke = fromChain === 'xrpl' ? toChain : fromChain;
  if (!Object.hasOwn(CHAIN_META, spoke)) return Promise.reject(new Error('Unknown chain'));
  return exclusiveOperation('demo:' + spoke, () => executeDemoBridgeLeg(fromChain, toChain, rawAmount));
}
async function executeDemoBridgeLeg(fromChain, toChain, rawAmount) {
  const amount = Math.round(Number(rawAmount));
  if (!Number.isFinite(amount) || amount < 100 || amount > 25_000_000) {
    throw new Error('Amount must be between 100 and 25,000,000 FUZZY');
  }
  if (fromChain === toChain) throw new Error('Origin and destination chains must differ');
  if (fromChain !== 'xrpl' && toChain !== 'xrpl') {
    throw new Error('Testnet bridge routes strictly through XRPL Hub (XRPL <-> Spoke)');
  }

  const { secret } = initAllWallets();
  const contracts = getContracts();

  // ---- LEG A: XRPL CUSTODY LOCK -> SPOKE VAULT RELEASE (ZERO MINT) ----
  if (fromChain === 'xrpl') {
    const destMeta = CHAIN_META[toChain];
    if (!destMeta) throw new Error(`Unknown destination chain: ${toChain}`);

    let destAddr = '';
    if (toChain === 'solana') destAddr = secret.solana.user.address;
    else if (toChain === 'xahau') destAddr = secret.xahau.user.address;
    else if (toChain === 'stellar') destAddr = secret.stellar.user.address;
    else if (['base_sepolia', 'bnb_testnet', 'hedera_testnet'].includes(toChain)) {
      destAddr = getEvmWalletPair(toChain, secret).user.address;
    } else {
      throw new Error(`Chain ${toChain} is not yet live for on-chain vault release`);
    }

    // Step 1: User locks FUZZY into XRPL_CUSTODY_VAULT with DestinationTag + Memo
    const lockTxHash = await withXrplClient(CHAIN_META.xrpl.rpc, async (client) => {
      const userW = xrpl.Wallet.fromSeed(secret.xrpl.user.seed);
      const vaultAddr = secret.xrpl.vault.address;
      const issuerAddr = secret.xrpl.issuer.address;
      const userBal = await getXrplTokenBalance(client, userW.address, FUZZY_HEX, issuerAddr);
      if (userBal < amount) {
        throw new Error(`Insufficient TEST_USER FUZZY balance (${userBal} < ${amount})`);
      }

      const tag = Math.floor(100000 + Math.random() * 899999);
      const hash = await submitXrplTx(client, userW, {
        TransactionType: 'Payment',
        Account: userW.address,
        Destination: vaultAddr,
        DestinationTag: tag,
        Amount: { currency: FUZZY_HEX, issuer: issuerAddr, value: String(amount) },
        Memos: [
          {
            Memo: {
              MemoType: toHex('bcdex-bridge-dest'),
              MemoData: toHex(`${toChain}:${destAddr}`),
            },
          },
        ],
      });

      const verified = await client.request({ command: 'tx', transaction: hash });
      const txJson = verified.result.tx_json || verified.result;
      const txMeta = verified.result.meta;
      if (!verified.result.validated || txMeta?.TransactionResult !== 'tesSUCCESS') {
        throw new Error('XRPL deposit not validated');
      }
      if (txJson.Destination !== vaultAddr) throw new Error('Vault destination mismatch');
      const amtObj = txJson.Amount || txJson.DeliverMax;
      if (!amtObj || amtObj.currency !== FUZZY_HEX || amtObj.issuer !== issuerAddr || Number(amtObj.value) !== amount) {
        throw new Error('Issuer/currency/amount verification failed');
      }
      return hash;
    });

    checkAndRecordReplay('xrpl', lockTxHash, { direction: `xrpl->${toChain}`, mode: 'lock_and_release', amount });

    // Step 2: Spoke Bridge Vault RELEASES (transfers, NOT mints) 1:1 BFUZZY to User
    let releaseTxHash = '';
    if (toChain === 'solana') {
      await withSigner('solana:authority', async () => {
      const conn = await getSolanaConnection();
      const auth = getSolanaKeypair(secret.solana.authority);
      const vaultAta = new PublicKey(contracts.solanaVaultAta);
      const userAta = new PublicKey(contracts.solanaUserAta);
      const tx = new Transaction().add(
        createTransferInstruction(vaultAta, userAta, auth.publicKey, BigInt(amount) * 1_000_000n),
        new TransactionInstruction({ keys: [], programId: MEMO_PROGRAM_ID, data: Buffer.from(`VAULT-RELEASE:${lockTxHash.slice(0, 32)}`, 'utf8') })
      );
      releaseTxHash = await sendAndConfirmTransaction(conn, tx, [auth]);
      });
    } else if (toChain === 'xahau') {
      releaseTxHash = await withXrplClient(CHAIN_META.xahau.rpc, async (client) => {
        const vaultW = xrpl.Wallet.fromSeed(secret.xahau.vault.seed);
        const issuerAddr = secret.xahau.issuer.address;
        const vBal = await getXrplTokenBalance(client, vaultW.address, BFUZZY_HEX, issuerAddr);
        if (vBal < amount) throw new Error(`Insufficient Xahau Bridge Vault balance (${vBal} < ${amount})`);
        return await submitXrplTx(client, vaultW, {
          TransactionType: 'Payment',
          Account: vaultW.address,
          Destination: secret.xahau.user.address,
          Amount: { currency: BFUZZY_HEX, issuer: issuerAddr, value: String(amount) },
          Memos: [{ Memo: { MemoType: toHex('bcdex-vault-release'), MemoData: toHex(lockTxHash) } }],
        });
      });
    } else if (toChain === 'stellar') {
      await withSigner('stellar:vault', async () => {
      const server = new StellarSdk.Horizon.Server(CHAIN_META.stellar.rpc);
      const vaultKp = StellarSdk.Keypair.fromSecret(secret.stellar.vault.secret);
      const issuerAddr = secret.stellar.issuer.address;
      const asset = new StellarSdk.Asset('BFUZZY', issuerAddr);
      const vaultAcc = await server.loadAccount(vaultKp.publicKey());
      const vLine = vaultAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === issuerAddr);
      if (!vLine || Number(vLine.balance) < amount) {
        throw new Error(`Insufficient Stellar Bridge Vault balance`);
      }
      const tx = new StellarSdk.TransactionBuilder(vaultAcc, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: StellarSdk.Networks.TESTNET,
      })
        .addOperation(
          StellarSdk.Operation.payment({
            destination: secret.stellar.user.address,
            asset,
            amount: String(amount),
          })
        )
        .addMemo(StellarSdk.Memo.text(`VR:${lockTxHash.slice(0, 24)}`))
        .setTimeout(60)
        .build();
      tx.sign(vaultKp);
      const resp = await server.submitTransaction(tx);
      releaseTxHash = resp.hash;
      });
    } else if (['base_sepolia', 'bnb_testnet', 'hedera_testnet'].includes(toChain)) {
      await withSigner('evm:' + toChain + ':authority', async () => {
      const contractAddr = contracts[`${toChain}_bfuzzy_v2`];
      if (!contractAddr) throw new Error(`${toChain} Fixed-Supply Vault ERC-20 not deployed yet (needs testnet gas)`);
      const pair = getEvmWalletPair(toChain, secret);
      const provider = new ethers.JsonRpcProvider(CHAIN_META[toChain].rpc);
      const authW = new ethers.Wallet(pair.auth.privateKey, provider);
      const artifact = readJson(EVM_ARTIFACT_PATH, null);
      const token = new ethers.Contract(contractAddr, artifact.abi, authW);
      const txOpts = toChain === 'bnb_testnet' ? { gasPrice: ethers.parseUnits('0.1', 'gwei') } : {};
      const tx = await token.releaseFromVault(pair.user.address, BigInt(amount) * 1_000_000n, lockTxHash, txOpts);
      const rcpt = await tx.wait();
      releaseTxHash = rcpt.hash;
      });
    }

    const invariant = await getReserveInvariant();
    const record = {
      mode: 'LOCK_AND_RELEASE_ZERO_BURN',
      direction: `xrpl->${toChain}`,
      fromChain: 'xrpl',
      toChain,
      amount,
      bridgeFee: 0,
      netDelivered: amount,
      ...feeRecord('xrpl', calculateBridgeFee('xrpl', amount)),
      lockTxHash,
      lockExplorerUrl: CHAIN_META.xrpl.explorerTx(lockTxHash),
      releaseTxHash,
      releaseExplorerUrl: destMeta.explorerTx(releaseTxHash),
      reserveBacked1to1: invariant.backed1to1,
      zeroBurnVerified: invariant.zeroBurnVerified,
      vaultFuzzyAfter: invariant.xrplVaultFuzzy,
      totalBridgedAfter: invariant.totalBridgedSupply,
      spokeVaultAfter: invariant.vaultBalances[toChain] ?? null,
    };
    appendHistory(record);
    return record;
  }

  // ---- LEG B: SPOKE RETURN-TO-VAULT (ZERO BURN) -> XRPL UNLOCK + 0.50% FEE ----
  const srcMeta = CHAIN_META[fromChain];
  if (!srcMeta) throw new Error(`Unknown origin chain: ${fromChain}`);

  const xrplUserAddr = secret.xrpl.user.address;
  let returnTxHash = '';

  if (fromChain === 'solana') {
      await withSigner('solana:demo-user', async () => {
    const conn = await getSolanaConnection();
    const user = getSolanaKeypair(secret.solana.user);
    const vaultAta = new PublicKey(contracts.solanaVaultAta);
    const userAta = new PublicKey(contracts.solanaUserAta);
    const ataInfo = await getAccount(conn, userAta);
    const bal = Number(ataInfo.amount) / 1e6;
    if (bal < amount) throw new Error(`Insufficient Solana BFUZZY balance (${bal} < ${amount})`);

    // Transfer BACK to Spoke Bridge Vault ATA — ZERO BURNING!
    const tx = new Transaction().add(
      createTransferInstruction(userAta, vaultAta, user.publicKey, BigInt(amount) * 1_000_000n),
      new TransactionInstruction({ keys: [], programId: MEMO_PROGRAM_ID, data: Buffer.from(`RETURN-VAULT:${xrplUserAddr}`, 'utf8') })
    );
    returnTxHash = await sendAndConfirmTransaction(conn, tx, [user]);
      });
  } else if (fromChain === 'xahau') {
    returnTxHash = await withXrplClient(CHAIN_META.xahau.rpc, async (client) => {
      const userW = xrpl.Wallet.fromSeed(secret.xahau.user.seed);
      const vaultAddr = secret.xahau.vault.address;
      const issuerAddr = secret.xahau.issuer.address;
      const bal = await getXrplTokenBalance(client, userW.address, BFUZZY_HEX, issuerAddr);
      if (bal < amount) throw new Error(`Insufficient Xahau BFUZZY balance (${bal} < ${amount})`);
      // Send BACK to Xahau Spoke Bridge Vault (NOT issuer!) — ZERO BURNING!
      return await submitXrplTx(client, userW, {
        TransactionType: 'Payment',
        Account: userW.address,
        Destination: vaultAddr,
        Amount: { currency: BFUZZY_HEX, issuer: issuerAddr, value: String(amount) },
        Memos: [{ Memo: { MemoType: toHex('bcdex-return-vault'), MemoData: toHex(xrplUserAddr) } }],
      });
    });
  } else if (fromChain === 'stellar') {
      await withSigner('stellar:demo-user', async () => {
    const server = new StellarSdk.Horizon.Server(CHAIN_META.stellar.rpc);
    const userKp = StellarSdk.Keypair.fromSecret(secret.stellar.user.secret);
    const vaultAddr = secret.stellar.vault.address;
    const issuerAddr = secret.stellar.issuer.address;
    const asset = new StellarSdk.Asset('BFUZZY', issuerAddr);
    const userAcc = await server.loadAccount(userKp.publicKey());
    const balLine = userAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === issuerAddr);
    const bal = balLine ? Number(balLine.balance) : 0;
    if (bal < amount) throw new Error(`Insufficient Stellar BFUZZY balance (${bal} < ${amount})`);

    // Send BACK to Stellar Spoke Bridge Vault (NOT issuer!) — ZERO BURNING!
    const tx = new StellarSdk.TransactionBuilder(userAcc, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: StellarSdk.Networks.TESTNET,
    })
      .addOperation(
        StellarSdk.Operation.payment({
          destination: vaultAddr,
          asset,
          amount: String(amount),
        })
      )
      .addMemo(StellarSdk.Memo.text(`RV:${xrplUserAddr.slice(0, 24)}`))
      .setTimeout(60)
      .build();
    tx.sign(userKp);
    const resp = await server.submitTransaction(tx);
    returnTxHash = resp.hash;
      });
  } else if (['base_sepolia', 'bnb_testnet', 'hedera_testnet'].includes(fromChain)) {
      await withSigner('evm:' + fromChain + ':demo-user', async () => {
    const contractAddr = contracts[`${fromChain}_bfuzzy_v2`];
    if (!contractAddr) throw new Error(`${fromChain} Fixed-Supply Vault ERC-20 not deployed yet`);
    const pair = getEvmWalletPair(fromChain, secret);
    const provider = new ethers.JsonRpcProvider(CHAIN_META[fromChain].rpc);
    const userW = new ethers.Wallet(pair.user.privateKey, provider);
    const artifact = readJson(EVM_ARTIFACT_PATH, null);
    const token = new ethers.Contract(contractAddr, artifact.abi, userW);
    const bal = Number(await token.balanceOf(pair.user.address)) / 1e6;
    if (bal < amount) throw new Error(`Insufficient ${fromChain} BFUZZY balance (${bal} < ${amount})`);
    const txOpts = fromChain === 'bnb_testnet' ? { gasPrice: ethers.parseUnits('0.1', 'gwei') } : {};
    const tx = await token.returnToVault(BigInt(amount) * 1_000_000n, xrplUserAddr, txOpts);
    const rcpt = await tx.wait();
    returnTxHash = rcpt.hash;
      });
  } else {
    throw new Error(`Chain ${fromChain} is not yet live for on-chain vault return`);
  }

  checkAndRecordReplay(fromChain, returnTxHash, { direction: `${fromChain}->xrpl`, mode: 'return_to_vault', amount });

  // Unlock 99.5% FUZZY from XRPL_CUSTODY_VAULT to User + route 0.50% to XRPL_FEE_VAULT
  const feeCalc = calculateBridgeFee(fromChain, amount);
  const bridgeFee = feeCalc.bridgeFee;
  const netUnlock = feeCalc.net;

  const { unlockTxHash, feeTxHash } = await withSigner('ledger:' + secret.xrpl.vault.address, () => withXrplClient(CHAIN_META.xrpl.rpc, async (client) => {
    const vaultW = xrpl.Wallet.fromSeed(secret.xrpl.vault.seed);
    const issuerAddr = secret.xrpl.issuer.address;
    const feeVaultAddr = secret.xrpl.feeVault.address;

    const uHash = await submitXrplTx(client, vaultW, {
      TransactionType: 'Payment',
      Account: vaultW.address,
      Destination: xrplUserAddr,
      Amount: { currency: FUZZY_HEX, issuer: issuerAddr, value: feeCalc.netString },
      Memos: [{ Memo: { MemoType: toHex('bcdex-vault-unlock'), MemoData: toHex(`${fromChain}:${returnTxHash.slice(0, 48)}`) } }],
    });

    let fHash = '';
    if (bridgeFee > 0) {
      fHash = await submitXrplTx(client, vaultW, {
        TransactionType: 'Payment',
        Account: vaultW.address,
        Destination: feeVaultAddr,
        Amount: { currency: FUZZY_HEX, issuer: issuerAddr, value: feeCalc.feeString },
        Memos: [{ Memo: { MemoType: toHex('bcdex-bridge-fee'), MemoData: toHex(`0.50%:${fromChain}`) } }],
      });
    }
    return { unlockTxHash: uHash, feeTxHash: fHash };
  }));

  const invariant = await getReserveInvariant();
  const record = {
    mode: 'LOCK_AND_RELEASE_ZERO_BURN',
    direction: `${fromChain}->xrpl`,
    fromChain,
    toChain: 'xrpl',
    amount,
    bridgeFee,
    netDelivered: netUnlock,
    ...feeRecord(fromChain, feeCalc),
    lockTxHash: returnTxHash,
    lockExplorerUrl: srcMeta.explorerTx(returnTxHash),
    releaseTxHash: unlockTxHash,
    releaseExplorerUrl: CHAIN_META.xrpl.explorerTx(unlockTxHash),
    feeTxHash,
    feeExplorerUrl: feeTxHash ? CHAIN_META.xrpl.explorerTx(feeTxHash) : null,
    reserveBacked1to1: invariant.backed1to1,
    zeroBurnVerified: invariant.zeroBurnVerified,
    vaultFuzzyAfter: invariant.xrplVaultFuzzy,
    totalBridgedAfter: invariant.totalBridgedSupply,
    spokeVaultAfter: invariant.vaultBalances[fromChain] ?? null,
  };
  try { recordBridgeFee(BASE_DIR, record); }
  catch (e) { console.error('Bridge fee accounting write failed:', String(e?.message || e).slice(0, 200)); }
  appendHistory(record);
  return record;
}

// ============================================================================
// 8. LIVE 1:1 RESERVE & ZERO-BURN FIXED-SUPPLY INVARIANT
// ============================================================================
export async function getReserveInvariant() {
  const { pub } = initAllWallets();
  const contracts = getContracts();

  const supplies = { solana: 0, xahau: 0, stellar: 0, base_sepolia: 0, bnb_testnet: 0, hedera_testnet: 0, midnight_testnet: 0 };
  const vaultBalances = { solana: 0, xahau: 0, stellar: 0, base_sepolia: 0, bnb_testnet: 0, hedera_testnet: 0, midnight_testnet: 0 };
  const totalSpokeSupplies = { solana: 0, xahau: 0, stellar: 0, base_sepolia: 0, bnb_testnet: 0, hedera_testnet: 0, midnight_testnet: 0 };

  let xrplVaultFuzzy = 0;
  let xrplUserFuzzy = 0;
  let xrplFeeVaultFuzzy = 0;

  const rpcErrors = {};
  const rpcByChain = {};
  async function track(chain, promise) {
    try {
      await promise;
      rpcByChain[chain] = 'ok';
    } catch (e) {
      rpcByChain[chain] = 'error';
      rpcErrors[chain] = 'Reserve data unavailable for ' + CHAIN_META[chain].name + '.';
      console.error('Reserve RPC check failed:', chain, String(e?.code || e?.name || 'Error').slice(0, 80));
    }
  }
  await Promise.all([
track('xrpl',     withXrplClient(CHAIN_META.xrpl.rpc, async (client) => {
      xrplVaultFuzzy = await getXrplTokenBalance(client, pub.xrpl.vault, FUZZY_HEX, pub.xrpl.issuer, true);
      xrplUserFuzzy = await getXrplTokenBalance(client, pub.xrpl.user, FUZZY_HEX, pub.xrpl.issuer, true);
      xrplFeeVaultFuzzy = await getXrplTokenBalance(client, pub.xrpl.feeVault, FUZZY_HEX, pub.xrpl.issuer, true);
    })),
track('solana',     (async () => {
      if (!contracts.solanaBfuzzyMint || !contracts.solanaVaultAta) throw new Error('Missing Solana configuration');
      const conn = await getSolanaConnection();
      const vAcc = await getAccount(conn, new PublicKey(contracts.solanaVaultAta));
      const uAcc = await getAccount(conn, new PublicKey(contracts.solanaUserAta));
      const mint = await getMint(conn, new PublicKey(contracts.solanaBfuzzyMint));
      vaultBalances.solana = Number(vAcc.amount) / 1e6;
      totalSpokeSupplies.solana = Number(mint.supply) / 1e6;
      supplies.solana = Number(mint.supply - vAcc.amount) / 1e6;
    })()),
track('xahau',     withXrplClient(CHAIN_META.xahau.rpc, async (client) => {
      if (!contracts.xahauSetupDone || !pub.xahau.vault) throw new Error('Missing Xahau configuration');
      const gateway = await client.request({ command: 'gateway_balances', account: pub.xahau.issuer, strict: true, ledger_index: 'validated' });
      const total = Number(gateway.result.obligations?.[BFUZZY_HEX] || 0);
      if (pub.xahau.vault) {
        vaultBalances.xahau = await getXrplTokenBalance(client, pub.xahau.vault, BFUZZY_HEX, pub.xahau.issuer, true);
      }
      totalSpokeSupplies.xahau = total;
      supplies.xahau = total - vaultBalances.xahau;
    })),
track('stellar',     (async () => {
      if (!contracts.stellarSetupDone || !pub.stellar.vault) throw new Error('Missing Stellar configuration');
      const server = new StellarSdk.Horizon.Server(CHAIN_META.stellar.rpc);
      const userAcc = await server.loadAccount(pub.stellar.user);
      const uLine = userAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === pub.stellar.issuer);
      supplies.stellar = uLine ? Number(uLine.balance) : 0;
      if (pub.stellar.vault) {
        const vaultAcc = await server.loadAccount(pub.stellar.vault);
        const vLine = vaultAcc.balances.find((b) => b.asset_code === 'BFUZZY' && b.asset_issuer === pub.stellar.issuer);
        vaultBalances.stellar = vLine ? Number(vLine.balance) : 0;
      }
      const assetResp = await fetch('https://horizon-testnet.stellar.org/assets?asset_code=BFUZZY&asset_issuer=' + encodeURIComponent(pub.stellar.issuer), { signal: AbortSignal.timeout(20000) });
      if (!assetResp.ok) throw new Error('Stellar asset supply unavailable');
      const assetData = await assetResp.json();
      const asset = assetData._embedded?.records?.[0];
      if (!asset) throw new Error('Stellar asset supply unavailable');
      const total = Number(asset.balances.authorized || 0) + Number(asset.balances.authorized_to_maintain_liabilities || 0) +
        Number(asset.balances.unauthorized || 0) + Number(asset.claimable_balances_amount || 0) +
        Number(asset.liquidity_pools_amount || 0) + Number(asset.contracts_amount || 0);
      totalSpokeSupplies.stellar = total;
      supplies.stellar = total - vaultBalances.stellar;
    })()),
    ...['base_sepolia', 'bnb_testnet', 'hedera_testnet'].map((k) => track(k, (async () => {
      const addr = contracts[k + '_bfuzzy_v2'];
      if (!addr) throw new Error('Missing active chain configuration');
      const artifact = readJson(EVM_ARTIFACT_PATH, null);
      if (!artifact) throw new Error('Missing contract artifact');
      const provider = new ethers.JsonRpcProvider(CHAIN_META[k].rpc);
      try {
        const token = new ethers.Contract(addr, artifact.abi, provider);
        vaultBalances[k] = Number(await token.vaultBalance()) / 1e6;
        supplies[k] = Number(await token.circulatingSupply()) / 1e6;
        totalSpokeSupplies[k] = vaultBalances[k] + supplies[k];
      } finally { provider.destroy(); }
    })())),
  ]);

  const totalBridgedSupply = Object.values(supplies).reduce((a, b) => a + b, 0);
  for (const [chain, value] of Object.entries(supplies)) {
    if (!Number.isFinite(value) || !Number.isFinite(vaultBalances[chain]) || !Number.isFinite(totalSpokeSupplies[chain])) {
      rpcByChain[chain] = 'error';
      rpcErrors[chain] = 'Invalid reserve data for ' + CHAIN_META[chain].name + '.';
    }
  }
  if (contracts.midnightPreviewContract) {
    await track('midnight_testnet', (async () => {
      const mod = await import('file:///C:/bcdex-midnight-rail-20261226/query-live-state.mjs');
      const st = await mod.queryMidnightVaultState(contracts.midnightPreviewContract);
      vaultBalances.midnight_testnet = st.spokeVaultBalance;
      supplies.midnight_testnet = st.bridgedSupply;
      totalSpokeSupplies.midnight_testnet = st.fixedSupply;
    })());
  }

  const degraded = Object.keys(rpcErrors).length > 0;
  const rpcStatus = degraded ? 'degraded' : 'ok';
  const backed1to1 = !degraded && Number.isFinite(xrplVaultFuzzy) && Number.isFinite(totalBridgedSupply) &&
    xrplVaultFuzzy + 1e-6 >= totalBridgedSupply;

  // Verify ZERO tokens burned on every active spoke vault
  const activeVaultChecks = [];
  if (contracts.xahauVaultFunded) activeVaultChecks.push(Math.abs(totalSpokeSupplies.xahau - SPOKE_FIXED_SUPPLY) < 1);
  if (contracts.stellarVaultFunded) activeVaultChecks.push(Math.abs(totalSpokeSupplies.stellar - SPOKE_FIXED_SUPPLY) < 1);
  if (contracts.solanaBfuzzyMint) activeVaultChecks.push(Math.abs(totalSpokeSupplies.solana - SPOKE_FIXED_SUPPLY) < 1);
  for (const ek of ['base_sepolia', 'bnb_testnet', 'hedera_testnet']) {
    if (contracts[`${ek}_bfuzzy_v2`]) activeVaultChecks.push(Math.abs(totalSpokeSupplies[ek] - SPOKE_FIXED_SUPPLY) < 1);
  }
  if (contracts.midnightPreviewContract) activeVaultChecks.push(Math.abs(totalSpokeSupplies.midnight_testnet - SPOKE_FIXED_SUPPLY) < 1);
  const zeroBurnVerified = !degraded && activeVaultChecks.length > 0 && activeVaultChecks.every(Boolean);

  return {
    checkedAt: new Date().toISOString(),
    model: 'FIXED_SUPPLY_LOCK_AND_RELEASE_ZERO_BURN',
    fixedSpokeSupply: SPOKE_FIXED_SUPPLY,
    xrplVaultFuzzy,
    xrplUserFuzzy,
    xrplFeeVaultFuzzy,
    supplies,
    vaultBalances,
    totalSpokeSupplies,
    totalBridgedSupply,
    backed1to1,
    zeroBurnVerified,
    rpcStatus,
    degraded,
    rpcByChain,
    rpcErrors,
    surplus: degraded ? null : xrplVaultFuzzy - totalBridgedSupply,
  };
}

export async function getPublicStatus() {
  const { pub } = initAllWallets();
  const contracts = getContracts();
  const invariant = await getReserveInvariant();
  const history = getHistory();
  const processedCount = Object.keys(readJson(PROCESSED_TXS_PATH, {})).length;

  const nativeBalances = {};
  await Promise.all([
    withXrplClient(CHAIN_META.xrpl.rpc, async (c) => {
      nativeBalances.xrpl = await getXrplNativeBalance(c, pub.xrpl.vault);
    }).catch(() => { nativeBalances.xrpl = 0; }),
    (async () => {
      const conn = await getSolanaConnection();
      nativeBalances.solana = (await conn.getBalance(new PublicKey(pub.solana.authority))) / LAMPORTS_PER_SOL;
    })().catch(() => { nativeBalances.solana = 0; }),
    withXrplClient(CHAIN_META.xahau.rpc, async (c) => {
      nativeBalances.xahau = await getXrplNativeBalance(c, pub.xahau.vault || pub.xahau.issuer);
    }).catch(() => { nativeBalances.xahau = 0; }),
    (async () => {
      const server = new StellarSdk.Horizon.Server(CHAIN_META.stellar.rpc);
      const acc = await server.loadAccount(pub.stellar.vault || pub.stellar.issuer);
      const xlm = acc.balances.find((b) => b.asset_type === 'native');
      nativeBalances.stellar = xlm ? Number(xlm.balance) : 0;
    })().catch(() => { nativeBalances.stellar = 0; }),
    ...['base_sepolia', 'bnb_testnet', 'hedera_testnet'].map(async (k) => {
      try {
        const provider = new ethers.JsonRpcProvider(CHAIN_META[k].rpc);
        nativeBalances[k] = Number(ethers.formatEther(await provider.getBalance(pub[k].authority)));
      } catch {
        nativeBalances[k] = 0;
      }
    }),
  ]);
  nativeBalances.midnight_testnet = contracts.midnightPreviewFunded ? (contracts.midnightPreviewBalance || 5000) : (contracts.midnightPreprodFunded ? (contracts.midnightPreprodBalance || 5000) : 0);

  const chains = [
    {
      id: 'xrpl',
      name: CHAIN_META.xrpl.name,
      role: CHAIN_META.xrpl.role,
      status: contracts.xrplSetupDone ? 'PASSED_LIVE_ONCHAIN' : 'READY_NEEDS_SETUP',
      liveExecutable: !!contracts.xrplSetupDone,
      nativeSymbol: 'XRP',
      nativeBalance: Number((nativeBalances.xrpl || 0).toFixed(4)),
      tokenBalance: invariant.xrplVaultFuzzy,
      userTokenBalance: invariant.xrplUserFuzzy,
      feeVaultBalance: invariant.xrplFeeVaultFuzzy,
      addresses: pub.xrpl,
      tokenRef: `FUZZY (${pub.xrpl.issuer})`,
      faucetUrl: CHAIN_META.xrpl.faucet,
      explorerAddrUrl: CHAIN_META.xrpl.explorerAddr(pub.xrpl.vault),
      actionNeeded: null,
    },
    {
      id: 'solana',
      name: CHAIN_META.solana.name,
      role: CHAIN_META.solana.role,
      status: contracts.solanaBfuzzyMint ? 'PASSED_LIVE_ONCHAIN' : 'READY_NEEDS_TESTNET_GAS',
      liveExecutable: !!contracts.solanaBfuzzyMint,
      nativeSymbol: 'SOL',
      nativeBalance: Number((nativeBalances.solana || 0).toFixed(4)),
      bridgedSupply: invariant.supplies.solana,
      spokeVaultBalance: invariant.vaultBalances.solana,
      fixedSupply: SPOKE_FIXED_SUPPLY,
      addresses: { ...pub.solana, mint: contracts.solanaBfuzzyMint || null },
      tokenRef: contracts.solanaBfuzzyMint || 'Fixed-supply SPL vault ready once funded',
      faucetUrl: CHAIN_META.solana.faucet,
      explorerAddrUrl: CHAIN_META.solana.explorerAddr(contracts.solanaBfuzzyMint || pub.solana.authority),
      actionNeeded: contracts.solanaBfuzzyMint ? null : `Airdrop Devnet SOL to ${pub.solana.authority}`,
    },
    {
      id: 'xahau',
      name: CHAIN_META.xahau.name,
      role: CHAIN_META.xahau.role,
      status: contracts.xahauVaultFunded ? 'PASSED_LIVE_ONCHAIN' : 'READY_NEEDS_TESTNET_GAS',
      liveExecutable: !!contracts.xahauVaultFunded,
      nativeSymbol: 'XAH',
      nativeBalance: Number((nativeBalances.xahau || 0).toFixed(4)),
      bridgedSupply: invariant.supplies.xahau,
      spokeVaultBalance: invariant.vaultBalances.xahau,
      fixedSupply: SPOKE_FIXED_SUPPLY,
      addresses: pub.xahau,
      tokenRef: `BFUZZY Vault (${pub.xahau.vault})`,
      faucetUrl: CHAIN_META.xahau.faucet,
      explorerAddrUrl: CHAIN_META.xahau.explorerAddr(pub.xahau.vault || pub.xahau.issuer),
      actionNeeded: contracts.xahauVaultFunded ? null : `Fund Xahau Spoke Bridge Vault`,
    },
    {
      id: 'stellar',
      name: CHAIN_META.stellar.name,
      role: CHAIN_META.stellar.role,
      status: contracts.stellarVaultFunded ? 'PASSED_LIVE_ONCHAIN' : 'READY_NEEDS_TESTNET_GAS',
      liveExecutable: !!contracts.stellarVaultFunded,
      nativeSymbol: 'XLM',
      nativeBalance: Number((nativeBalances.stellar || 0).toFixed(4)),
      bridgedSupply: invariant.supplies.stellar,
      spokeVaultBalance: invariant.vaultBalances.stellar,
      fixedSupply: SPOKE_FIXED_SUPPLY,
      addresses: pub.stellar,
      tokenRef: `BFUZZY Vault (${pub.stellar.vault})`,
      faucetUrl: CHAIN_META.stellar.faucet,
      explorerAddrUrl: CHAIN_META.stellar.explorerAddr(pub.stellar.vault || pub.stellar.issuer),
      actionNeeded: contracts.stellarVaultFunded ? null : `Fund Stellar Spoke Bridge Vault`,
    },
    ...['base_sepolia', 'bnb_testnet', 'hedera_testnet'].map((k) => {
      const deployed = contracts[`${k}_bfuzzy_v2`] || null;
      return {
        id: k,
        name: CHAIN_META[k].name,
        role: CHAIN_META[k].role,
        status: deployed ? 'PASSED_LIVE_ONCHAIN' : 'READY_NEEDS_TESTNET_GAS',
        liveExecutable: !!deployed,
        nativeSymbol: CHAIN_META[k].nativeSymbol,
        nativeBalance: Number((nativeBalances[k] || 0).toFixed(5)),
        bridgedSupply: invariant.supplies[k],
        spokeVaultBalance: invariant.vaultBalances[k],
        fixedSupply: SPOKE_FIXED_SUPPLY,
        addresses: { ...pub[k], contract: deployed },
        tokenRef: deployed || 'Fixed-supply Lock-and-Release ERC-20 ready once funded',
        faucetUrl: CHAIN_META[k].faucet,
        explorerAddrUrl: CHAIN_META[k].explorerAddr(deployed || pub[k].authority),
        actionNeeded: deployed ? null : `Send free testnet ${CHAIN_META[k].nativeSymbol} to ${pub[k].authority} via ${CHAIN_META[k].faucet}`,
      };
    }),
    {
      id: 'midnight_testnet',
      name: CHAIN_META.midnight_testnet.name,
      role: CHAIN_META.midnight_testnet.role,
      status: contracts.midnightPreviewContract ? 'PASSED_LIVE_ONCHAIN' : (contracts.midnightPreprodFunded ? 'FUNDED_AWAITING_COMPACT_CONTRACT' : 'READY_NEEDS_TESTNET_GAS'),
      liveExecutable: !!contracts.midnightPreviewContract,
      funded: !!(contracts.midnightPreviewFunded || contracts.midnightPreprodFunded),
      faucetTxHash: contracts.midnightPreviewFaucetTx || contracts.midnightPreprodFaucetTx || null,
      deployTxHash: contracts.midnightPreviewDeployTxHash || null,
      nativeSymbol: 'tNIGHT',
      nativeBalance: nativeBalances.midnight_testnet,
      bridgedSupply: invariant.supplies.midnight_testnet || 0,
      spokeVaultBalance: invariant.vaultBalances.midnight_testnet || 0,
      fixedSupply: SPOKE_FIXED_SUPPLY,
      addresses: contracts.midnightPreviewContract
        ? { authority: contracts.midnightPreviewWallet, vault: contracts.midnightPreviewContract }
        : pub.midnight_testnet,
      tokenRef: contracts.midnightPreviewContract || 'Preview testnet wallet ready — faucet tap needed',
      faucetUrl: CHAIN_META.midnight_testnet.faucet,
      explorerAddrUrl: CHAIN_META.midnight_testnet.explorerAddr(contracts.midnightPreviewContract || pub.midnight_testnet.authority),
      actionNeeded: contracts.midnightPreviewContract ? null : `Request free tNIGHT for ${pub.midnight_testnet.authority} via ${CHAIN_META.midnight_testnet.faucet}`,
    },
  ];

  return {
    updatedAt: new Date().toISOString(),
    environment: 'LIVE_TESTNET_SANDBOX_ZERO_REAL_FUNDS',
    architecture: 'FIXED_SUPPLY_LOCK_AND_RELEASE_VAULTS_ZERO_BURN',
    bridgeFeePercent: 0.5,
    bridgeFeeAccounting: getBridgeFeeAccounting(BASE_DIR),
    processedTxCount: processedCount,
    invariant,
    chains,
    history: history.slice(0, 30),
  };
}

export async function writePublicReport() {
  const status = await getPublicStatus();
  writeJson(REPORT_PATH, status);
  return status;
}

// External testnet wallets share the same vaults and replay ledger as demo mode.
let userBridgeInstance = null;
function userBridge() {
  if (!userBridgeInstance) {
    userBridgeInstance = createUserBridge({
      CHAIN_META, FUZZY_HEX, BFUZZY_HEX, BASE_DIR, EVM_ARTIFACT_PATH,
      initAllWallets, getContracts, getHistory, appendHistory,
      withXrplClient, getSolanaConnection, getSolanaKeypair, getEvmWalletPair,
      getReserveInvariant, exclusive: exclusiveBridge, exclusiveOperation, withSigner,
    });
  }
  return userBridgeInstance;
}
export const executeUserBridgeLeg = (...args) => userBridge().executeUserBridgeLeg(...args);
export const checkUserReplay = (...args) => userBridge().checkUserReplay(...args);
export const prepareUserBridge = (...args) => userBridge().prepareUserBridge(...args);
export const prepareTrustline = (...args) => userBridge().prepareTrustline(...args);
export const submitStellar = (...args) => userBridge().submitStellar(...args);
export const findManual = (...args) => userBridge().findManual(...args);
export const faucetFuzzy = (...args) => userBridge().faucetFuzzy(...args);
export const getUserBridgeConfig = (...args) => userBridge().getUserBridgeConfig(...args);

// Same-chain testnet swaps and transfers.
let tradeInstance = null;
function trade() {
  if (!tradeInstance) {
    tradeInstance = createTrade({
      CHAIN_META, FUZZY_HEX, BFUZZY_HEX, BASE_DIR, EVM_ARTIFACT_PATH,
      initAllWallets, getContracts, getHistory, appendHistory,
      withXrplClient, getSolanaConnection, getSolanaKeypair, getEvmWalletPair,
      getReserveInvariant, exclusiveOperation, withSigner, writeJsonAtomic, checkAndRecordReplay,
    }, userBridge().tradeHelpers);
  }
  return tradeInstance;
}
export const poolQuote = (...args) => trade().poolQuote(...args);
export const prepareSwap = (...args) => trade().prepareSwap(...args);
export const executeUserSwap = (...args) => trade().executeUserSwap(...args);
export const executeDemoSwap = (...args) => trade().executeDemoSwap(...args);
export const prepareTransfer = (...args) => trade().prepareTransfer(...args);
export const submitTradeStellar = (...args) => trade().submitTradeStellar(...args);
export const findTradeManual = (...args) => trade().findTradeManual(...args);
export const executeDemoTransfer = (...args) => trade().executeDemoTransfer(...args);
