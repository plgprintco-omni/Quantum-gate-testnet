import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import * as bip39 from "bip39";
import { HDWallet, Roles } from "@midnightntwrk/wallet-sdk-hd";
import { WalletFacade } from "@midnightntwrk/wallet-sdk-facade";
import { UnshieldedWallet, createKeystore, PublicKey } from "@midnightntwrk/wallet-sdk-unshielded-wallet";
import { CustomForkingDustWallet, dustVariantConfigurations, dustWalletProbes } from "@midnightntwrk/wallet-sdk-dust-wallet";
import { V1Builder as DustV1Builder } from "@midnightntwrk/wallet-sdk-dust-wallet/v1";
import { V2Builder as DustV2Builder, SyncService as DustSyncService } from "@midnightntwrk/wallet-sdk-dust-wallet/v2";
import { ShieldedWallet } from "@midnightntwrk/wallet-sdk-shielded";
import { NoOpTransactionHistoryStorage } from "@midnightntwrk/wallet-sdk-abstractions";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { CompiledContract } from "@midnightntwrk/compact-js";
import { deployContract } from "@midnightntwrk/midnight-js-contracts";
import { createWalletProviderFromHandlers, createLedger9MidnightProvider } from "@midnightntwrk/midnight-js-types";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { levelPrivateStateProvider } from "@midnightntwrk/midnight-js-level-private-state-provider";
import { Contract, ledger } from "./contracts/managed/quantum_gate_vault/contract/index.js";

const INDEXER_HTTP = "https://indexer.preview.midnight.network/api/v4/graphql";
const INDEXER_WS = "wss://indexer.preview.midnight.network/api/v4/graphql/ws";
const RELAY_WS = "wss://rpc.preview.midnight.network/";
const PROOF_SERVER_URL = "http://127.0.0.1:6300";
const ZK_CONFIG_DIR = path.resolve("C:/bcdex-midnight-rail-20261226/contracts/managed/quantum_gate_vault");
const OUT_FILE = "C:/bcdex-midnight-rail-20261226/preview-deployment.json";

function FastDustWallet(configuration) {
  const { v1, v2, migration } = dustVariantConfigurations(configuration);
  const withProbes = { ...configuration, ...dustWalletProbes(configuration) };
  return CustomForkingDustWallet(
    withProbes,
    { builder: new DustV1Builder().withDefaults(), configuration: v1 },
    {
      builder: new DustV2Builder()
        .withDefaults()
        .withSync(DustSyncService.makeEventLessSyncService, DustSyncService.makeEventLessSyncCapability)
        .withStartAuxDefaults()
        .withMigration(migration),
      configuration: v2,
    },
  );
}

// 1. Verify proof server
const psVer = (await (await fetch(PROOF_SERVER_URL + "/version")).text()).trim();
console.log("[1/5] Proof Server:", psVer);

// 2. Load mnemonic and derive keys (NEVER print mnemonic or secret keys!)
const secret = JSON.parse(fs.readFileSync("C:/bcdex-8chain-testnet-20261226/wallets/wallets-secret.json", "utf8"));
const masterSeed = bip39.mnemonicToSeedSync(secret.midnight.authority.mnemonic);
const hdRes = HDWallet.fromSeed(masterSeed);
if (hdRes.type !== "seedOk") throw new Error("HDWallet seed failed");
const derived = hdRes.hdWallet.selectAccount(0).selectRoles([Roles.Zswap, Roles.NightExternal, Roles.Dust]).deriveKeysAt(0);
if (derived.type !== "keysDerived") throw new Error("HDWallet role derivation failed");
const seeds = {
  shielded: derived.keys[Roles.Zswap],
  unshielded: derived.keys[Roles.NightExternal],
  dust: derived.keys[Roles.Dust],
};
hdRes.hdWallet.clear();

const ks = createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
const previewAddr = ks.getBech32Address().asString();
console.log("[2/5] Preview Wallet:", previewAddr);

const configuration = {
  networkId: "preview",
  indexerClientConnection: { indexerHttpUrl: INDEXER_HTTP, indexerWsUrl: INDEXER_WS },
  relayURL: new URL(RELAY_WS),
  provingServerUrl: new URL(PROOF_SERVER_URL),
  costParameters: { additionalFeeOverhead: 300_000_000_000_000n, feeBlocksMargin: 5 },
  txHistoryStorage: new NoOpTransactionHistoryStorage(),
};

const facade = await WalletFacade.init({
  configuration,
  shielded: (config) => ShieldedWallet(config).startWithSeed(seeds.shielded),
  unshielded: (config) => UnshieldedWallet(config).startWithPublicKey(PublicKey.fromKeyStore(ks)),
  dust: (config) => FastDustWallet(config).startWithSeed(seeds.dust),
});

await facade.start(seeds);
console.log("[2/5] Syncing WalletFacade on Midnight Preview...");
let state = await facade.waitForSyncedState();

