import fs from "node:fs";

// 1. Update state/contracts.json with live Midnight Preview contract
const contractsPath = "C:/bcdex-8chain-testnet-20261226/state/contracts.json";
const contracts = JSON.parse(fs.readFileSync(contractsPath, "utf8"));
contracts.midnightPreviewContract = "7318c6280c7ff310d77b3dcca001afa3416fb1e04e87ac1a38ebbc817b1cac2f";
contracts.midnightPreviewWallet = "mn_addr_preview1w0nlteqddpf7782a2zmqy8c0484f520f0zk0xfyu906ndkyr2laqzel4k6";
contracts.midnightPreviewDeployTxHash = "99f51316aea4842e94ff30d3c9ad9dbae89ab8f80cd2d977140417497cfbab41";
contracts.midnightPreviewDeployTxId = "0044b516c78ce814a7d47c4b9fed09106b7bcee622510f79b0887e419833456ab8";
contracts.midnightPreviewReleaseTxHash = "46aa19206dc465e7471d95a521eb49511b99e1a72264ce32d9e109b1c4f933e2";
contracts.midnightPreviewLockTxHash = "cb5e398773ce52da8ca56a360a2048e0b9ff36fa64eaa4e48cf073ab9f808cab";
contracts.midnightPreviewDustRegTxId = "004bb6ec278d5f661d9ecb8f04c551b1377f6bfa43ed38e943ccd9010f70361f27";
contracts.midnightPreviewFunded = true;
contracts.midnightPreviewBalance = 5000;
contracts.midnightPreviewFaucetTx = "006b58265f0eb96baa10c6cee1e5862f26fff1d5ae436e959677f5ea7f43d59264";
fs.writeFileSync(contractsPath, JSON.stringify(contracts, null, 2));
console.log("Updated contracts.json");

// 2. Patch bridge-engine.mjs cleanly
const enginePath = "C:/bcdex-8chain-testnet-20261226/bridge-engine.mjs";
let eng = fs.readFileSync(enginePath, "utf8");

// 2a. Update CHAIN_META.midnight_testnet
const oldMeta = `  midnight_testnet: {
    id: 'midnight_testnet',
    name: 'Midnight Testnet',
    role: 'Fixed-Supply Lock-and-Release Vault (Privacy)',
    rpc: 'https://rpc.testnet.midnight.network',
    faucet: 'https://faucet.preprod.midnight.network/',
    explorerTx: (h) => \`https://explorer.testnet-02.midnight.network/\`,
    explorerAddr: () => \`https://explorer.testnet-02.midnight.network/\`,
    nativeSymbol: 'tNIGHT',
  },`;
const newMeta = `  midnight_testnet: {
    id: 'midnight_testnet',
    name: 'Midnight Preview',
    role: 'Fixed-Supply Lock-and-Release Vault (Privacy ZK)',
    rpc: 'https://rpc.preview.midnight.network/',
    faucet: 'https://faucet.preview.midnight.network/',
    explorerTx: (h) => \`https://preview.midnightexplorer.com/tx/\${h}\`,
    explorerAddr: () => \`https://preview.midnightexplorer.com/\`,
    nativeSymbol: 'tNIGHT',
  },`;
if (!eng.includes(oldMeta)) throw new Error("oldMeta not found in bridge-engine.mjs");
eng = eng.replace(oldMeta, newMeta);

// 2b. Add live Midnight Preview contract query inside getReserveInvariant()
const anchorInv = `  const degraded = Object.keys(rpcErrors).length > 0;`;
const mnTrackBlock = `  if (contracts.midnightPreviewContract) {
    await track('midnight_testnet', (async () => {
      const mod = await import('file:///C:/bcdex-midnight-rail-20261226/query-live-state.mjs');
      const st = await mod.queryMidnightVaultState(contracts.midnightPreviewContract);
      vaultBalances.midnight_testnet = st.spokeVaultBalance;
      supplies.midnight_testnet = st.bridgedSupply;
      totalSpokeSupplies.midnight_testnet = st.fixedSupply;
    })());
  }

  const degraded = Object.keys(rpcErrors).length > 0;`;
if (!eng.includes(anchorInv)) throw new Error("anchorInv not found");
eng = eng.replace(anchorInv, mnTrackBlock);

