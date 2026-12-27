
import fs from "node:fs";
import crypto from "node:crypto";
import * as bip39 from "bip39";
import { HDWallet, Roles } from "@midnightntwrk/wallet-sdk-hd";
import { createKeystore } from "@midnightntwrk/wallet-sdk-unshielded-wallet";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { Contract, ledger } from "./contracts/managed/quantum_gate_vault/contract/index.js";

// 1. Check HDWallet derivation against stored Preprod address (NEVER print secret!)
const secret = JSON.parse(fs.readFileSync("/mnt/c/bcdex-8chain-testnet-20261226/wallets/wallets-secret.json", "utf8"));
const storedAddr = secret.midnight.authority.address;
const seed = bip39.mnemonicToSeedSync(secret.midnight.authority.mnemonic);
const hdRes = HDWallet.fromSeed(seed);
if (hdRes.type === "seedOk") {
  const roles = hdRes.hdWallet.selectAccount(0).selectRoles([Roles.NightExternal]).deriveKeysAt(0);
  if (roles.type === "keysDerived") {
    const rawKey = roles.keys[Roles.NightExternal];
    console.log("NightExternal key type:", rawKey?.constructor?.name, "len:", rawKey?.length);
    const ks = createKeystore(rawKey, "preprod");
    const derivedAddr = String(ks.getBech32Address());
    console.log("Stored Preprod addr :", storedAddr);
    console.log("Derived Preprod addr:", derivedAddr);
    console.log("EXACT MATCH (BIP39 64-byte seed):", derivedAddr === storedAddr);
  }
  hdRes.hdWallet.clear();
}
// Also check with 32-byte entropy just in case
const entropy = Buffer.from(bip39.mnemonicToEntropy(secret.midnight.authority.mnemonic), "hex");
const hdRes2 = HDWallet.fromSeed(entropy);
if (hdRes2.type === "seedOk") {
  const roles2 = hdRes2.hdWallet.selectAccount(0).selectRoles([Roles.NightExternal]).deriveKeysAt(0);
  if (roles2.type === "keysDerived") {
    const ks2 = createKeystore(roles2.keys[Roles.NightExternal], "preprod");
    const derivedAddr2 = String(ks2.getBech32Address());
    console.log("Derived (32B entropy):", derivedAddr2);
    console.log("EXACT MATCH (32B entropy):", derivedAddr2 === storedAddr);
  }
  hdRes2.hdWallet.clear();
}

// 2. Run full Compact 0.29 / Runtime 0.22 contract simulation
const authSecret = new Uint8Array(32);
crypto.randomFillSync(authSecret);
const wrongSecret = new Uint8Array(32);
crypto.randomFillSync(wrongSecret);

const bytesType = new runtime.CompactTypeBytes(32);
const authHash = runtime.persistentHash(bytesType, authSecret);

const contract = new Contract({
  localAuthoritySecret: (ctx) => [ctx.privateState, ctx.privateState.secret],
});

const dummyCoinPubKey = "00".repeat(32);
const dummyContractAddr = "00".repeat(32);
const initCtx = runtime.createConstructorContext({ secret: authSecret }, dummyCoinPubKey);
const initRes = await contract.initialState(initCtx, 100_000_000n, authHash);
let state = initRes.currentContractState.data;
let l = ledger(state);
console.log("INIT => fixedSupply:", l.fixedSupply.toString(), "vault:", l.spokeVaultBalance.toString(), "bridged:", l.bridgedSupply.toString());

const recipient = new Uint8Array(32);
recipient[0] = 0x42;

// 2a. Release 250,000 BFUZZY (XRPL -> Midnight)
const ctx1 = runtime.createCircuitContext({
  circuitId: "releaseFromVault",
  contractAddress: dummyContractAddr,
  coinPublicKeyOrZswapState: dummyCoinPubKey,
  contractState: state,
  privateState: { secret: authSecret },
});
const relRes = await contract.circuits.releaseFromVault(ctx1, recipient, 250_000n);
state = relRes.context.callContext.currentQueryContext.state;
l = ledger(state);
console.log("AFTER RELEASE 250,000 => vault:", l.spokeVaultBalance.toString(), "bridged:", l.bridgedSupply.toString(), "sum:", (l.spokeVaultBalance + l.bridgedSupply).toString(), "recipientBal:", l.balances.lookup(recipient).toString(), "releases:", l.totalReleases.toString());
if (l.spokeVaultBalance + l.bridgedSupply !== l.fixedSupply) throw new Error("Invariant broken after release");

// 2b. Lock 250,000 BFUZZY back to vault (Midnight -> XRPL, ZERO BURN!)
const ctx2 = runtime.createCircuitContext({
  circuitId: "lockToVault",
  contractAddress: dummyContractAddr,
  coinPublicKeyOrZswapState: dummyCoinPubKey,
  contractState: state,
  privateState: { secret: authSecret },
});
const lockRes = await contract.circuits.lockToVault(ctx2, recipient, 250_000n);
state = lockRes.context.callContext.currentQueryContext.state;
l = ledger(state);
console.log("AFTER LOCK-BACK 250,000 => vault:", l.spokeVaultBalance.toString(), "bridged:", l.bridgedSupply.toString(), "sum:", (l.spokeVaultBalance + l.bridgedSupply).toString(), "recipientBal:", l.balances.lookup(recipient).toString(), "locks:", l.totalLocks.toString());
if (l.spokeVaultBalance !== 100_000_000n || l.bridgedSupply !== 0n) throw new Error("Zero-burn lock-back mismatch");

// 2c. Unauthorized caller must fail
let unauthRejected = false;
try {
  const ctxBad = runtime.createCircuitContext({
    circuitId: "releaseFromVault",
    contractAddress: dummyContractAddr,
    coinPublicKeyOrZswapState: dummyCoinPubKey,
    contractState: state,
    privateState: { secret: wrongSecret },
  });
  await contract.circuits.releaseFromVault(ctxBad, recipient, 100n);
} catch (err) {
  unauthRejected = String(err.message || err).includes("Unauthorized bridge authority");
  console.log("UNAUTHORIZED CALL REJECTED:", unauthRejected, "-", String(err.message || err).slice(0, 100));
}
if (!unauthRejected) throw new Error("Unauthorized call was not rejected!");
console.log("ALL_CONTRACT_SIMULATION_TESTS_PASSED");
