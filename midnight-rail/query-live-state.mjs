import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { ContractState } from "@midnightntwrk/onchain-runtime-v4";
import { ledger } from "./contracts/managed/quantum_gate_vault/contract/index.js";

const INDEXER_HTTP = "https://indexer.preview.midnight.network/api/v4/graphql";
const INDEXER_WS = "wss://indexer.preview.midnight.network/api/v4/graphql/ws";

let cachedProvider = null;
function getProvider() {
  if (!cachedProvider) cachedProvider = indexerPublicDataProvider(INDEXER_HTTP, INDEXER_WS);
  return cachedProvider;
}

export async function queryMidnightVaultState(contractAddress) {
  const provider = getProvider();
  const raw = await provider.queryContractState(contractAddress);
  const cs = raw?.contractState ?? raw;
  if (!cs || typeof cs.deserialize !== "function") {
    throw new Error("Midnight contract state unavailable");
  }
  const decoded = ledger(cs.deserialize({ v9: ContractState }).data);
  return {
    ok: true,
    contractAddress,
    fixedSupply: Number(decoded.fixedSupply),
    spokeVaultBalance: Number(decoded.spokeVaultBalance),
    bridgedSupply: Number(decoded.bridgedSupply),
    totalReleases: Number(decoded.totalReleases),
    totalLocks: Number(decoded.totalLocks),
  };
}