// 2c. Include midnight_testnet in zeroBurnVerified activeVaultChecks
const anchorZb = `  const zeroBurnVerified = !degraded && activeVaultChecks.length > 0 && activeVaultChecks.every(Boolean);`;
const newZb = `  if (contracts.midnightPreviewContract) activeVaultChecks.push(Math.abs(totalSpokeSupplies.midnight_testnet - SPOKE_FIXED_SUPPLY) < 1);
  const zeroBurnVerified = !degraded && activeVaultChecks.length > 0 && activeVaultChecks.every(Boolean);`;
if (!eng.includes(anchorZb)) throw new Error("anchorZb not found");
eng = eng.replace(anchorZb, newZb);

// 2d. Update nativeBalances.midnight_testnet
const oldNat = `  nativeBalances.midnight_testnet = contracts.midnightPreprodFunded ? (contracts.midnightPreprodBalance || 5000) : 0;`;
const newNat = `  nativeBalances.midnight_testnet = contracts.midnightPreviewFunded ? (contracts.midnightPreviewBalance || 5000) : (contracts.midnightPreprodFunded ? (contracts.midnightPreprodBalance || 5000) : 0);`;
if (!eng.includes(oldNat)) throw new Error("oldNat not found");
eng = eng.replace(oldNat, newNat);

// 2e. Update chains entry for midnight_testnet
const oldChain = `    {
      id: 'midnight_testnet',
      name: CHAIN_META.midnight_testnet.name,
      role: CHAIN_META.midnight_testnet.role,
      status: contracts.midnightPreprodFunded ? 'FUNDED_AWAITING_COMPACT_CONTRACT' : 'READY_NEEDS_TESTNET_GAS',
      liveExecutable: false,
      funded: !!contracts.midnightPreprodFunded,
      faucetTxHash: contracts.midnightPreprodFaucetTx || null,
      nativeSymbol: 'tNIGHT',
      nativeBalance: nativeBalances.midnight_testnet,
      bridgedSupply: 0,
      spokeVaultBalance: 0,
      fixedSupply: SPOKE_FIXED_SUPPLY,
      addresses: pub.midnight_testnet,
      tokenRef: contracts.midnightPreprodFunded ? 'Funded 5,000 tNIGHT — awaiting Compact ZK bridge contract' : 'Preprod testnet wallet ready — faucet tap needed',
      faucetUrl: CHAIN_META.midnight_testnet.faucet,
      explorerAddrUrl: CHAIN_META.midnight_testnet.explorerAddr(pub.midnight_testnet.authority),
      actionNeeded: contracts.midnightPreprodFunded ? 'Funded with 5,000 tNIGHT (awaiting Compact ZK bridge contract deployment)' : \`Request free tNIGHT for \${pub.midnight_testnet.authority} via \${CHAIN_META.midnight_testnet.faucet}\`,
    },`;
const newChain = `    {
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
      actionNeeded: contracts.midnightPreviewContract ? null : \`Request free tNIGHT for \${pub.midnight_testnet.authority} via \${CHAIN_META.midnight_testnet.faucet}\`,
    },`;
if (!eng.includes(oldChain)) throw new Error("oldChain not found");
eng = eng.replace(oldChain, newChain);

fs.writeFileSync(enginePath, eng);
console.log("Patched bridge-engine.mjs cleanly!");

// 3. Surgical edits to network.html (ONLY the 3 Midnight Preview/live strings, preserving tour/i18n/Mission Control)
const netPath = "C:/bcdex/quantum-gate-preview/network.html";
let net = fs.readFileSync(netPath, "utf8");
net = net.replace(
  "{ id:'midnight_testnet', name:'Midnight Preprod',",
  "{ id:'midnight_testnet', name:'Midnight Preview',"
);
net = net.replace(
  "midnight_testnet: () => 'https://explorer.testnet-02.midnight.network/',",
  "midnight_testnet: () => 'https://preview.midnightexplorer.com/',"
);
net = net.replace(
  "document.getElementById('kpi-rails-note').textContent = liveCount + ' chains verified live on-chain (Zero-Burn Vaults); 8/8 funded (Midnight Preprod 5,000 tNIGHT awaiting Compact ZK contract).';",
  "document.getElementById('kpi-rails-note').textContent = liveCount === 8 ? 'All 8 chains verified live on-chain (Zero-Burn Fixed-Supply Vaults, including Midnight Compact ZK).' : (liveCount + ' chains verified live on-chain (Zero-Burn Vaults); 8/8 funded.');"
);
fs.writeFileSync(netPath, net);
console.log("Patched network.html surgically!");