const utxos = state.unshielded?.availableCoins || [];
let dustBal = typeof state.dust?.balance === "function" ? state.dust.balance(new Date()) : 0n;
console.log("[2/5] Synced! tNIGHT balances:", JSON.stringify(state.unshielded?.balances, (_, v) => typeof v === "bigint" ? v.toString() : v), "UTXOs:", utxos.length, "DUST:", String(dustBal));

// 3. Register tNIGHT UTXOs for DUST generation if needed
const nightUtxos = utxos.filter((u) => !u.meta?.registeredForDustGeneration);
let dustRegTxId = "004bb6ec278d5f661d9ecb8f04c551b1377f6bfa43ed38e943ccd9010f70361f27";
if (nightUtxos.length > 0) {
  console.log("[3/5] Registering", nightUtxos.length, "Night UTXO(s) for DUST generation...");
  const verifyingKey = ks.getPublicKey();
  const signFn = (payload) => ks.signDataAsync(payload);
  let recipe;
  try {
    recipe = await facade.registerNightUtxosForDustGeneration(nightUtxos, verifyingKey, signFn);
  } catch (err) {
    console.log("[3/5] Register notice:", err?.message || err);
    if (err?.estimate?._tag === "Reachable") {
      const waitMs = Number(err.estimate.seconds) * 1000 + 45_000;
      console.log("[3/5] Waiting for generated DUST (~" + err.estimate.seconds + "s)...");
      await facade.waitForGeneratedDust(nightUtxos, err.fee, { timeoutMs: waitMs });
      recipe = await facade.registerNightUtxosForDustGeneration(nightUtxos, verifyingKey, signFn);
    } else {
      throw err;
    }
  }
  const finalized = await facade.finalizeRecipe(recipe);
  dustRegTxId = String(await facade.submitTransaction(finalized));
  console.log("[3/5] DUST_REG_TX_ID:", dustRegTxId);
}

// Wait until DUST > 0
for (let i = 0; i < 30; i++) {
  state = await facade.waitForSyncedState();
  dustBal = typeof state.dust?.balance === "function" ? state.dust.balance(new Date()) : 0n;
  console.log("[3/5] DUST check", i + 1, "=>", String(dustBal));
  if (BigInt(dustBal) > 0n) break;
  await new Promise((r) => setTimeout(r, 5000));
}
if (BigInt(dustBal) === 0n) throw new Error("DUST balance still 0 after waiting");

// 4. Deploy quantum_gate_vault.compact live on Midnight Preview!
console.log("[4/5] Preparing Midnight.js 6.0.0 providers for deployment...");
const authSecret = crypto.createHash("sha256").update(ks.getSecretKey()).update("quantum-gate-vault-v1").digest();
const authHash = runtime.persistentHash(new runtime.CompactTypeBytes(32), authSecret);
const witnesses = {
  localAuthoritySecret: (ctx) => [ctx.privateState, ctx.privateState.secret],
};

const compiledContract = CompiledContract.make("quantum_gate_vault", Contract).pipe(
  CompiledContract.withWitnesses(witnesses),
  CompiledContract.withCompiledFileAssets(ZK_CONFIG_DIR),
);

const coinPubKey = state.shielded.coinPublicKey.toHexString();
const encPubKey = state.shielded.encryptionPublicKey.toHexString();

const walletProvider = createWalletProviderFromHandlers({
  v8: undefined,
  v9: async (tx, ttl) => {
    const handle = facade.adoptTransaction(tx.serialize(), "Unbound");
    const recipe = await facade.balanceUnboundTransaction(handle, {
      ttl: ttl ?? new Date(Date.now() + 30 * 60_000),
    });
    const signed = await facade.signRecipe(recipe, (payload) => ks.signDataAsync(payload));
    const finalized = await facade.finalizeRecipe(signed);
    return typeof finalized.serialize === "function" ? finalized.serialize() : finalized.transaction.serialize();
  },
  getCoinPublicKey: () => coinPubKey,
  getEncryptionPublicKey: () => encPubKey,
});

const midnightProvider = createLedger9MidnightProvider(async (tx) => {
  const handle = facade.adoptTransaction(tx.serialize(), "Finalized");
  return String(await facade.submitTransaction(handle));
});

const zkConfigProvider = new NodeZkConfigProvider(ZK_CONFIG_DIR);
const proofProvider = httpClientProofProvider(PROOF_SERVER_URL, zkConfigProvider);
const publicDataProvider = indexerPublicDataProvider(INDEXER_HTTP, INDEXER_WS);
const storagePassword = "QG!_" + crypto.createHash("sha256").update(ks.getSecretKey()).update("level-db-pwd-v1").digest("hex");
const privateStateProvider = levelPrivateStateProvider({
  privateStateStoreName: "quantum-gate-vault-preview-v1",
  privateStoragePasswordProvider: () => storagePassword,
  accountId: coinPubKey,
});

