(function () {
  'use strict';
  const CHAINS = {
    xrpl: { name: 'XRPL Testnet', short: 'XRPL', ui: 'xrpl' },
    solana: { name: 'Solana Devnet', short: 'SOL', ui: 'solana' },
    xahau: { name: 'Xahau Testnet', short: 'XAH', ui: 'xahau' },
    stellar: { name: 'Stellar Testnet', short: 'XLM', ui: 'stellar' },
    base_sepolia: { name: 'Base Sepolia', short: 'BASE', ui: 'base' },
    bnb_testnet: { name: 'BNB Smart Chain Testnet', short: 'BNB', ui: 'bnb' },
    hedera_testnet: { name: 'Hedera Testnet', short: 'HBAR', ui: 'hedera' },
    midnight_testnet: { name: 'Midnight Preprod', short: 'NIGHT', ui: 'midnight' }
  };
  const EVM = {
    base_sepolia: { chainId: '0x14a34', chainName: 'Base Sepolia', nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://sepolia.base.org'], blockExplorerUrls: ['https://sepolia.basescan.org'] },
    bnb_testnet: { chainId: '0x61', chainName: 'BNB Smart Chain Testnet', nativeCurrency: { name: 'Testnet BNB', symbol: 'tBNB', decimals: 18 }, rpcUrls: ['https://data-seed-prebsc-1-s1.binance.org:8545'], blockExplorerUrls: ['https://testnet.bscscan.com'] },
    hedera_testnet: { chainId: '0x128', chainName: 'Hedera Testnet', nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 }, rpcUrls: ['https://testnet.hashio.io/api'], blockExplorerUrls: ['https://hashscan.io/testnet'] }
  };
  const STELLAR_TESTNET = 'Test SDF Network ; September 2015';
  const STORE = 'qg-testnet-wallets-v1';
  const PENDING = 'qg-testnet-pending-v1';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById(id);
  const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
  const equal = (c, a, b) => typeof a === 'string' && typeof b === 'string' && (EVM[c] ? a.toLowerCase() === b.toLowerCase() : a === b);
  function load(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) || fallback; } catch (_) { return fallback; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
    return n;
  }
  function link(text, href) { return el('a', { href, target: '_blank', rel: 'noopener noreferrer', text }); }
  function button(text, fn, cls) { return el('button', { type: 'button', class: cls || 'qgw-btn', onclick: fn, text }); }
  function copyButton(value, text) {
    return button(text || 'Copy', async ev => {
      try { await navigator.clipboard.writeText(value); ev.target.textContent = 'Copied'; }
      catch (_) { ev.target.textContent = 'Select and copy manually'; }
    }, 'qgw-small');
  }

  let state = load(STORE, { connections: {}, active: null, mode: 'demo' });
  if (!state.connections || typeof state.connections !== 'object') state = { connections: {}, active: null, mode: 'demo' };
  let busy = false;
  let config = null;
  let manualPoll = 0;
  let lastFocus = null;
  const discovered = [];
  window.addEventListener('eip6963:announceProvider', e => {
    if (e.detail && e.detail.provider && !discovered.some(x => x.provider === e.detail.provider)) discovered.push(e.detail);
  });
  window.dispatchEvent(new Event('eip6963:requestProvider'));

  function save() { store(STORE, state); render(); }
  let sessionCache = null;
  let sessionPromise = null;
  async function getSession(force) {
    if (!force && sessionCache && Date.now() < sessionCache.refreshAt) return sessionCache.token;
    if (!sessionPromise || force) {
      const pending = (async () => {
        const r = await fetch('/api/testnet/session', { cache: 'no-store', credentials: 'same-origin' });
        let d = {};
        try { d = await r.json(); } catch (_) {}
        if (!r.ok || !d.ok || typeof d.token !== 'string') {
          const e = new Error(d.message || d.reason || ('HTTP ' + r.status));
          e.status = r.status; e.reason = d.reason;
          throw e;
        }
        const ttl = Number(d.ttlMs) || 0;
        sessionCache = { token: d.token, refreshAt: Date.now() + Math.max(0, ttl - 30000) };
        return d.token;
      })();
      sessionPromise = pending;
      pending.finally(() => { if (sessionPromise === pending) sessionPromise = null; }).catch(() => {});
    }
    return sessionPromise;
  }
  async function api(path, body) {
    let r;
    if (body === undefined) {
      r = await fetch(path, { cache: 'no-store' });
    } else {
      const send = async force => {
        const headers = { 'Content-Type': 'application/json', 'X-QG-Session': await getSession(force) };
        if (path === '/api/testnet/bridge-user') {
          const spoke = body.fromChain === 'xrpl' ? body.toChain : body.fromChain;
          if (CHAINS[spoke] && spoke !== 'xrpl' && spoke !== 'midnight_testnet') headers['X-QG-Chain'] = spoke;
        }
        return fetch(path, { method: 'POST', headers, credentials: 'same-origin', body: JSON.stringify(body) });
      };
      r = await send(false);
      if (r.status === 403) {
        let d = {};
        try { d = await r.clone().json(); } catch (_) {}
        // The server rejects an invalid session before performing any operation.
        if (d.reason === 'invalid_session') {
          sessionCache = null;
          r = await send(true);
        }
      }
    }
    let d;
    try { d = await r.json(); } catch (_) { d = {}; }
    if (!r.ok || !d.ok) {
      const e = new Error(d.message || d.reason || ('HTTP ' + r.status));
      e.status = r.status; e.reason = d.reason;
      throw e;
    }
    return d;
  }
  async function getConfig() {
    if (!config) config = await api('/api/testnet/wallet-config');
    if (!config.testnetOnly) throw new Error('Testnet configuration is unavailable.');
    return config;
  }
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((resolve, reject) => {
      const s = el('script', { src });
      s.onload = resolve;
      s.onerror = () => { delete scripts[src]; s.remove(); reject(new Error('Could not load wallet support library.')); };
      document.head.append(s);
    });
    return scripts[src];
  }

  function messageRequest(request, matches, timeout) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        window.removeEventListener('message', listener);
        reject(new Error('Wallet did not respond. Check that the wallet extension is installed and unlocked.'));
      }, timeout || 120000);
      function listener(e) {
        if (e.source !== window || e.origin !== window.location.origin || !e.data || !matches(e.data)) return;
        clearTimeout(timer);
        window.removeEventListener('message', listener);
        resolve(e.data);
      }
      window.addEventListener('message', listener);
      window.postMessage(request, window.location.origin);
    });
  }

  // EVM
  function ethereum() {
    const list = window.ethereum?.providers;
    if (Array.isArray(list)) {
      const mm = list.find(p => p.isMetaMask && !p.isBraveWallet) || list.find(p => p.isMetaMask);
      if (mm) return mm;
    }
    const announced = discovered.find(x => x.info?.rdns === 'io.metamask');
    return announced?.provider || window.ethereum || discovered[0]?.provider || null;
  }
  function errorCode(e) { return Number(e?.code ?? e?.data?.originalError?.code ?? e?.data?.code); }
  async function switchEvm(chain) {
    const p = ethereum(), n = EVM[chain];
    if (!p) throw new Error('MetaMask or another EVM browser wallet was not detected. Install one or use Instant Demo Wallet.');
    if (!n) throw new Error('Unsupported testnet.');
    try {
      await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: n.chainId }] });
    } catch (e) {
      if (errorCode(e) !== 4902 && Number(e?.data?.originalError?.code) !== 4902) throw e;
      await p.request({ method: 'wallet_addEthereumChain', params: [n] });
      await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: n.chainId }] });
    }
    const actual = await p.request({ method: 'eth_chainId' });
    if (Number(actual) !== Number(n.chainId)) throw new Error('Only ' + n.chainName + ' is allowed. Mainnet and other networks are refused.');
    return p;
  }

  // Solana
  function phantom() { return window.phantom?.solana || window.solana || null; }
  let phantomDevnetConfirmed = null;
  function phantomReportedNetworks(p) {
    return [p.network, p.chain].filter(n => n !== undefined && n !== null && n !== '').map(n => String(n).toLowerCase());
  }
  function checkPhantom(p, address, passive) {
    if (!p) throw new Error('Phantom was not detected. Install Phantom and set it to Solana Devnet.');
    const reported = phantomReportedNetworks(p);
    if (reported.some(n => !['devnet', 'solana:devnet'].includes(n))) {
      phantomDevnetConfirmed = null;
      throw new Error('Set Phantom to Solana Devnet. Mainnet is refused.');
    }
    if (address && (!p.publicKey || p.publicKey.toString() !== address))
      throw new Error('Phantom account changed. Reconnect Phantom.');
    if (reported.length === 0) {
      const current = p.publicKey ? p.publicKey.toString() : '';
      const identity = current || 'connecting';
      if (phantomDevnetConfirmed && phantomDevnetConfirmed !== identity && current) {
        if (phantomDevnetConfirmed === 'connecting') phantomDevnetConfirmed = current;
        else phantomDevnetConfirmed = null;
      }
      if (passive) return;
      if (phantomDevnetConfirmed !== identity) {
        const ok = window.confirm('Phantom did not report which Solana network it is using. Quantum Gate only supports Solana Devnet. Have you enabled Testnet Mode and switched Phantom to Solana Devnet? Cancel if Phantom is on Mainnet.');
        if (!ok) {
          phantomDevnetConfirmed = null;
          throw new Error('Solana Devnet was not confirmed. Set Phantom to Solana Devnet before continuing.');
        }
        phantomDevnetConfirmed = identity;
      }
    }
  }

  // Freighter
  async function freighterMessage(type, payload) {
    const id = Date.now() + Math.random();
    const r = await messageRequest({ source: 'FREIGHTER_EXTERNAL_MSG_REQUEST', messageId: id, type, ...(payload || {}) },
      d => d.source === 'FREIGHTER_EXTERNAL_MSG_RESPONSE' && d.messagedId === id,
      type === 'REQUEST_NETWORK_DETAILS' ? 5000 : 120000);
    if (r.apiError) throw new Error(r.apiError.message || String(r.apiError));
    return r;
  }
  async function freighterNetwork() {
    const f = window.freighterApi;
    let n;
    if (f && typeof f.getNetwork === 'function') n = await f.getNetwork();
    else n = (await freighterMessage('REQUEST_NETWORK_DETAILS')).networkDetails;
    if (n?.error) throw new Error(n.error.message || String(n.error));
    const name = typeof n === 'string' ? n : n?.network;
    if (name !== 'TESTNET' || (typeof n === 'object' && n.networkPassphrase && n.networkPassphrase !== STELLAR_TESTNET))
      throw new Error('Set Freighter to Stellar Testnet. Public mainnet is refused.');
  }
  async function freighterAddress(request) {
    const f = window.freighterApi;
    let r;
    if (f && (f.requestAccess || f.getAddress || f.getPublicKey)) {
      if (request && f.requestAccess) r = await f.requestAccess();
      else if (f.getAddress) r = await f.getAddress();
      else if (f.getPublicKey) r = await f.getPublicKey();
    } else r = await freighterMessage(request ? 'REQUEST_ACCESS' : 'REQUEST_PUBLIC_KEY');
    if (r?.error) throw new Error(r.error.message || String(r.error));
    const a = typeof r === 'string' ? r : (r?.address || r?.publicKey);
    if (!a) throw new Error('Freighter did not provide an account.');
    return a;
  }
  async function freighterSign(xdr, address) {
    await freighterNetwork();
    if (await freighterAddress(false) !== address) throw new Error('Freighter account changed. Reconnect Freighter.');
    const f = window.freighterApi;
    let r;
    if (f && typeof f.signTransaction === 'function')
      r = await f.signTransaction(xdr, { network: 'TESTNET', networkPassphrase: STELLAR_TESTNET, address });
    else r = await freighterMessage('SUBMIT_TRANSACTION', { transactionXdr: xdr, networkPassphrase: STELLAR_TESTNET, accountToSign: address });
    if (r?.error || r?.apiError) throw new Error((r.error || r.apiError).message || 'Freighter signing was rejected.');
    await freighterNetwork();
    const signed = typeof r === 'string' ? r : (r?.signedTxXdr || r?.signedTransaction);
    if (!signed) throw new Error('Freighter did not return a signed transaction.');
    return signed;
  }

  // Crossmark and GemWallet
  async function crossmark(command, data) {
    const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
    const r = await messageRequest({ app: 'crossmark', type: 'request', id, command, ...(data === undefined ? {} : { data }) },
      d => d.response && d.response.id === id && (!d.response.app || d.response.app === 'crossmark'),
      ['network', 'address', 'user'].includes(command) ? 5000 : 120000);
    const out = r.response.data || {};
    if (out.meta?.isError || out.meta?.isRejected || out.meta?.isFail || out.meta?.isExpired)
      throw new Error('Crossmark request was rejected or failed.');
    return out;
  }
  function checkCrossmark(n, chain) {
    if (!n) throw new Error('Crossmark did not report its network.');
    const type = String(typeof n === 'string' ? n : n.type || '').toLowerCase();
    const label = String(n.label || n.name || '').toLowerCase();
    const wss = String(n.wss || '').toLowerCase();
    let host = '';
    try { host = new URL(wss).hostname; } catch (_) {}
    const isXahau = label.includes('xahau') || host.includes('xahau');
    const isXrpl = label.includes('xrp ledger') || label === 'xrpl' || host.includes('rippletest.net') || host.includes('xrpl-labs.com');
    if (type !== 'testnet' || (chain === 'xahau' ? !isXahau : (!isXrpl || isXahau)))
      throw new Error('Switch Crossmark to ' + CHAINS[chain].name + '. Mainnet and other networks are refused.');
    if (host) {
      const allowed = chain === 'xahau' ? ['xahau-test.net'] :
        ['s.altnet.rippletest.net', 's2.altnet.rippletest.net', 'clio.altnet.rippletest.net', 'testnet.xrpl-labs.com'];
      if (!allowed.includes(host)) throw new Error('Crossmark is using an unrecognized network. Switch to ' + CHAINS[chain].name + '.');
    }
  }
  async function crossNetwork() {
    const direct = window.xrpl?.crossmark;
    if (direct && typeof direct.getNetwork === 'function') {
      const n = await direct.getNetwork();
      return n?.network || n;
    }
    return (await crossmark('network')).network;
  }

  async function gem(type, payload) {
    const g = window.gemWallet;
    if (!g) throw new Error('GemWallet was not detected.');
    const id = Date.now() + Math.random();
    const r = await messageRequest({ source: 'GEM_WALLET_MSG_REQUEST', messageId: id, type, ...(payload === undefined ? {} : { payload }) },
      d => d.source === 'GEM_WALLET_MSG_RESPONSE' && d.messagedId === id,
      type === 'REQUEST_GET_NETWORK/V3' ? 5000 : 120000);
    if (r.error || r.type === 'reject') throw new Error(r.error?.message || r.message || 'GemWallet request was rejected.');
    return r.result;
  }
  async function gemNetwork(chain) {
    const g = window.gemWallet;
    let n;
    if (g && typeof g.getNetwork === 'function') {
      n = await g.getNetwork();
      if (n?.result) n = n.result;
    } else n = await gem('REQUEST_GET_NETWORK/V3');
    const name = typeof n === 'string' ? n : n?.network;
    const c = typeof n === 'object' && n ? String(n.chain || '').toUpperCase() : '';
    if (String(name || '').toLowerCase() !== 'testnet' || c !== (chain === 'xahau' ? 'XAHAU' : 'XRPL'))
      throw new Error('Switch GemWallet to ' + CHAINS[chain].name + '. Mainnet and other networks are refused.');
    if (n?.websocket) {
      let host = '';
      try { host = new URL(n.websocket).hostname; } catch (_) {}
      const allowed = chain === 'xahau' ? ['xahau-test.net'] :
        ['s.altnet.rippletest.net', 's2.altnet.rippletest.net', 'clio.altnet.rippletest.net', 'testnet.xrpl-labs.com'];
      if (!allowed.includes(host)) throw new Error('GemWallet is using an unrecognized network. Switch to ' + CHAINS[chain].name + '.');
    }
  }

  function validClassic(a) { return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(a); }

  async function connect(chain, wallet) {
    let address;
    if (EVM[chain]) {
      const p = ethereum();
      if (!p) throw new Error('MetaMask or another EVM browser wallet was not detected. Install one or use Instant Demo Wallet.');
      const accounts = await p.request({ method: 'eth_requestAccounts' });
      address = accounts?.[0];
      await switchEvm(chain);
      const current = await p.request({ method: 'eth_accounts' });
      address = current?.[0];
      attachEvm();
    } else if (chain === 'solana') {
      const p = phantom();
      checkPhantom(p);
      const r = await p.connect();
      address = (r?.publicKey || p.publicKey)?.toString();
      checkPhantom(p, address);
      attachPhantom();
    } else if (chain === 'stellar') {
      await freighterNetwork();
      address = await freighterAddress(true);
      await freighterNetwork();
    } else if (wallet === 'crossmark') {
      if (!window.xrpl?.isCrossmark && !window.xrpl?.crossmark) throw new Error('Crossmark was not detected.');
      const direct = window.xrpl?.crossmark;
      checkCrossmark(await crossNetwork(), chain);
      let r;
      if (direct && typeof direct.signInAndWait === 'function') r = await direct.signInAndWait();
      else r = { response: { data: await crossmark('sign', { tx: { TransactionType: 'SignIn' } }) } };
      const data = r?.response?.data || r?.data || r;
      address = data?.address;
      checkCrossmark(data?.network || await crossNetwork(), chain);
      checkCrossmark(await crossNetwork(), chain);
    } else if (wallet === 'gemwallet') {
      if (!window.gemWallet) throw new Error('GemWallet was not detected.');
      const g = window.gemWallet;
      let r;
      if (typeof g.getAddress === 'function') {
        r = await g.getAddress();
        address = typeof r === 'string' ? r : (r?.result?.address || r?.address);
      } else {
        r = await gem('REQUEST_GET_ADDRESS/V3', { url: window.location.origin, title: document.title, favicon: '' });
        address = r?.address;
      }
      await gemNetwork(chain);
    }
    if (!address) throw new Error('The wallet did not return an account.');
    setConnection(chain, wallet, address);
  }

  function setConnection(chain, wallet, address) {
    state.connections[chain] = { chain, wallet, address };
    state.active = chain;
    state.mode = 'external';
    adjustDefaultAmount();
    save();
  }
  function adjustDefaultAmount() {
    const a = $('leap-amount');
    if (a && a.value === '100000' && !a.dataset.qgwAdjusted) {
      a.value = '1000';
      a.dataset.qgwAdjusted = '1';
      a.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  async function guard(chain) {
    const c = state.connections[chain];
    if (!c) throw new Error('Connect your ' + CHAINS[chain].name + ' wallet first.');
    if (EVM[chain]) {
      const p = await switchEvm(chain);
      const accounts = await p.request({ method: 'eth_accounts' });
      if (!equal(chain, accounts?.[0], c.address)) throw new Error('EVM wallet account changed. Reconnect your wallet.');
    } else if (chain === 'solana') checkPhantom(phantom(), c.address);
    else if (chain === 'stellar') {
      await freighterNetwork();
      if (await freighterAddress(false) !== c.address) throw new Error('Freighter account changed. Reconnect Freighter.');
    } else if (c.wallet === 'crossmark') {
      checkCrossmark(await crossNetwork(), chain);
      const direct = window.xrpl?.crossmark;
      const a = direct && typeof direct.getAddress === 'function' ? await direct.getAddress() : (await crossmark('address')).address;
      if (a !== c.address) throw new Error('Crossmark account changed. Reconnect Crossmark.');
    } else if (c.wallet === 'gemwallet') {
      await gemNetwork(chain);
      const g = window.gemWallet;
      let a;
      if (g && typeof g.getAddress === 'function') {
        const r = await g.getAddress();
        a = typeof r === 'string' ? r : (r?.result?.address || r?.address);
      } else a = (await gem('REQUEST_GET_ADDRESS/V3', { url: window.location.origin, title: document.title, favicon: '' }))?.address;
      if (a !== c.address) throw new Error('GemWallet account changed. Reconnect GemWallet.');
    } else if (c.wallet !== 'xaman') throw new Error('Unsupported wallet.');
    return c;
  }

  function removeConnection(chain, reason) {
    delete state.connections[chain];
    if (state.active === chain) state.active = Object.keys(state.connections)[0] || null;
    save();
    if (reason) { modalMessage(reason, true); panel('warn', el('div', { text: reason })); }
  }
  function disconnectAll() {
    if (busy) { modalMessage('Wait for the current transfer to finish before disconnecting.', true); return; }
    const hadSolana = !!state.connections.solana;
    state.connections = {};
    state.active = null;
    save();
    if (hadSolana && phantom()?.disconnect) Promise.resolve(phantom().disconnect()).catch(() => {});
  }

  let evmAttached = null, phantomAttached = null;
  function attachEvm() {
    const p = ethereum();
    if (!p || evmAttached === p || typeof p.on !== 'function') return;
    evmAttached = p;
    p.on('chainChanged', id => {
      for (const c of Object.keys(EVM)) {
        if (state.connections[c] && Number(EVM[c].chainId) !== Number(id))
          removeConnection(c, 'Your EVM wallet changed networks. Reconnect on the required testnet.');
      }
    });
    p.on('accountsChanged', accounts => {
      for (const c of Object.keys(EVM)) {
        const w = state.connections[c];
        if (w && !equal(c, accounts?.[0], w.address)) removeConnection(c, 'Your EVM wallet account changed. Reconnect your wallet.');
      }
    });
    p.on('disconnect', () => {
      for (const c of Object.keys(EVM)) if (state.connections[c]) removeConnection(c);
    });
  }
  function attachPhantom() {
    const p = phantom();
    if (!p || phantomAttached === p || typeof p.on !== 'function') return;
    phantomAttached = p;
    p.on('accountChanged', key => {
      phantomDevnetConfirmed = null;
      const c = state.connections.solana;
      if (c && (!key || key.toString() !== c.address)) removeConnection('solana', 'Phantom account changed. Reconnect Phantom.');
    });
    p.on('disconnect', () => { phantomDevnetConfirmed = null; if (state.connections.solana) removeConnection('solana'); });
    p.on('chainChanged', () => {
      phantomDevnetConfirmed = null;
      if (state.connections.solana) removeConnection('solana', 'Phantom network changed. Reconnect Phantom on Solana Devnet.');
    });
  }

  function findHash(obj, depth) {
    if (!obj || depth > 6) return null;
    if (typeof obj === 'string') return /^[A-Fa-f0-9]{64}$/.test(obj) ? obj : null;
    if (typeof obj !== 'object') return null;
    for (const k of ['hash', 'txHash', 'tx_hash', 'transactionHash']) {
      if (typeof obj[k] === 'string' && /^[A-Fa-f0-9]{64}$/.test(obj[k])) return obj[k];
    }
    for (const k of ['resp', 'result', 'data', 'tx_json', 'tx', 'response']) {
      const h = findHash(obj[k], (depth || 0) + 1);
      if (h) return h;
    }
    return null;
  }
  async function sendLedger(chain, tx) {
    const c = await guard(chain);
    if (tx.Account !== c.address) throw new Error('Transaction account does not match the connected wallet.');
    let h;
    if (c.wallet === 'crossmark') {
      const direct = window.xrpl?.crossmark;
      const r = direct && typeof direct.signAndSubmitAndWait === 'function' ?
        await direct.signAndSubmitAndWait(tx) : await crossmark('sign-and-submit', { tx });
      h = findHash(r, 0);
    } else if (c.wallet === 'gemwallet') {
      const g = window.gemWallet;
      let r;
      if (g && typeof g.submitTransaction === 'function') {
        r = await g.submitTransaction({ transaction: tx });
        if (r?.type === 'reject' || r?.error) throw new Error('GemWallet request was rejected.');
      } else r = await gem('REQUEST_SUBMIT_TRANSACTION/V3', { transaction: tx });
      h = findHash(r, 0);
    } else throw new Error('Use the Xaman payment link.');
    if (!h) throw new Error('The wallet did not return a transaction hash. If you approved the transaction, paste its hash into Verify an existing transaction.');
    return h;
  }
  async function sendStellar(prepared, address) {
    const signedXdr = await freighterSign(prepared.xdr, address);
    const r = await api('/api/testnet/bridge-user-stellar', { intentId: prepared.intentId, signedXdr });
    return r.hash;
  }

  function explorer(chain, hash) {
    const h = encodeURIComponent(hash);
    return ({
      xrpl: 'https://testnet.xrpl.org/transactions/',
      xahau: 'https://test.xahauexplorer.com/en/tx/',
      stellar: 'https://stellar.expert/explorer/testnet/tx/',
      base_sepolia: 'https://sepolia.basescan.org/tx/',
      bnb_testnet: 'https://testnet.bscscan.com/tx/',
      hedera_testnet: 'https://hashscan.io/testnet/transaction/',
      solana: 'https://explorer.solana.com/tx/'
    }[chain] || '#') + h + (chain === 'solana' ? '?cluster=devnet' : '');
  }
  function mapChain(v) {
    return ({ xrpl: 'xrpl', solana: 'solana', sol: 'solana', xahau: 'xahau', stellar: 'stellar', base: 'base_sepolia', bnb: 'bnb_testnet', hedera: 'hedera_testnet', midnight: 'midnight_testnet' })[v] || v;
  }
  function currentRoute() {
    return { fromChain: mapChain($('origin-select')?.value), toChain: mapChain($('dest-select')?.value) };
  }
  function panel(cls, ...children) {
    const p = $('testnet-exec-panel');
    if (!p) return null;
    p.className = 'qt-exec-panel show ' + (cls || '');
    p.replaceChildren(...children);
    return p;
  }
  function status(text) { return panel('', el('div', { text })); }
  function walletName(w) {
    return ({ metamask: 'MetaMask / EVM', phantom: 'Phantom', freighter: 'Freighter', crossmark: 'Crossmark', gemwallet: 'GemWallet', xaman: 'Xaman', lace: 'Lace' })[w] || w;
  }

  const modal = el('div', { id: 'qgw-modal', class: 'qgw-backdrop', hidden: true });
  const dialog = el('div', { class: 'qgw-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'qgw-title' });
  const modalMsg = el('div', { class: 'qgw-message', role: 'status', 'aria-live': 'polite' });
  const modalBody = el('div');
  dialog.append(
    el('div', { class: 'qgw-dialog-head' },
      el('div', {}, el('h2', { id: 'qgw-title', text: 'Connect Testnet Wallet' }),
        el('p', { text: 'Testnet only. Connect the wallets for both sides of your transfer.' })),
      button('×', closeModal, 'qgw-close')),
    modalMsg, modalBody);
  dialog.querySelector('.qgw-close').setAttribute('aria-label', 'Close wallet window');
  modal.append(dialog);
  document.body.append(modal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') {
      const f = Array.from(dialog.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href],select:not(:disabled)'));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  function modalMessage(text, error) {
    modalMsg.textContent = text || '';
    modalMsg.className = 'qgw-message' + (error ? ' error' : '');
  }
  let preferredChain = null;
  function openModal(chain) {
    preferredChain = typeof chain === 'string' ? chain : null;
    lastFocus = document.activeElement;
    modal.hidden = false;
    modalMessage('');
    renderModal();
    const target = preferredChain && modal.querySelector('[data-chain="' + preferredChain + '"]');
    if (target) target.scrollIntoView({ block: 'center' });
    dialog.querySelector('.qgw-close').focus({ preventScroll: true });
  }
  function closeModal() {
    modal.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  let connecting = false;
  async function runConnect(chain, wallet) {
    if (connecting || busy) return;
    connecting = true;
    modalMessage('Connecting to ' + walletName(wallet) + ' on ' + CHAINS[chain].name + '…');
    try {
      await connect(chain, wallet);
      modalMessage('Connected to ' + CHAINS[chain].name + '.');
    } catch (e) {
      modalMessage(e?.code === 4001 ? 'Connection was rejected in your wallet.' : (e.message || String(e)), true);
    } finally { connecting = false; }
  }

  function renderModal() {
    modalBody.replaceChildren();
    const connected = Object.values(state.connections);
    if (connected.length) {
      const box = el('div', { class: 'qgw-connected-list' });
      for (const c of connected) {
        box.append(el('div', { class: 'qgw-connected' },
          el('span', { class: 'qgw-chain', text: CHAINS[c.chain].name }),
          el('code', { title: c.address, text: short(c.address) }),
          el('span', { class: 'qgw-muted', text: walletName(c.wallet) }),
          button('Disconnect', () => { if (!busy) removeConnection(c.chain); }, 'qgw-small')));
      }
      modalBody.append(box);
    }
    const order = Object.keys(CHAINS);
    if (preferredChain && order.includes(preferredChain)) {
      order.splice(order.indexOf(preferredChain), 1);
      order.unshift(preferredChain);
    }
    for (const chain of order) {
      const row = el('div', { class: 'qgw-row', 'data-chain': chain });
      const actions = el('div', { class: 'qgw-actions' });
      let desc = '';
      if (EVM[chain]) {
        desc = 'MetaMask or compatible EVM wallet';
        actions.append(button('MetaMask', () => runConnect(chain, 'metamask')));
      } else if (chain === 'solana') {
        desc = 'Phantom — set Phantom to Solana Devnet before connecting.';
        actions.append(button('Phantom', () => runConnect(chain, 'phantom')));
      } else if (chain === 'stellar') {
        desc = 'Freighter — set Freighter to Stellar Testnet.';
        actions.append(button('Freighter', () => runConnect(chain, 'freighter')));
      } else if (chain === 'xrpl' || chain === 'xahau') {
        desc = 'Crossmark, GemWallet, or Xaman mobile';
        actions.append(
          button('Crossmark', () => runConnect(chain, 'crossmark')),
          button('GemWallet', () => runConnect(chain, 'gemwallet')),
          button('Xaman', () => {
            form.hidden = !form.hidden;
            if (!form.hidden) input.focus();
          }));
      } else {
        desc = 'Lace Midnight Preprod — Funded (5,000 tNight) — Compact ZK contract pending';
      }
      row.append(el('div', { class: 'qgw-row-info' }, el('strong', { text: CHAINS[chain].name }), el('span', { text: desc })), actions);
      const input = el('input', { class: 'qgw-input', placeholder: 'Your public ' + CHAINS[chain].name + ' address (r…)', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Xaman public address' });
      const check = el('input', { type: 'checkbox' });
      const form = el('div', { class: 'qgw-xaman', hidden: true },
        el('p', { text: 'In Xaman, switch to ' + CHAINS[chain].name + '. Enter only your public address. You will approve each payment in Xaman.' }),
        input,
        el('label', { class: 'qgw-check' }, check, 'I am using ' + CHAINS[chain].name + ' in Xaman.'),
        button('Use Xaman address', () => {
          const a = input.value.trim();
          if (!validClassic(a)) return modalMessage('Enter a valid public XRPL-style address starting with r.', true);
          if (!check.checked) return modalMessage('Confirm that Xaman is set to the required testnet.', true);
          setConnection(chain, 'xaman', a);
          modalMessage('Xaman address added for ' + CHAINS[chain].name + '.');
        }));
      if (chain === 'xrpl' || chain === 'xahau') row.append(form);
      modalBody.append(row);
    }
    modalBody.append(el('div', { class: 'qgw-dialog-foot' },
      button('Use Instant Demo Wallet', () => { setMode('demo'); closeModal(); }),
      button('Done', closeModal, 'qgw-btn primary')));
  }

  const header = document.querySelector('header .nav-right') || document.querySelector('header');
  const headerBox = el('div', { class: 'qgw-header' });
  if (header) header.append(headerBox);

  let recipientInput = null, controls = null, extra = null, summary = null;
  const mainButton = $('leap-submit-btn');
  if (mainButton) {
    controls = el('div', { class: 'qgw-toggle', role: 'group', 'aria-label': 'Wallet mode' },
      button('My Testnet Wallet', () => setMode('external'), 'qgw-mode'),
      button('Instant Demo Wallet', () => setMode('demo'), 'qgw-mode'));
    controls.children[0].id = 'qgw-mode-external';
    controls.children[1].id = 'qgw-mode-demo';
    const tokenBar = $('open-token-modal');
    if (tokenBar) tokenBar.before(controls); else mainButton.before(controls);

    recipientInput = el('input', { id: 'qgw-recipient', class: 'qgw-input', autocomplete: 'off', spellcheck: 'false', placeholder: 'Connect destination wallet or enter its address', 'aria-label': 'Destination testnet wallet address' });
    recipientInput.addEventListener('input', () => { recipientInput.dataset.manual = recipientInput.value ? '1' : ''; });
    summary = el('div', { class: 'qgw-muted' });
    extra = el('div', { class: 'qgw-extra', id: 'qgw-extra' },
      el('label', { for: 'qgw-recipient', text: 'Receive at destination address' }),
      recipientInput,
      el('div', { class: 'qgw-actions' },
        button('Connect origin wallet', () => openModal(currentRoute().fromChain), 'qgw-small'),
        button('Connect destination wallet', () => openModal(currentRoute().toChain), 'qgw-small')),
      summary,
      el('div', { class: 'qgw-actions' },
        button('Add token trustline', trustline, 'qgw-small'),
        button('Create BFUZZY Token Account in Phantom', createSolanaTokenAccount, 'qgw-small'),
        button('Get 10,000 testnet FUZZY', faucet, 'qgw-small')),
      recovery());
    mainButton.before(extra);
  }

  function recovery() {
    const hash = el('input', { class: 'qgw-input', placeholder: 'Source transaction hash', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Existing source transaction hash' });
    return el('details', { class: 'qgw-recovery' },
      el('summary', { text: 'Verify an existing transaction' }),
      el('p', { class: 'qgw-muted', text: 'Use the route and receiving address selected above. Do not send a second payment if the first one already went through.' }),
      hash,
      button('Verify & release', async () => {
        if (busy) return;
        const r = currentRoute();
        try {
          validateRoute(r);
          const recipient = recipientInput.value.trim();
          if (!recipient || !hash.value.trim()) throw new Error('Enter the transaction hash and destination address.');
          busy = true;
          await settle({ ...r, lockTxHash: hash.value.trim(), recipientAddress: recipient });
        } catch (e) { showError(e); }
        finally { busy = false; render(); }
      }, 'qgw-small'));
  }

  function setMode(mode) {
    if (busy) return;
    state.mode = mode;
    if (mode === 'external') adjustDefaultAmount();
    save();
    if (mode === 'demo') {
      const a = $('leap-amount');
      if (a) a.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  let tradeUI = null;
  function render() {
    if (tradeUI) tradeUI.update();
    const active = state.connections[state.active] || Object.values(state.connections)[0];
    headerBox.replaceChildren();
    if (active) {
      headerBox.append(
        el('button', { type: 'button', class: 'qgw-badge', title: active.address, onclick: () => openModal() },
          el('span', { text: short(active.address) }),
          el('span', { class: 'qgw-chain', text: CHAINS[active.chain]?.short || active.chain })),
        button('Disconnect', disconnectAll, 'qgw-small'));
    } else {
      headerBox.append(button('Connect Testnet Wallet', () => openModal(), 'qgw-btn primary'));
    }
    if (controls) {
      const ext = state.mode === 'external';
      $('qgw-mode-external').setAttribute('aria-pressed', String(ext));
      $('qgw-mode-demo').setAttribute('aria-pressed', String(!ext));
      extra.hidden = !ext;
      if (ext) {
        const r = currentRoute();
        if (!recipientInput.dataset.manual) recipientInput.value = state.connections[r.toChain]?.address || '';
        const src = state.connections[r.fromChain];
        summary.textContent = (src ? 'Sending from ' + walletName(src.wallet) + ' ' + short(src.address) + '. ' : 'Connect a wallet on the origin chain. ') +
          (r.fromChain === 'xrpl' ? 'Outbound: receive 1:1 BFUZZY, no bridge fee.' : 'Return: receive 99.5% FUZZY; 0.50% bridge fee goes to the XRPL Fee Vault and is recorded for the origin chain.') +
          ' External-wallet transfers currently support FUZZY / BFUZZY.';
        updateMainLabel();
      }
    }
    if (!modal.hidden) {
      // Preserve an open Xaman form only when nothing changed; rendering is event driven.
      renderModal();
    }
  }
  function updateMainLabel() {
    if (!mainButton || state.mode !== 'external') return;
    const r = currentRoute();
    let label = 'Sign with My Testnet Wallet →';
    if (busy) label = 'Waiting for testnet transfer…';
    else if (r.fromChain === 'midnight_testnet' || r.toChain === 'midnight_testnet') label = 'Midnight Preprod — Compact ZK contract pending';
    else if (!state.connections[r.fromChain]) label = 'Connect Testnet Wallet →';
    if (mainButton.textContent !== label) mainButton.textContent = label;
    if (mainButton.disabled !== busy) mainButton.disabled = busy;
  }

  function validateRoute(r) {
    if (r.fromChain === 'midnight_testnet' || r.toChain === 'midnight_testnet')
      throw new Error('Midnight Preprod: Funded (5,000 tNight) — Compact ZK contract pending.');
    if (!CHAINS[r.fromChain] || !CHAINS[r.toChain] || r.fromChain === r.toChain ||
        (r.fromChain !== 'xrpl' && r.toChain !== 'xrpl'))
      throw new Error('Choose XRPL Testnet as either the origin or the destination.');
  }
  function showError(e) {
    const p = load(PENDING, null);
    const children = [el('strong', { text: e?.code === 4001 ? 'Request rejected in your wallet.' : (e?.message || String(e)) })];
    if (e?.reason === 'solana_ata_required') {
      children.push(el('div', { class: 'qgw-actions' }, button('Create BFUZZY Token Account in Phantom', createSolanaTokenAccount, 'qgw-small')));
    }
    if (p) {
      children.push(el('div', { class: 'qgw-pending' }, 'Source transaction: ', link(short(p.lockTxHash), explorer(p.fromChain, p.lockTxHash)),
        el('div', { class: 'qgw-actions' },
          button('Retry verification', retryPending, 'qgw-small'),
          button('Clear saved transaction', () => { if (!busy) { store(PENDING, null); panel('', el('div', { text: 'Saved transaction cleared.' })); } }, 'qgw-small'))));
    }
    panel('err', ...children);
  }

  async function settle(payload) {
    store(PENDING, payload);
    status('Verifying your transaction on ' + CHAINS[payload.fromChain].name + ' and releasing tokens from the destination vault…');
    let result;
    const maxAttempts = EVM[payload.fromChain] ? 30 : 12;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        result = await api('/api/testnet/bridge-user', payload);
        break;
      } catch (e) {
        const retry = e.reason === 'tx_pending' || e.reason === 'bridge_busy' || e.reason === 'rate_limited';
        if (!retry || attempt === maxAttempts - 1) throw e;
        if (e.reason === 'tx_pending') status(e.message);
        await sleep(e.reason === 'rate_limited' ? 15000 : EVM[payload.fromChain] ? 6000 : 4000);
      }
    }
    store(PENDING, null);
    const t = result.transfer;
    const rows = [
      el('strong', { style: 'color:#6ee7b7', text: '✓ Confirmed live on-chain with your testnet wallet' }),
      el('div', { text: Number(t.netDelivered).toLocaleString('en-US') + ' ' + (t.toChain === 'xrpl' ? 'FUZZY' : 'BFUZZY') + ' delivered to ' + short(t.recipientAddress) }),
      el('div', { text: 'Bridge fee: ' + (t.bridgeFee ? Number(t.bridgeFee).toLocaleString('en-US') + ' FUZZY (0.50%)' : '0%') }),
      el('div', {}, 'Source transaction: ', link(short(t.lockTxHash), t.lockExplorerUrl)),
      el('div', {}, 'Vault release: ', link(short(t.releaseTxHash), t.releaseExplorerUrl))
    ];
    if (t.feeTxHash) rows.push(el('div', {}, 'Bridge fee transaction: ', link(short(t.feeTxHash), t.feeExplorerUrl)));
    panel('ok', ...rows);
  }
  async function retryPending() {
    if (busy) return;
    const p = load(PENDING, null);
    if (!p) return;
    busy = true; render();
    try { await settle(p); } catch (e) { showError(e); }
    finally { busy = false; render(); }
  }

  function decodeBase64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); }
  function toHex(s) { return Array.from(new TextEncoder().encode(s), b => b.toString(16).padStart(2, '0')).join('').toUpperCase(); }

  async function execute() {
    if (busy) return;
    const r = currentRoute();
    try {
      validateRoute(r);
      const token = typeof window.qgSelectedToken === 'function' ? window.qgSelectedToken() : 'FUZZY';
      if (token !== 'FUZZY') throw new Error('My Testnet Wallet currently supports live FUZZY / BFUZZY transfers. Select FUZZY to continue.');
      const c = state.connections[r.fromChain];
      if (!c) { openModal(r.fromChain); return; }
      const amount = Number($('leap-amount').value);
      if (!Number.isSafeInteger(amount) || amount < 100 || amount > 25000000)
        throw new Error('Enter a whole number between 100 and 25,000,000.');
      const recipient = recipientInput.value.trim();
      if (!recipient) { openModal(r.toChain); return; }
      const previous = load(PENDING, null);
      if (previous) {
        showError(new Error('You have a source transaction awaiting verification. Retry verification or clear it before starting another transfer.'));
        return;
      }
      busy = true; render();
      status('Checking testnet wallets, balances, and destination…');
      const cfg = await getConfig();
      await guard(r.fromChain);
      const prepared = await api('/api/testnet/bridge-user-prepare', {
        ...r, amount, senderAddress: c.address, recipientAddress: recipient, wallet: c.wallet
      });
      await guard(r.fromChain);
      let hash;
      if (r.fromChain === 'xrpl' || r.fromChain === 'xahau') {
        const vault = r.fromChain === 'xrpl' ? cfg.xrpl.vault : cfg.xahau.vault;
        if (c.wallet === 'xaman') {
          if (prepared.destination !== vault || prepared.amount !== amount) throw new Error('Prepared payment does not match the requested transfer.');
          await showManual(prepared, r, recipient);
          return;
        }
        const tx = prepared.transaction;
        const tokenCfg = cfg[r.fromChain];
        const memo = tx?.Memos?.[0]?.Memo;
        const expectedMemo = r.fromChain === 'xrpl' ? r.toChain + ':' + recipient : recipient;
        if (!tx || tx.TransactionType !== 'Payment' || tx.Destination !== vault || tx.Account !== c.address ||
            tx.Amount?.currency !== tokenCfg.currency || tx.Amount?.issuer !== tokenCfg.issuer ||
            Number(tx.Amount?.value) !== amount || memo?.MemoData !== toHex(expectedMemo))
          throw new Error('Prepared payment does not match the requested transfer.');
        status('Approve the ' + CHAINS[r.fromChain].name + ' payment in ' + walletName(c.wallet) + '…');
        hash = await sendLedger(r.fromChain, tx);
      } else if (EVM[r.fromChain]) {
        const p = await switchEvm(r.fromChain);
        const contract = cfg[r.fromChain].contract;
        if (!equal(r.fromChain, prepared.to, contract) || prepared.chainId !== EVM[r.fromChain].chainId)
          throw new Error('Prepared transaction does not match the selected testnet vault.');
        // ABI: returnToVault(uint256,string)
        const word = n => BigInt(n).toString(16).padStart(64, '0');
        const bytes = toHex(recipient).toLowerCase();
        const expected = '0xf04cc25e' + word(BigInt(amount) * 1000000n) + word(64) + word(bytes.length / 2) + bytes.padEnd(Math.ceil(bytes.length / 64) * 64, '0');
        if (prepared.data.toLowerCase() !== expected) throw new Error('Prepared return transaction does not match your request.');
        status('Approve returning BFUZZY to the bridge vault in your wallet…');
        hash = await p.request({ method: 'eth_sendTransaction', params: [{
          from: c.address, to: contract, data: prepared.data, value: '0x0', chainId: EVM[r.fromChain].chainId
        }] });
      } else if (r.fromChain === 'solana') {
        await loadScript('/wallet-vendor/solana-web3.js');
        const p = phantom();
        checkPhantom(p, c.address);
        const tx = window.solanaWeb3.Transaction.from(decodeBase64(prepared.serialized));
        const ix = tx.instructions;
        if (ix.length !== 2 || ix[0].programId.toString() !== 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' ||
            ix[0].keys[1]?.pubkey.toString() !== cfg.solana.mint ||
            ix[0].keys[2]?.pubkey.toString() !== cfg.solana.vault ||
            ix[0].keys[3]?.pubkey.toString() !== c.address ||
            ix[0].data[0] !== 12 ||
            new DataView(ix[0].data.buffer, ix[0].data.byteOffset, ix[0].data.byteLength).getBigUint64(1, true) !== BigInt(amount) * 1000000n ||
            ix[1].programId.toString() !== 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' ||
            new TextDecoder().decode(ix[1].data) !== 'RETURN-VAULT:' + recipient)
          throw new Error('Prepared Solana transaction does not match your request.');
        status('Approve the Solana Devnet return in Phantom…');
        const sent = await p.signAndSendTransaction(tx);
        hash = typeof sent === 'string' ? sent : sent?.signature;
      } else if (r.fromChain === 'stellar') {
        status('Approve the Stellar Testnet return in Freighter…');
        hash = await sendStellar(prepared, c.address);
      }
      if (!hash) throw new Error('The wallet did not return a transaction hash.');
      await settle({ ...r, lockTxHash: hash, recipientAddress: recipient });
    } catch (e) { showError(e); }
    finally { busy = false; render(); }
  }

  async function qr(url) {
    try {
      await loadScript('/wallet-vendor/qrcode.js');
      const q = window.qrcode(0, 'M');
      q.addData(url); q.make();
      const count = q.getModuleCount(), scale = 4, margin = 4;
      const canvas = el('canvas', { 'aria-label': 'Xaman testnet QR code', role: 'img' });
      canvas.width = canvas.height = (count + margin * 2) * scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#000';
      for (let y = 0; y < count; y++) for (let x = 0; x < count; x++)
        if (q.isDark(y, x)) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
      return canvas;
    } catch (_) { return el('div', { text: 'QR code unavailable. Use the Xaman link below.' }); }
  }

  async function showManual(p, r, recipient) {
    const generation = ++manualPoll;
    const hash = el('input', { class: 'qgw-input', placeholder: 'Paste transaction hash', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Xaman transaction hash' });
    const note = el('div', { class: 'qgw-muted', text: 'Waiting for your payment. This page checks automatically.' });
    const payload = h => ({ ...r, lockTxHash: h, recipientAddress: recipient });
    let finished = false;
    async function finish(h) {
      if (finished || busy) return;
      finished = true; manualPoll++;
      busy = true; render();
      try { await settle(payload(h)); } catch (e) { showError(e); }
      finally { busy = false; render(); }
    }
    const image = await qr(p.url);
    panel('', el('div', { class: 'qgw-manual' },
      el('strong', { text: 'Pay with Xaman on ' + CHAINS[r.fromChain].name }),
      el('p', { text: 'Switch Xaman to ' + CHAINS[r.fromChain].name + ' before scanning. Send exactly ' + p.amount.toLocaleString('en-US') + ' ' + (r.fromChain === 'xrpl' ? 'FUZZY' : 'BFUZZY') + ' and include the destination tag.' }),
      image,
      el('div', {}, link('Open payment in Xaman ↗', p.url)),
      el('div', {}, 'Vault: ', el('code', { text: p.vault || p.destination }), ' ', copyButton(p.destination)),
      el('div', {}, 'Destination tag: ', el('code', { text: String(p.destinationTag) }), ' ', copyButton(String(p.destinationTag))),
      note, hash,
      el('div', { class: 'qgw-actions' },
        button('Verify payment', () => { if (hash.value.trim()) finish(hash.value.trim()); }, 'qgw-btn primary'),
        button('Cancel', () => { finished = true; manualPoll++; panel('', el('div', { text: 'Xaman payment view closed. If you already paid, use Verify an existing transaction.' })); }, 'qgw-small'))));
    const started = Date.now();
    (async () => {
      while (generation === manualPoll && Date.now() - started < 15 * 60 * 1000) {
        await sleep(5000);
        if (generation !== manualPoll) return;
        try {
          const found = await api('/api/testnet/bridge-user-find', { intentId: p.intentId });
          if (generation !== manualPoll) return;
          if (found.found) { await finish(found.lockTxHash); return; }
        } catch (_) {}
      }
      if (generation === manualPoll) note.textContent = 'Automatic checking stopped. Paste your transaction hash to verify the payment.';
    })();
  }

  async function trustline() {
    if (busy) return;
    try {
      const r = currentRoute();
      let chain = r.toChain;
      const xr = state.connections.xrpl;
      // Prefer the receiving chain; for EVM/Solana destinations, set up the XRPL origin.
      if (!['xrpl', 'xahau', 'stellar'].includes(chain)) chain = r.fromChain;
      if (!['xrpl', 'xahau', 'stellar'].includes(chain)) chain = 'xrpl';
      if (chain === 'xrpl' && !xr) { openModal('xrpl'); return; }
      const c = state.connections[chain];
      if (!c) { openModal(chain); return; }
      busy = true;
      status('Preparing ' + CHAINS[chain].name + ' trustline…');
      await guard(chain);
      const p = await api('/api/testnet/bridge-user-trustline', { chain, address: c.address, wallet: c.wallet });
      if (c.wallet === 'xaman') {
        panel('', el('div', { class: 'qgw-manual' },
          el('strong', { text: 'Add trustline in Xaman on ' + CHAINS[chain].name }),
          await qr(p.url), link('Open trustline in Xaman ↗', p.url),
          el('div', {}, 'Issuer: ', el('code', { text: p.transaction.LimitAmount.issuer }), ' ', copyButton(p.transaction.LimitAmount.issuer))));
        return;
      }
      let h;
      if (chain === 'stellar') h = await sendStellar(p, c.address);
      else {
        const cfg = await getConfig();
        const l = p.transaction?.LimitAmount;
        if (p.transaction?.TransactionType !== 'TrustSet' || l?.currency !== cfg[chain].currency || l?.issuer !== cfg[chain].issuer)
          throw new Error('Prepared trustline does not match the requested token.');
        h = await sendLedger(chain, p.transaction);
      }
      panel('ok', el('div', {}, 'Trustline transaction submitted: ', link(short(h), explorer(chain, h))),
        el('div', { text: 'Wait a few seconds for validation before continuing.' }));
    } catch (e) { showError(e); }
    finally { busy = false; render(); }
  }

  async function createSolanaTokenAccount() {
    if (busy) return;
    const c = state.connections.solana;
    if (!c) { openModal('solana'); return; }
    try {
      busy = true;
      status('Preparing your Solana Devnet BFUZZY token account…');
      await guard('solana');
      await loadScript('/wallet-vendor/solana-web3.js');
      const mint = '2GqcLALrGyev1pjAEXxnkkPkW5s2BpvvLT1927t4oS8b';
      const tokenProgram = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
      const associatedProgram = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
      const web3 = window.solanaWeb3;
      const owner = new web3.PublicKey(c.address);
      const [expectedAta] = web3.PublicKey.findProgramAddressSync(
        [owner.toBytes(), new web3.PublicKey(tokenProgram).toBytes(), new web3.PublicKey(mint).toBytes()],
        new web3.PublicKey(associatedProgram));
      const prepared = await api('/api/testnet/bridge-user-trustline', { chain: 'solana', address: c.address, wallet: c.wallet });
      if (prepared.mint !== mint || prepared.ata !== expectedAta.toString())
        throw new Error('Prepared Solana token account does not match your wallet.');
      if (prepared.exists) {
        panel('ok', el('div', { text: 'Your Phantom wallet already has a BFUZZY token account on Solana Devnet.' }));
        return;
      }
      const tx = web3.Transaction.from(decodeBase64(prepared.serialized));
      const ix = tx.instructions;
      const expectedKeys = [c.address, expectedAta.toString(), c.address, mint, '11111111111111111111111111111111', tokenProgram];
      if (tx.feePayer?.toString() !== c.address || ix.length !== 1 ||
          ix[0].programId.toString() !== associatedProgram ||
          ix[0].keys.length !== expectedKeys.length ||
          ix[0].keys.some((k, i) => k.pubkey.toString() !== expectedKeys[i]) ||
          ix[0].data.length !== 1 || ix[0].data[0] !== 1)
        throw new Error('Prepared Solana token account transaction does not match your request.');
      const p = phantom();
      checkPhantom(p, c.address);
      status('Approve creating your BFUZZY token account in Phantom. You pay approximately 0.00204 Devnet SOL…');
      const sent = await p.signAndSendTransaction(tx);
      const hash = typeof sent === 'string' ? sent : sent?.signature;
      if (!hash) throw new Error('Phantom did not return a transaction signature.');
      const conn = new web3.Connection('https://api.devnet.solana.com', 'confirmed');
      if (await conn.getGenesisHash() !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
        throw new Error('Solana RPC is not Devnet.');
      let confirmed = false;
      for (let i = 0; i < 30; i++) {
        const result = await conn.getSignatureStatuses([hash]);
        const st = result?.value?.[0];
        if (st?.err) throw new Error('Creating the BFUZZY token account failed on Solana Devnet.');
        if (st && ['confirmed', 'finalized'].includes(st.confirmationStatus)) { confirmed = true; break; }
        await sleep(1000);
      }
      panel(confirmed ? 'ok' : 'warn',
        el('div', {}, confirmed ? 'BFUZZY token account created: ' : 'Token account transaction submitted; wait for confirmation: ',
          link(short(hash), explorer('solana', hash))));
    } catch (e) { showError(e); }
    finally { busy = false; render(); }
  }

  async function faucet() {
    if (busy) return;
    const c = state.connections.xrpl;
    if (!c) { openModal('xrpl'); return; }
    try {
      busy = true;
      status('Requesting 10,000 XRPL Testnet FUZZY…');
      await guard('xrpl');
      const d = await api('/api/testnet/faucet-fuzzy', { address: c.address });
      panel('ok', el('strong', { text: '✓ Received 10,000 testnet FUZZY' }),
        el('div', {}, link(short(d.txHash), d.explorerUrl)));
    } catch (e) {
      if (e.reason === 'trustline_required') {
        panel('warn', el('div', { text: 'Your XRPL Testnet wallet needs a FUZZY trustline first.' }),
          button('Add FUZZY trustline', async () => {
            // Set the receiving side to XRPL so the trustline helper targets XRPL.
            const r = currentRoute();
            if (r.toChain !== 'xrpl') {
              const spoke = r.fromChain === 'xrpl' ? r.toChain : r.fromChain;
              $('origin-select').value = CHAINS[spoke]?.ui || 'solana';
              $('dest-select').value = 'xrpl';
              $('origin-select').dispatchEvent(new Event('change', { bubbles: true }));
              $('dest-select').dispatchEvent(new Event('change', { bubbles: true }));
            }
            await trustline();
          }, 'qgw-small'));
      } else showError(e);
    } finally { busy = false; render(); }
  }

  if (mainButton) {
    mainButton.addEventListener('click', e => {
      if (state.mode !== 'external') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      execute();
    }, true);
    new MutationObserver(() => {
      if (state.mode === 'external') updateMainLabel();
    }).observe(mainButton, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });

    let lastRoute = '';
    function routeChanged() {
      const r = currentRoute();
      const key = r.fromChain + '>' + r.toChain;
      if (key !== lastRoute) {
        lastRoute = key;
        if (recipientInput) { delete recipientInput.dataset.manual; }
      }
      if (state.mode === 'external') {
        const open = !modal.hidden;
        if (open) return;
        render();
      }
    }
    for (const id of ['origin-select', 'dest-select']) $(id)?.addEventListener('change', () => setTimeout(routeChanged, 0));
    document.addEventListener('click', () => setTimeout(routeChanged, 80));
    const p = load(PENDING, null);
    if (p && state.mode === 'external') showError(new Error('A previous transaction is awaiting verification.'));
  }

  window.addEventListener('storage', e => {
    if (e.key === STORE) {
      state = load(STORE, { connections: {}, active: null, mode: 'demo' });
      render();
    }
  });
  if (window.QGTrade && mainButton) {
    tradeUI = window.QGTrade.init({
      window, el, button, link, $, get state() { return state; }, controls, EVM, equal, load, store, api, getSession, getConfig,
      loadScript, short, walletName, openModal, guard, switchEvm, sendLedger, sendStellar,
      phantom, checkPhantom, freighterSign, explorer, qr, copyButton, decodeBase64, toHex, sleep,
      isBusy: () => busy,
      setBusy: value => { busy = value; render(); }
    });
    document.querySelectorAll('[data-planet]').forEach(card => card.addEventListener('click', () => {
      if (tradeUI && !busy) tradeUI.selectTab('bridge');
    }));
  }
  attachEvm();
  attachPhantom();
  render();

  // Recheck restored extension connections without prompting for new accounts.
  (async () => {
    await sleep(800);
    attachEvm(); attachPhantom();
    for (const c of Object.values(state.connections)) {
      try {
        if (EVM[c.chain]) {
          const p = ethereum();
          if (!p) { removeConnection(c.chain); continue; }
          const [id, accounts] = await Promise.all([p.request({ method: 'eth_chainId' }), p.request({ method: 'eth_accounts' })]);
          if (Number(id) !== Number(EVM[c.chain].chainId) || !equal(c.chain, accounts?.[0], c.address)) removeConnection(c.chain);
        } else if (c.chain === 'stellar') await freighterNetwork();
        else if (c.wallet === 'crossmark') checkCrossmark(await crossNetwork(), c.chain);
        else if (c.wallet === 'gemwallet') await gemNetwork(c.chain);
        else if (c.chain === 'solana') {
          const p = phantom();
          if (!p || !p.isConnected || p.publicKey?.toString() !== c.address) removeConnection(c.chain);
          else checkPhantom(p, c.address, true);
        }
      } catch (_) { removeConnection(c.chain); }
    }
  })();
})();
