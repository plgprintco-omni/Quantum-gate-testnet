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
import { CompiledContract } from "@midnightntwrk/compact-js";
import { findDeployedContract } from "@midnightntwrk/midnight-js-contracts";
import { createWalletProviderFromHandlers, createLedger9MidnightProvider } from "@midnightntwrk/midnight-js-types";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { levelPrivateStateProvider } from "@midnightntwrk/midnight-js-level-private-state-provider";
import { ContractState } from "@midnightntwrk/onchain-runtime-v4";
import { Contract, ledger } from "./contracts/managed/quantum_gate_vault/contract/index.js";

const INDEXER_HTTP = "https://indexer.preview.midnight.network/api/v4/graphql";
const INDEXER_WS = "wss://indexer.preview.midnight.network/api/v4/graphql/ws";
const RELAY_WS = "wss://rpc.preview.midnight.network/";
const PROOF_SERVER_URL = "http://127.0.0.1:6300";
const ZK_CONFIG_DIR = path.resolve("C:/bcdex-midnight-rail-20261226/contracts/managed/quantum_gate_vault");
const OUT_FILE = "C:/bcdex-midnight-rail-20261226/preview-deployment.json";

const record = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
const contractAddress = record.contractAddress;

function decodeLedgerState(rawState) {
  if (!rawState) throw new Error("Empty contract state");
  const cs = rawState.contractState ?? rawState;
  if (cs.data) return ledger(cs.data);
  if (cs.bytes) return ledger(ContractState.deserialize(cs.bytes).data);
  if (cs instanceof Uint8Array) return ledger(ContractState.deserialize(cs).data);
  if (typeof cs.deserialize === "function") return ledger(cs.deserialize({ v9: ContractState }).data);
  if (rawState.bytes) return ledger(ContractState.deserialize(rawState.bytes).data);
  if (rawState instanceof Uint8Array) return ledger(ContractState.deserialize(rawState).data);
  if (typeof rawState.deserialize === "function") return ledger(rawState.deserialize().data);
  console.log("DEBUG rawState keys:", Object.keys(rawState));
  throw new Error("Unknown contract state shape");
}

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

const publicDataProvider = indexerPublicDataProvider(INDEXER_HTTP, INDEXER_WS);
const rawBeforeLock = await publicDataProvider.queryContractState(contractAddress);
const ledgerAfterRelease = decodeLedgerState(rawBeforeLock);
console.log("ON-CHAIN AFTER RELEASE => vault:", ledgerAfterRelease.spokeVaultBalance.toString(), "bridged:", ledgerAfterRelease.bridgedSupply.toString(), "fixed:", ledgerAfterRelease.fixedSupply.toString(), "releases:", ledgerAfterRelease.totalReleases.toString());

const secret = JSON.parse(fs.readFileSync("C:/bcdex-8chain-testnet-20261226/wallets/wallets-secret.json", "utf8"));
const masterSeed = bip39.mnemonicToSeedSync(secret.midnight.authority.mnemonic);
const hdRes = HDWallet.fromSeed(masterSeed);
const derived = hdRes.hdWallet.selectAccount(0).selectRoles([Roles.Zswap, Roles.NightExternal, Roles.Dust]).deriveKeysAt(0);
const seeds = {
  shielded: derived.keys[Roles.Zswap],
  unshielded: derived.keys[Roles.NightExternal],
  dust: derived.keys[Roles.Dust],
};
hdRes.hdWallet.clear();

const ks = createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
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
let state = await facade.waitForSyncedState();
for (let i = 0; i < 18; i++) {
  const coins = state.dust?.availableCoins?.length ?? 0;
  const bal = state.dust?.balance?.(new Date()) ?? 0n;
  console.log("[BEFORE_LOCK] DUST coins:", coins, "bal:", String(bal));
  if (coins > 0 && BigInt(bal) > 0n) break;
  await new Promise((r) => setTimeout(r, 5000));
  state = await facade.waitForSyncedState();
}

const authSecret = crypto.createHash("sha256").update(ks.getSecretKey()).update("quantum-gate-vault-v1").digest();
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

const attached = await findDeployedContract(providers, {
  contractAddress,
  compiledContract,
  privateStateId: "quantumGateVault",
  initialPrivateState: { secret: authSecret },
});

const testRecipient = crypto.createHash("sha256").update("quantum-gate-preview-test-user").digest();
console.log("Executing live on-chain zero-burn lockToVault(250,000)...");
const lockRes = await attached.callTx.lockToVault(testRecipient, 250_000n);
const lockTxId = lockRes.public.txId;
const lockTxHash = lockRes.public.txHash;
console.log("LOCK_TX_ID:", lockTxId, "HASH:", lockTxHash);

const rawAfterLock = await publicDataProvider.queryContractState(contractAddress);
const ledgerAfterLock = decodeLedgerState(rawAfterLock);
console.log("ON-CHAIN AFTER LOCK-BACK => vault:", ledgerAfterLock.spokeVaultBalance.toString(), "bridged:", ledgerAfterLock.bridgedSupply.toString(), "fixed:", ledgerAfterLock.fixedSupply.toString(), "releases:", ledgerAfterLock.totalReleases.toString(), "locks:", ledgerAfterLock.totalLocks.toString());

record.verification = {
  amount: 250000,
  releaseTxId: "00e116f889a887b69e8cf9bfad12ef5f5cdf1cf98f9ee293d5bbaae9ee5d078640",
  releaseTxHash: "46aa19206dc465e7471d95a521eb49511b99e1a72264ce32d9e109b1c4f933e2",
  afterRelease: {
    spokeVaultBalance: Number(ledgerAfterRelease.spokeVaultBalance),
    bridgedSupply: Number(ledgerAfterRelease.bridgedSupply),
    fixedSupply: Number(ledgerAfterRelease.fixedSupply),
    totalReleases: Number(ledgerAfterRelease.totalReleases),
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
console.log("ZERO_BURN_INVARIANT_VERIFIED:", record.verification.zeroBurnInvariantVerified);

await facade.stop();
process.exit(0);