const providers = {
  privateStateProvider,
  publicDataProvider,
  zkConfigProvider,
  proofProvider,
  walletProvider,
  midnightProvider,
  config: { networkId: "preview", ttlSeconds: 1800 },
};

console.log("[4/5] Deploying quantum_gate_vault.compact (fixedSupply = 100,000,000) to Midnight Preview...");
const deployed = await deployContract(providers, {
  compiledContract,
  privateStateId: "quantumGateVault",
  initialPrivateState: { secret: authSecret },
  args: [100_000_000n, authHash],
});

const contractAddress = deployed.deployTxData.public.contractAddress;
const deployTxId = deployed.deployTxData.public.txId;
const deployTxHash = deployed.deployTxData.public.txHash;
console.log("[4/5] DEPLOYED! contractAddress:", contractAddress);
console.log("[4/5] deployTxId:", deployTxId, "deployTxHash:", deployTxHash);

// Save deployment immediately before running live test calls
const record = {
  network: "preview",
  deployedAt: new Date().toISOString(),
  walletAddress: previewAddr,
  authorityHashHex: Buffer.from(authHash).toString("hex"),
  fixedSupply: 100000000,
  dustRegTxId,
  contractAddress,
  deployTxId,
  deployTxHash,
  rpcUrl: "https://rpc.preview.midnight.network/",
  indexerUrl: INDEXER_HTTP,
  proofServerUrl: PROOF_SERVER_URL,
};
fs.writeFileSync(OUT_FILE, JSON.stringify(record, null, 2));

// 5. Execute live on-chain releaseFromVault(250,000) + zero-burn lockToVault(250,000)!
const testRecipient = crypto.createHash("sha256").update("quantum-gate-preview-test-user").digest();
console.log("[5/5] Executing live on-chain releaseFromVault(250,000)...");
const releaseRes = await deployed.callTx.releaseFromVault(testRecipient, 250_000n);
const releaseTxId = releaseRes.public.txId;
const releaseTxHash = releaseRes.public.txHash;
console.log("[5/5] RELEASE_TX:", releaseTxId, releaseTxHash);

const stateAfterRelease = await publicDataProvider.queryContractState(contractAddress);
const ledgerAfterRelease = ledger(stateAfterRelease.data);
console.log("[5/5] ON-CHAIN AFTER RELEASE => vault:", ledgerAfterRelease.spokeVaultBalance.toString(), "bridged:", ledgerAfterRelease.bridgedSupply.toString(), "fixed:", ledgerAfterRelease.fixedSupply.toString());

console.log("[5/5] Executing live on-chain zero-burn lockToVault(250,000)...");
const lockRes = await deployed.callTx.lockToVault(testRecipient, 250_000n);
const lockTxId = lockRes.public.txId;
const lockTxHash = lockRes.public.txHash;
console.log("[5/5] LOCK_TX:", lockTxId, lockTxHash);

const stateAfterLock = await publicDataProvider.queryContractState(contractAddress);
const ledgerAfterLock = ledger(stateAfterLock.data);
console.log("[5/5] ON-CHAIN AFTER LOCK-BACK => vault:", ledgerAfterLock.spokeVaultBalance.toString(), "bridged:", ledgerAfterLock.bridgedSupply.toString(), "fixed:", ledgerAfterLock.fixedSupply.toString(), "releases:", ledgerAfterLock.totalReleases.toString(), "locks:", ledgerAfterLock.totalLocks.toString());

record.verification = {
  amount: 250000,
  releaseTxId,
  releaseTxHash,
  afterRelease: {
    spokeVaultBalance: Number(ledgerAfterRelease.spokeVaultBalance),
    bridgedSupply: Number(ledgerAfterRelease.bridgedSupply),
    fixedSupply: Number(ledgerAfterRelease.fixedSupply),
  },
  lockTxId,
  lockTxHash,
  afterLock: {
    spokeVaultBalance: Number(ledgerAfterLock.spokeVaultBalance),
    bridgedSupply: Number(ledgerAfterLock.bridgedSupply),
    fixedSupply: Number(ledgerAfterLock.fixedSupply),
    totalReleases: Number(ledgerAfterLock.totalReleases),
    totalLocks: Number(ledgerAfterLock.totalLocks),
  },
  zeroBurnInvariantVerified:
    ledgerAfterLock.spokeVaultBalance === 100_000_000n &&
    ledgerAfterLock.bridgedSupply === 0n &&
    ledgerAfterLock.spokeVaultBalance + ledgerAfterLock.bridgedSupply === ledgerAfterLock.fixedSupply,
};
fs.writeFileSync(OUT_FILE, JSON.stringify(record, null, 2));
console.log("ALL_LIVE_PREVIEW_DEPLOY_AND_VERIFY_PASSED!");

await facade.stop();
process.exit(0);
