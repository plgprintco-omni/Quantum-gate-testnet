(function () {
  'use strict';
  const NATIVE = [
    ['xrpl', 'XRP', 'XRPL Testnet', 6, 6],
    ['solana', 'SOL', 'Solana Devnet', 9, 9],
    ['xahau', 'XAH', 'Xahau Testnet', 6, 6],
    ['stellar', 'XLM', 'Stellar Testnet', 7, 7],
    ['base_sepolia', 'ETH', 'Base Sepolia', 18, 18],
    ['bnb_testnet', 'tBNB', 'BNB Smart Chain Testnet', 18, 18],
    ['hedera_testnet', 'HBAR', 'Hedera Testnet', 18, 8],
    ['midnight_testnet', 'tNIGHT', 'Midnight Preprod', 0, 0]
  ];
  const BUY_DEFAULT = { xrpl:'0.1', solana:'0.0001', xahau:'0.1', stellar:'0.1', base_sepolia:'0.00001', bnb_testnet:'0.000001', hedera_testnet:'0.01' };
  const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
  const TOKEN2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
  const ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
  const SYSTEM = '11111111111111111111111111111111';
  const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

  function encodeErc20Transfer(to, amountRaw) {
    if (typeof to !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(to) || /^0x0{40}$/i.test(to)) throw new Error('Invalid EVM recipient address.');
    const n = BigInt(amountRaw);
    if (n <= 0n || n >= (1n << 256n)) throw new Error('Invalid token amount.');
    return '0xa9059cbb' + BigInt(to).toString(16).padStart(64, '0') + n.toString(16).padStart(64, '0');
  }
  function parse(value, decimals) {
    const s = String(value).trim();
    if (!/^(0|[1-9]\d*)(\.\d+)?$/.test(s)) throw new Error('Enter a positive decimal amount.');
    const [w, f = ''] = s.split('.');
    if (f.length > decimals) throw new Error('This asset supports at most ' + decimals + ' decimal places.');
    const n = BigInt(w) * 10n ** BigInt(decimals) + BigInt(f.padEnd(decimals, '0') || '0');
    if (n <= 0n) throw new Error('Enter a positive amount.');
    return n;
  }
  function format(n, decimals) {
    const s = BigInt(n).toString().padStart(decimals + 1, '0');
    if (!decimals) return s;
    const w = s.slice(0, -decimals), f = s.slice(-decimals).replace(/0+$/, '');
    return w + (f ? '.' + f : '');
  }
  function display(v) {
    if (v === undefined || v === null) return '—';
    const s = String(v);
    const [w, f] = s.split('.');
    try { return BigInt(w).toLocaleString('en-US') + (f ? '.' + f : ''); } catch (_) { return s; }
  }
  function decode58(s, alphabet) {
    let n = 0n;
    for (const c of s) {
      const i = alphabet.indexOf(c);
      if (i < 0) throw new Error('Invalid address.');
      n = n * 58n + BigInt(i);
    }
    let h = n.toString(16);
    if (h.length % 2) h = '0' + h;
    const bytes = n === 0n ? [] : Array.from(h.match(/../g), x => parseInt(x, 16));
    for (const c of s) { if (c === alphabet[0]) bytes.unshift(0); else break; }
    return Uint8Array.from(bytes);
  }
  async function validAddress(chain, a) {
    if (typeof a !== 'string' || !a) return false;
    try {
      if (['base_sepolia','bnb_testnet','hedera_testnet'].includes(chain))
        return /^0x[0-9a-fA-F]{40}$/.test(a) && !/^0x0{40}$/i.test(a);
      if (chain === 'solana')
        return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a) && decode58(a, '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz').length === 32;
      if (chain === 'xrpl' || chain === 'xahau') {
        if (!/^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(a)) return false;
        const b = decode58(a, 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz');
        if (b.length !== 25 || b[0] !== 0) return false;
        const h1 = await crypto.subtle.digest('SHA-256', b.slice(0, 21));
        const h2 = new Uint8Array(await crypto.subtle.digest('SHA-256', h1));
        return [0,1,2,3].every(i => b[21+i] === h2[i]);
      }
      if (chain === 'stellar') {
        if (!/^G[A-Z2-7]{55}$/.test(a)) return false;
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        let bits = 0, value = 0;
        const out = [];
        for (const c of a) {
          value = (value << 5) | alphabet.indexOf(c); bits += 5;
          if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
        }
        if (out.length !== 35 || out[0] !== 48) return false;
        let crc = 0;
        for (const b of out.slice(0, 33)) {
          crc ^= b << 8;
          for (let i=0;i<8;i++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
        return out[33] === (crc & 255) && out[34] === (crc >>> 8);
      }
    } catch (_) {}
    return false;
  }

  window.QGTrade = { encodeErc20Transfer, validAddress, parse, format, init };
  function init(w) {
    const { el, button, link, $ } = w;
    // Wallet state is read through w so restored browser state stays current.
    const main = $('leap-submit-btn');
    if (!main || !w.controls) return;
    const card = w.controls.parentElement;
    const STORE = 'qg-trade-pending-v1';
    let tab = 'bridge';
    let quote = null, quoteSeq = 0, timer = null, pollGeneration = 0;
    let walletSignature = '';
    const forms = {
      buy: { chain:'', amount:'', address:'', source:'' },
      sell: { chain:'', amount:'100', address:'', source:'' },
      transfer: { chain:'xrpl', amount:'10', recipient:'', asset:'fuzzy', token:'', issuer:'', currency:'' }
    };
    const meta = c => NATIVE.find(x => x[0] === c);
    const tokenName = c => c === 'xrpl' ? 'FUZZY' : 'BFUZZY';
    const isEvm = c => !!w.EVM[c];
    const eq = w.equal;

    const tabs = el('div', { class:'qgt-tabs', role:'tablist', 'aria-label':'Quantum Gate actions', id:'qgt-tabs' });
    const bridge = el('div', { id:'qgt-panel-bridge', role:'tabpanel', 'aria-labelledby':'qgt-tab-bridge' });
    let node = w.controls.nextSibling;
    while (node) { const next = node.nextSibling; bridge.append(node); node = next; }
    const trade = el('div', { id:'qgt-panel-trade', class:'qgt-panel', role:'tabpanel', hidden:true });
    card.prepend(tabs);
    card.append(bridge, trade);

    for (const [id, label] of [['bridge','Bridge'],['buy','Buy'],['sell','Sell'],['transfer','Transfer']]) {
      const b = el('button', { type:'button', id:'qgt-tab-'+id, role:'tab', class:'qgt-tab',
        'aria-controls': id === 'bridge' ? 'qgt-panel-bridge' : 'qgt-panel-trade',
        'aria-selected':String(id === tab), tabindex:id === tab ? '0':'0', text:label,
        onclick:() => selectTab(id) });
      b.tabIndex = id === tab ? 0 : -1;
      tabs.append(b);
    }
    tabs.addEventListener('keydown', e => {
      const ids = ['bridge','buy','sell','transfer'];
      let i = ids.indexOf(tab);
      if (e.key === 'ArrowRight') i = (i+1)%4;
      else if (e.key === 'ArrowLeft') i = (i+3)%4;
      else if (e.key === 'Home') i=0;
      else if (e.key === 'End') i=3;
      else return;
      e.preventDefault(); selectTab(ids[i]); $('qgt-tab-'+ids[i]).focus();
    });

    let output, poolBox, receiveBox, walletBox, action, customBox, selector;
    const outputs = {};
    function currentOutput() { return outputs[tab]; }
    function show(kind, ...children) {
      const target = currentOutput();
      if (target) { target.className = 'qgt-result ' + (kind || ''); target.hidden = false; target.replaceChildren(...children.flat().filter(Boolean)); }
      return target;
    }
    function txRow(label, chain, hash) {
      return el('div', { class:'qgt-tx' }, el('span', { text:label }), link(hash, w.explorer(chain, hash)));
    }
    function showError(e) {
      const children = [el('strong', { text:e?.code === 4001 ? 'Request rejected in your wallet.' : (e?.message || String(e)) })];
      if (e?.reason === 'solana_ata_required') children.push(el('div', { class:'qgw-actions' }, button('Create BFUZZY Token Account in Phantom', createAta, 'qgw-small')));
      const p = w.load(STORE, null);
      if (p && (tab === 'buy' || tab === 'sell')) {
        children.push(txRow('Payment transaction', p.chain, p.txHash));
        children.push(el('div', { class:'qgw-actions' },
          button('Retry verification', retry, 'qgw-small'),
          button('Clear saved transaction', () => {
            if (w.isBusy()) return;
            if (window.confirm('Only clear this if you do not need to recover this payment. Clear the saved transaction?')) {
              w.store(STORE, null); show('', el('div', { text:'Saved transaction cleared.' }));
            }
          }, 'qgw-small')));
      }
      show('err', children);
    }

    async function api(path, body) {
      if (body === undefined) return w.api(path);
      const send = async force => fetch(path, {
        method:'POST', credentials:'same-origin',
        headers:{ 'Content-Type':'application/json', 'X-QG-Session':await w.getSession(force), 'X-QG-Chain':body.chain },
        body:JSON.stringify(body)
      });
      let r = await send(false);
      if (r.status === 403) {
        let d = {}; try { d = await r.clone().json(); } catch (_) {}
        if (d.reason === 'invalid_session') r = await send(true);
      }
      let d = {}; try { d = await r.json(); } catch (_) {}
      if (!r.ok || !d.ok) {
        const e = new Error(d.message || d.reason || ('HTTP ' + r.status));
        e.status = r.status; e.reason = d.reason; throw e;
      }
      return d;
    }

    function selectTab(id) {
      tab = id;
      for (const b of tabs.children) {
        const active = b.id === 'qgt-tab-' + id;
        b.setAttribute('aria-selected', String(active));
        b.tabIndex = active ? 0 : -1;
      }
      bridge.hidden = id !== 'bridge';
      trade.hidden = id === 'bridge';
      card.dataset.qgtTab = id;
      if (id !== 'bridge') {
        trade.setAttribute('aria-labelledby', 'qgt-tab-' + id);
        build();
      } else {
        clearTimeout(timer); quoteSeq++;
      }
      window.dispatchEvent(new CustomEvent('qg-console-tab', { detail:{ tab:id } }));
    }

    function field(label, input) {
      return el('div', { class:'qgt-field' }, el('label', { for:input.id, text:label }), input);
    }
    function input(id, value, attrs, oninput) {
      const n = el('input', { id, class:'qgw-input', type:'text', autocomplete:'off', spellcheck:'false', value, ...(attrs || {}) });
      n.addEventListener('input', () => oninput(n.value));
      return n;
    }

    const TRADE_LOGOS = {"FUZZY":"/assets/tokens/fuzzy.png","SEAL":"/assets/tokens/seal.png","FARM":"/assets/tokens/farm.png","DROP":"/assets/tokens/drop.png","ARMY":"/assets/tokens/army.png","PHOENIX":"/assets/tokens/phoenix.png","BEARCHAMP":"/assets/tokens/bearchamp.png","LHT":"/assets/tokens/lht.png","PROFIT":"/assets/tokens/profit.png","DEEPTIDE":"/assets/tokens/deeptide.png","XMEN":"/assets/tokens/xmen.png","XMEMES":"/assets/tokens/xmemes.jpg","BP":"/assets/tokens/bp.png","XRP":"/assets/tokens/xrp.png","SOL":"/assets/tokens/sol.png","XAH":"/assets/tokens/xah.png","XLM":"/assets/tokens/xlm.png","ETH":"/assets/tokens/eth.png","BNB":"/assets/tokens/bnb.png","HBAR":"/assets/tokens/hbar.png","NIGHT":"/assets/tokens/night.png"};
    const NATIVE_LOGO = {xrpl:'XRP',solana:'SOL',xahau:'XAH',stellar:'XLM',base_sepolia:'ETH',bnb_testnet:'BNB',hedera_testnet:'HBAR',midnight_testnet:'NIGHT'};
    function assetBadge(key, label) {
      const children=[];
      if(key && TRADE_LOGOS[key]) {
        children.push(el('img',{class:'qg-token-logo'+(key==='XRP'?' qg-logo-light':'')+(key==='XMEMES'?' qg-logo-xmemes':'')+(key==='BP'?' qg-logo-bp':''),
          src:TRADE_LOGOS[key],width:'24',height:'24',alt:'',decoding:'async'}));
      }
      children.push(el('span',{text:label}));
      return el('span',{class:'qgt-asset-badge'},...children);
    }
    function addSwapLogos(f) {
      const native=NATIVE_LOGO[f.chain];
      const nativeName=meta(f.chain)[1];
      const token=tokenName(f.chain);
      const from=tab==='buy'?assetBadge(native,nativeName):assetBadge('FUZZY',token);
      const to=tab==='buy'?assetBadge('FUZZY',token):assetBadge(native,nativeName);
      trade.append(el('div',{id:'qgt-selected-logos',class:'qgt-selected-logos'},
        from,el('span',{class:'qgt-logo-arrow','aria-hidden':'true',text:'→'}),to));
    }
    function addTransferLogo(f) {
      let key=null,label='';
      if(f.asset==='native'){key=NATIVE_LOGO[f.chain];label=meta(f.chain)[1];}
      else if(f.asset==='fuzzy'){key='FUZZY';label=tokenName(f.chain);}
      else if(f.asset==='xmemes'){key='XMEMES';label=f.chain==='xrpl'?'XMEMES':'BXMEMES';}
      else if(f.asset==='bp'){key='BP';label=f.chain==='solana'?'BP':'BBP';}
      else if(f.asset==='listed' && f.listedToken){key=f.listedToken;label=carriedSymbol(f.listedToken,f.chain);}
      else {label='Custom token';}
      trade.append(el('div',{id:'qgt-selected-logos',class:'qgt-selected-logos'},assetBadge(key,label)));
    }

    const SWAP_CHAIN_NAMES={xrpl:'XRPL',solana:'Solana',xahau:'Xahau',stellar:'Stellar',base_sepolia:'Base',bnb_testnet:'BNB Chain',hedera_testnet:'Hedera',midnight_testnet:'Midnight'};
    const SWAP_KNOWN={"rhCAT4hRdi2Y9puNdkpMzxrdKa5wkppR62":{"token":"FUZZY","chains":["xrpl"],"network":"mainnet","live":true},"r4pXXQzJ8soYSX4QKeeW4BzRQS1PCtVYLJ":{"token":"SEAL","chains":["xrpl"],"network":"mainnet","live":false},"rPrAEfVATUNDTJm9CUa8tYeD7oJrVdEGhU":{"token":"FARM","chains":["xrpl"],"network":"mainnet","live":false},"rszenFJoDdiGjyezQc8pME9KWDQH43Tswh":{"token":"DROP","chains":["xrpl"],"network":"mainnet","live":false},"rGG3wQ4kUzd7Jnmk1n5NWPZjjut62kCBfC":{"token":"ARMY","chains":["xrpl"],"network":"mainnet","live":false},"rDFXbW2ZZCG5WgPtqwNiA2xZokLMm9ivmN":{"token":"PHOENIX","chains":["xrpl"],"network":"mainnet","live":false},"rhYhn7s6z4HAfuJm7ehuSE7wxepRoUPwpi":{"token":"BEARCHAMP","chains":["xrpl"],"network":"mainnet","live":false},"rHashLabsu2H6hXDSunL8AcVDmTyE17Z35":{"token":"LHT","chains":["xrpl"],"network":"mainnet","live":false},"rJwLNwaBUh9a7ajk9FeeLAuA791wVe3oyg":{"token":"PROFIT","chains":["xrpl"],"network":"mainnet","live":false},"rnHDzEH4xyW6u4LbXqDoX1uk36v5ovhbFi":{"token":"DEEPTIDE","chains":["xrpl"],"network":"mainnet","live":false},"rMFL2KuFPMuiujdbVGbMzNNjj5QKyd6dZf":{"token":"XMEN","chains":["xrpl"],"network":"mainnet","live":false},"r4UPddYeGeZgDhSGPkooURsQtmGda4oYQW":{"token":"XMEMES","chains":["xrpl"],"network":"mainnet","live":false},"3B1ijcocM5EDga6XxQ7JLW7weocQPWWjuhBYG8Vepump":{"token":"BP","chains":["solana"],"network":"mainnet","live":false},"rGgQSeRX6B53E3tPpSKkEN9BVR52738nwG":{"token":"FUZZY","chains":["xrpl"],"network":"testnet","live":true},"2GqcLALrGyev1pjAEXxnkkPkW5s2BpvvLT1927t4oS8b":{"token":"FUZZY","chains":["solana"],"network":"testnet","live":true},"0x1981c39ff5c49953a47236c57dba1d18c4e4d4f3":{"token":"FUZZY","chains":["base_sepolia","bnb_testnet"],"network":"testnet","live":true},"0xafbcea9dd7809d83b628411ee2e927362dfc4d9b":{"token":"FUZZY","chains":["hedera_testnet"],"network":"testnet","live":true},"GCPE3BRJ2EUPYP4XSBKBLI7VFTJYYSUBZBI5UJWHANRRFSNFLLVBZEYB":{"token":"FUZZY","chains":["stellar"],"network":"testnet","live":true},"rJadUL7s8DKXCCWYyPYgoG3M3MqzqkvWHG":{"token":"FUZZY","chains":["xahau"],"network":"testnet","live":true}};
    const isSwap=side=>side==='buy'||side==='sell';

    function connectedSwapWallet() {
      const cs=w.state.connections || {};
      if(w.state.mode!=='external') return null;
      const active=cs[w.state.active];
      if(active && meta(active.chain || w.state.active)) return {chain:active.chain || w.state.active,wallet:active.wallet,address:active.address};
      for(const [chain,c] of Object.entries(cs)) if(c && meta(chain)) return {chain,wallet:c.wallet,address:c.address};
      return null;
    }
    function swapWalletSig() {
      const c=connectedSwapWallet();
      return c?[c.chain,c.wallet,c.address].join('|'):'';
    }
    function swapTradable(side,f) {
      if(!f || !meta(f.chain) || f.chain==='midnight_testnet') return false;
      if(isSwap(side) && f.source==='address') return !!(f.detected && f.detected.live && f.detected.chains.includes(f.chain));
      return true;
    }
    function setSwapChain(side,chain,source) {
      const f=forms[side];
      if(f.chain!==chain) f.amount=side==='buy'?(BUY_DEFAULT[chain] || ''):'100';
      f.chain=chain; f.source=source;
    }
    function resetSwap(side) {
      const f=forms[side];
      f.detectSeq=(f.detectSeq || 0)+1;
      f.chain=''; f.address=''; f.source=''; f.detected=null; f.detectError=''; f.checking=false;
      f.fromBridge=false;
      f.amount=side==='buy'?'':'100';
      f.walletSig=swapWalletSig();
      f.walletDismissed=true;
      if(outputs[side]) outputs[side].hidden=true;
    }
    function syncSwapWallet(side) {
      const f=forms[side], sig=swapWalletSig();
      if(f.walletSig===sig) return false;
      f.walletSig=sig;
      f.walletDismissed=false;
      const c=connectedSwapWallet();
      if(f.source==='address') {
        if(c && f.detected && !f.chain && f.detected.chains.includes(c.chain)) f.chain=c.chain;
        return true;
      }
      if(c) setSwapChain(side,c.chain,'wallet');
      else if(f.source==='wallet') { f.chain=''; f.source=''; f.amount=side==='buy'?'':'100'; }
      return true;
    }
    function lookupSwapAddress(a) {
      const key=/^0x/i.test(a)?a.toLowerCase():a;
      return Object.prototype.hasOwnProperty.call(SWAP_KNOWN,key)?SWAP_KNOWN[key]:null;
    }
    async function detectSwapAddress(a) {
      const known=lookupSwapAddress(a);
      if(known) return known;
      if(await validAddress('xrpl',a)) return {token:null,chains:['xrpl'],network:'custom',live:false};
      if(await validAddress('stellar',a)) return {token:null,chains:['stellar'],network:'custom',live:false};
      if(await validAddress('base_sepolia',a)) return {token:null,chains:['base_sepolia','bnb_testnet','hedera_testnet'],network:'custom',live:false};
      if(await validAddress('solana',a)) return {token:null,chains:['solana'],network:'custom',live:false};
      return null;
    }
    function detectedSwapLabel(f) {
      const x=f.detected;
      const chain=f.chain?SWAP_CHAIN_NAMES[f.chain]:'EVM';
      if(!x.token) return 'Detected: Custom '+(f.chain?chain:'EVM')+' token';
      let name=x.token;
      if(x.bridged) return 'Detected: '+chain+' · '+carriedSymbol(x.token,f.chain);
      if(x.token==='BP') name='Barking Puppy (BP)';
      else if(x.token==='XMEMES') name='XMEMES ($XMEME)';
      else if(x.token==='FUZZY') {
        if(x.network==='testnet') name=(f.chain==='xrpl'?'FUZZY':'BFUZZY')+' (testnet)';
        else name='FUZZY';
      }
      return 'Detected: '+chain+' · '+name;
    }
    function enterSwapAddress(side,value) {
      const f=forms[side];
      if(w.isBusy()) {
        const n=$('qgt-token-address'); if(n)n.value=f.address || '';
        return;
      }
      const previous=f.chain;
      const a=value.trim();
      if(!a) { resetSwap(side); build(); return; }
      const seq=(f.detectSeq || 0)+1;
      f.detectSeq=seq;
      f.address=value; f.source='address'; f.fromBridge=false; f.chain=''; f.detected=null; f.detectError=''; f.checking=true;
      clearTimeout(timer); quoteSeq++; quote=null;
      const apply=result=>{
        if(f.detectSeq!==seq) return;
        f.checking=false; f.detected=result;
        if(result) {
          const wallet=connectedSwapWallet();
          let chain='';
          if(result.chains.length===1) chain=result.chains[0];
          else if(wallet && result.chains.includes(wallet.chain)) chain=wallet.chain;
          else if(previous && result.chains.includes(previous)) chain=previous;
          f.chain=chain;
          f.amount=side==='buy'?(BUY_DEFAULT[chain] || ''):'100';
        } else {
          f.detectError='Enter a valid XRPL, Xahau, Solana, Stellar, or EVM token address.';
        }
        if(tab===side) build();
      };
      const known=lookupSwapAddress(a);
      if(known) { apply(known); return; }
      // Remove any previous swap controls immediately while the address is checked.
      if(tab===side) {
        const nodes=[...trade.children];
        const start=nodes.findIndex(n=>n.id==='qgt-swap-chain-field');
        if(start>=0) nodes.slice(start+1).forEach(n=>n.remove());
        if(selector) selector.value='';
        updateSwapClear(side);
      }
      detectSwapAddress(a).then(apply).catch(()=>apply(null));
    }
    function updateSwapClear(side) {
      const f=forms[side], clear=$('qgt-clear-swap');
      if(clear) {
        clear.hidden=!(f.address || f.chain || f.source);
        clear.disabled=w.isBusy();
      }
    }
    function renderSwapStart(side,f) {
      const address=input('qgt-token-address',f.address || '',{
        placeholder:'Paste token contract or issuer address…',
        autocapitalize:'off',autocorrect:'off','aria-label':'Token contract or issuer address'
      },v=>enterSwapAddress(side,v));
      address.dataset.side=side;
      address.readOnly=w.isBusy();
      const clear=button('×',()=>{
        if(w.isBusy())return;
        resetSwap(side);build();
        $('qgt-token-address')?.focus({preventScroll:true});
      },'qgt-clear-swap');
      clear.id='qgt-clear-swap';
      clear.setAttribute('aria-label','Clear address and reset');
      clear.title='Clear and reset';
      const addressField=el('div',{class:'qgt-field qgt-detect-field'},
        el('div',{class:'qgt-detect-label'},
          el('label',{for:'qgt-token-address',text:'Token contract or issuer address'}),
          el('span',{class:'qgt-testnet',text:'Testnet only'})),
        el('div',{class:'qgt-detect-input'},address,clear));
      trade.append(addressField);

      selector=el('select',{id:'qgt-chain',class:'qgw-input','aria-label':'Native chain asset'});
      selector.append(el('option',{value:'',text:'— Or pick a chain manually —'}));
      for(const [ch,symbol,name] of NATIVE)
        selector.append(el('option',{value:ch,text:symbol+' — '+name+(ch==='midnight_testnet'?' — Compact ZK pending':'')}));
      selector.value=f.chain || '';
      selector.disabled=w.isBusy();
      selector.addEventListener('change',()=>{
        if(w.isBusy()){selector.value=f.chain || '';return;}
        const chosen=selector.value;
        if(!chosen){resetSwap(side);build();return;}
        if(f.source==='address' && f.detected && f.detected.chains.length>1 && f.detected.chains.includes(chosen)) {
          setSwapChain(side,chosen,'address');
        } else {
          f.detectSeq=(f.detectSeq || 0)+1;
          f.address='';f.detected=null;f.detectError='';f.checking=false;f.fromBridge=false;
          setSwapChain(side,chosen,'manual');
        }
        build();
      });
      const chainField=field('Chain (optional)',selector);
      chainField.id='qgt-swap-chain-field';
      chainField.classList.add('qgt-secondary-chain');
      trade.append(chainField);
      updateSwapClear(side);

      const wallet=connectedSwapWallet();
      if(wallet && !f.walletDismissed) {
        const badge=el('div',{id:'qgt-wallet-detected',class:'qgt-wallet-detected',role:'status'},
          el('img',{class:'qg-token-logo'+(wallet.chain==='xrpl'?' qg-logo-light':''),src:TRADE_LOGOS[NATIVE_LOGO[wallet.chain]],width:'20',height:'20',alt:''}),
          el('span',{text:'Connected wallet detected: '+w.walletName(wallet.wallet)+' · '+SWAP_CHAIN_NAMES[wallet.chain]}));
        trade.append(badge);
      }

      if(f.source==='address') {
        if(f.detectError) {
          trade.append(el('div',{id:'qgt-detect-error',class:'qgt-error',role:'status',text:f.detectError}));
          return false;
        }
        if(!f.detected) return false;
        const x=f.detected;
        const logo=x.token || (f.chain?NATIVE_LOGO[f.chain]:null);
        const card=el('div',{id:'qgt-detected',class:'qgt-detected','aria-live':'polite'});
        if(logo) card.append(el('img',{class:'qg-token-logo'+(logo==='XRP'?' qg-logo-light':'')+(logo==='XMEMES'?' qg-logo-xmemes':'')+(logo==='BP'?' qg-logo-bp':''),
          src:TRADE_LOGOS[logo],width:'36',height:'36',alt:''}));
        const details=el('div',{class:'qgt-detected-details'},
          el('strong',{text:detectedSwapLabel(f)}),
          el('code',{text:f.address.trim()}));
        card.append(details);
        trade.append(card);

        if(x.chains.length>1) {
          const picker=el('div',{id:'qgt-evm-picker',class:'qgt-evm-picker',role:'group','aria-label':'Choose EVM chain'});
          picker.append(el('span',{class:'qgw-muted',text:f.chain?'EVM chain':'Choose which EVM chain this address is on:'}));
          const choices=el('div',{class:'qgt-evm-choices'});
          for(const ch of x.chains) {
            const b=button('',()=>{
              if(w.isBusy())return;
              setSwapChain(side,ch,'address');build();
            },'qgt-evm-choice'+(f.chain===ch?' active':''));
            b.dataset.chain=ch;
            b.setAttribute('aria-pressed',String(f.chain===ch));
            b.append(el('img',{class:'qg-token-logo',src:TRADE_LOGOS[NATIVE_LOGO[ch]],width:'20',height:'20',alt:''}),
              el('span',{text:SWAP_CHAIN_NAMES[ch]}));
            b.disabled=w.isBusy();
            choices.append(b);
          }
          picker.append(choices);trade.append(picker);
        }
        if(!x.live) {
          const name=x.token==='BP'?(x.bridged?'BBP':'Barking Puppy (BP)'):x.token?(x.bridged?carriedSymbol(x.token,f.chain):x.token):'this custom token';
          if(x.token && f.chain) {
            const native=assetBadge(NATIVE_LOGO[f.chain],meta(f.chain)[1]);
            const token=assetBadge(x.token,carriedSymbol(x.token,f.chain));
            trade.append(el('div',{id:'qgt-selected-logos',class:'qgt-selected-logos'},
              side==='buy'?native:token,
              el('span',{class:'qgt-logo-arrow','aria-hidden':'true',text:'→'}),
              side==='buy'?token:native));
          }
          trade.append(el('div',{id:'qgt-detect-notice',class:'qgt-notice',text:
            (x.token?'Live testnet pool liquidity isn’t deployed for '+name+' yet.':'No live testnet pool liquidity is available for this custom token.')+
            ' Buying and selling are unavailable for this address.'+
            (x.token?'':' This address has not been verified as a token.')}));
          return false;
        }
        if(!f.chain) return false;
        if(x.network==='mainnet') {
          trade.append(el('div',{class:'qgw-muted',text:'This is the mainnet FUZZY issuer. The live pool below uses the separate XRPL Testnet FUZZY asset.'}));
        }
      }

      if(!f.chain) {
        const pending=w.load(STORE,null);
        if(pending && pending.side===side && meta(pending.chain)) {
          trade.append(el('div',{class:'qgt-notice'},
            el('div',{text:'You have a testnet swap payment awaiting verification on '+meta(pending.chain)[2]+'.'}),
            button('Open pending swap',()=>{
              if(w.isBusy())return;
              setSwapChain(side,pending.chain,'manual');build();
              showError(new Error('A previous transaction is awaiting verification.'));
            },'qgw-small')));
        }
        return false;
      }
      return true;
    }

    function renderBuild() {
      clearTimeout(timer); quoteSeq++; quote = null;
      const f = forms[tab];
      trade.replaceChildren();
      const isTransfer = tab === 'transfer';
      if (isTransfer) {
        trade.append(el('div', { class:'qgt-heading' },
          el('strong', { text:isTransfer ? 'Send on the same chain' : tab === 'buy' ? 'Buy with a native chain asset' : 'Sell for a native chain asset' }),
          el('span', { class:'qgt-testnet', text:'Testnet only' })));
  
        selector = el('select', { id:'qgt-chain', class:'qgw-input', 'aria-label':isTransfer ? 'Transfer chain' : 'Native chain asset' });
        for (const [c, symbol, name] of NATIVE) {
          const label = isTransfer ? name + (c === 'midnight_testnet' ? ' — Compact ZK pending' : '') :
            symbol + ' — ' + name + (c === 'midnight_testnet' ? ' — Compact ZK pending' : '');
          selector.append(el('option', { value:c, text:label }));
        }
        selector.value = f.chain;
        selector.addEventListener('change', () => {
          if (w.isBusy()) { selector.value = f.chain; return; }
          f.chain = selector.value;
          if (tab === 'buy') f.amount = BUY_DEFAULT[f.chain] || '';
          if (tab === 'transfer') {
          f.token=''; f.issuer=''; f.currency='';
          if(f.asset==='listed' && f.listedToken && f.chain==='xrpl'){f.issuer=f.listedIssuer;f.currency=f.listedToken;}
        }
          build();
        });
        trade.append(field(isTransfer ? 'Chain' : 'Native chain asset', selector));
        if (!isTransfer) addSwapLogos(f);
      } else {
        if (!renderSwapStart(tab, f)) return;
        addSwapLogos(f);
      }

      if (f.chain === 'midnight_testnet') {
        if(isTransfer && window.userPickedToken && f.bridgePickSeq) {
          if(f.asset==='native') trade.append(el('div',{id:'qgt-selected-logos',class:'qgt-selected-logos'},assetBadge('NIGHT','NIGHT')));
          else addTransferLogo(f);
        }
        trade.append(el('div', { class:'qgt-notice', text:'Midnight Preprod is funded (5,000 tNIGHT). Compact ZK pending — ' + (isTransfer ? 'transfers' : 'buying and selling') + ' are not available on Midnight yet.' }));
        return;
      }

      if (isTransfer) {
        const asset = el('select', { id:'qgt-asset', class:'qgw-input' },
          el('option', { value:'fuzzy', text:tokenName(f.chain) }),
          el('option', { value:'native', text:meta(f.chain)[1] + ' — native coin' }),
          el('option', { value:'xmemes', text:f.chain === 'xrpl' ? 'XMEMES — $XMEME' : 'BXMEMES' }),
          el('option', { value:'bp', text:f.chain === 'solana' ? 'BP — Barking Puppy' : 'BBP — Bridged Barking Puppy' }),
          el('option', { value:'custom', text:'Custom token' }));
        if(f.listedToken) asset.insertBefore(el('option',{value:'listed',text:carriedSymbol(f.listedToken,f.chain)}),asset.querySelector('option[value="custom"]'));
        asset.value = f.asset;
        asset.addEventListener('change', () => {
          if (w.isBusy()) { asset.value=f.asset; return; }
          f.asset=asset.value; build();
        });
        trade.append(field('Asset to send', asset));
        addTransferLogo(f);
        if (f.asset === 'xmemes') {
          trade.append(el('div', { id:'qgt-xmemes-notice', class:'qgt-notice',
            text:f.chain === 'xrpl'
              ? 'XMEMES ($XMEME) · XRPL issuer r4UPddYeGeZgDhSGPkooURsQtmGda4oYQW. Transfers require your own XRPL Testnet wallet holding this testnet asset.'
              : 'BXMEMES is not available for transfers on this testnet chain because no BXMEMES token has been deployed here.' }));
        }
        if (f.asset === 'bp') {
          trade.append(el('div', { id:'qgt-bp-notice', class:'qgt-notice',
            text:f.chain === 'solana'
              ? 'Barking Puppy (BP) · Solana Origin · Token-2022 mint 3B1ijcocM5EDga6XxQ7JLW7weocQPWWjuhBYG8Vepump (6 decimals). This mint is on Solana mainnet and is not deployed on Solana Devnet, so testnet transfers are unavailable.'
              : 'BBP is the bridged form of Barking Puppy (BP), native to Solana. BBP is not available for transfers on this testnet chain because no BBP token has been deployed here.' }));
        }
        if (f.asset === 'listed' && f.listedToken) {
          const symbol=carriedSymbol(f.listedToken,f.chain);
          trade.append(el('div',{id:'qgt-listed-transfer-notice',class:'qgt-notice',text:
            f.chain==='xrpl'
              ? symbol+' · XRPL issuer '+f.listedIssuer+'. This is the listed mainnet token issuer. A transfer requires your own XRPL Testnet wallet holding this token on XRPL Testnet.'
              : symbol+' is not available for transfers on '+meta(f.chain)[2]+' because no '+symbol+' testnet token is configured here.'}));
        }
        if (f.asset === 'custom') {
          customBox = el('div', { class:'qgt-custom' });
          if (isEvm(f.chain) || f.chain === 'solana') {
            customBox.append(field(isEvm(f.chain) ? 'ERC-20 token contract' : 'SPL token mint',
              input('qgt-custom-token', f.token, { placeholder:isEvm(f.chain) ? '0x…' : 'Solana Devnet mint address' }, v => f.token=v)));
          } else {
            customBox.append(
              field(f.chain === 'stellar' ? 'Stellar asset code' : 'Currency code',
                input('qgt-custom-currency', f.currency, { placeholder:f.chain === 'stellar' ? 'e.g. USDC' : 'e.g. USD' }, v => f.currency=v)),
              field('Token issuer', input('qgt-custom-issuer', f.issuer, { placeholder:f.chain === 'stellar' ? 'G…' : 'r…' }, v => f.issuer=v)));
          }
          customBox.append(el('div', { class:'qgt-notice', text:'Unverified custom token. Check the contract, mint, or issuer before sending. Some token issuers can freeze or claw back tokens.' }));
          trade.append(customBox);
        }
        trade.append(field('Recipient Address', input('qgt-recipient', f.recipient, {
          placeholder:isEvm(f.chain) ? '0x…' : f.chain === 'solana' ? 'Solana address' : f.chain === 'stellar' ? 'G…' : 'r…'
        }, v => { f.recipient=v; validateRecipient(false); })));
        const recipientError = el('div', { id:'qgt-recipient-error', class:'qgt-error', 'aria-live':'polite' });
        trade.append(recipientError);
      }

      const amount = input('qgt-amount', f.amount, { inputmode:'decimal', 'aria-label':'Amount' }, v => {
        f.amount=v; if (!isTransfer) scheduleQuote();
      });
      let unit;
      if (isTransfer) unit = f.asset === 'native' ? meta(f.chain)[1] : f.asset === 'fuzzy' ? tokenName(f.chain) : f.asset === 'xmemes' ? (f.chain === 'xrpl' ? 'XMEMES' : 'BXMEMES') : f.asset === 'bp' ? (f.chain === 'solana' ? 'BP' : 'BBP') : f.asset === 'listed' && f.listedToken ? carriedSymbol(f.listedToken,f.chain) : 'custom token';
      else unit = tab === 'buy' ? meta(f.chain)[1] : tokenName(f.chain);
      const amountField = field(isTransfer ? 'Amount' : tab === 'buy' ? 'You pay' : 'You sell', amount);
      amountField.classList.add('qgt-amount');
      amountField.append(el('span', { class:'qgt-unit', text:unit }));
      trade.append(amountField);

      if (!isTransfer) {
        receiveBox = el('div', { class:'qgt-receive', 'aria-live':'polite' });
        poolBox = el('div', { class:'qgt-pool' });
        trade.append(receiveBox, poolBox);
      }
      walletBox = el('div', { class:'qgt-wallet' });
      action = button('', submit, 'qgw-btn primary qgt-submit');
      action.id = 'qgt-submit';
      trade.append(walletBox, action);
      if (!outputs[tab]) outputs[tab] = el('div', { class:'qgt-result', role:'status', 'aria-live':'polite', hidden:true });
      output = outputs[tab];
      trade.append(output);

      if (!isTransfer) {
        const recoveryChain = f.chain;
        const hash = el('input', { class:'qgw-input', placeholder:'Payment transaction hash', 'aria-label':'Existing swap payment transaction hash', autocomplete:'off' });
        const intent = el('input', { class:'qgw-input', placeholder:'Swap request ID', 'aria-label':'Swap request ID', autocomplete:'off' });
        const last = w.load('qg-trade-last-intent-v1', null);
        if (last && last.chain === recoveryChain) intent.value=last.intentId;
        trade.append(el('details', { class:'qgw-recovery' },
          el('summary', { text:'Verify an existing swap payment' }),
          el('p', { class:'qgw-muted', text:'If you already paid, verify that payment here. Do not send a second payment.' }),
          hash, intent,
          button('Verify swap payment', async () => {
            if (w.isBusy()) return;
            try {
              if (!hash.value.trim() || !intent.value.trim()) throw new Error('Enter the payment transaction hash and swap request ID.');
              const p={ chain:recoveryChain, side:tab, intentId:intent.value.trim(), txHash:hash.value.trim() };
              w.store(STORE,p);
              await locked(() => settle(p));
            } catch(e) { showError(e); }
          }, 'qgw-small')));
      }
      updateWallet(true);
      if (!isTransfer) scheduleQuote(0);
    }

    const BRIDGE_TRADE_CHAINS={xrpl:'xrpl',solana:'solana',sol:'solana',xahau:'xahau',midnight:'midnight_testnet',base:'base_sepolia',bnb:'bnb_testnet',stellar:'stellar',hedera:'hedera_testnet'};
    function carriedSymbol(token,chain) {
      if(token==='NIGHT')return 'NIGHT';
      const native=token==='BP'?'solana':'xrpl';
      return chain===native?token:'B'+token;
    }
    function syncBridgePick(side) {
      const pick=window.userPickedToken, f=forms[side];
      if(!pick || f.bridgePickSeq===pick.sequence) return;
      f.bridgePickSeq=pick.sequence;
      const chain=BRIDGE_TRADE_CHAINS[pick.origin] || (pick.id==='BP'?'solana':pick.id==='NIGHT'?'midnight_testnet':'xrpl');

      if(side==='transfer') {
        f.chain=chain;
        f.token='';f.issuer='';f.currency='';
        f.listedToken=null;
        if(pick.id==='FUZZY') f.asset='fuzzy';
        else if(pick.id==='XMEMES') f.asset='xmemes';
        else if(pick.id==='BP') f.asset='bp';
        else if(pick.id==='NIGHT') { f.asset='native'; }
        else if(TRADE_LOGOS[pick.id]) {
          f.asset='listed';
          f.listedToken=pick.id;
          f.listedIssuer=pick.address;
          if(chain==='xrpl'){f.issuer=pick.address;f.currency=pick.id;}
        }
        return;
      }

      // Preserve an address the user entered directly in this Buy or Sell tab.
      if(f.source==='address' && f.address && !f.fromBridge) return;
      if(pick.id==='NIGHT') {
        f.detectSeq=(f.detectSeq || 0)+1;
        f.address='';f.detected=null;f.detectError='';f.checking=false;
        setSwapChain(side,'midnight_testnet','manual');
        f.fromBridge=true;
        return;
      }
      const detected=lookupSwapAddress(pick.address);
      if(!detected || detected.token!==pick.id) return;
      let address=pick.address, result=detected;
      if(!detected.chains.includes(chain)) {
        if(pick.id==='FUZZY' && chain!=='midnight_testnet') {
          const entry=Object.entries(SWAP_KNOWN).find(([,x])=>x.token==='FUZZY'&&x.network==='testnet'&&x.chains.includes(chain));
          if(!entry)return;
          address=entry[0];result=entry[1];
        } else {
          result={...detected,chains:[chain],live:false,bridged:true};
        }
      }
      f.detectSeq=(f.detectSeq || 0)+1;
      f.address=address;
      f.detected=result;f.detectError='';f.checking=false;
      setSwapChain(side,chain,'address');
      f.fromBridge=true;
    }

    function build() {
      const previous=document.getElementById('qgt-token-address');
      const focused=!!previous && document.activeElement===previous;
      const start=focused?previous.selectionStart:null, end=focused?previous.selectionEnd:null;
      if(!w.isBusy()) { if(isSwap(tab))syncSwapWallet(tab); if(isSwap(tab)||tab==='transfer')syncBridgePick(tab); }
      renderBuild();
      const next=document.getElementById('qgt-token-address');
      if(previous && next && previous!==next && previous.dataset.side===tab) {
        previous.value=forms[tab].address || '';
        previous.readOnly=w.isBusy();
        next.replaceWith(previous);
        if(focused) {
          previous.focus({preventScroll:true});
          try { previous.setSelectionRange(start,end); } catch(_) {}
        }
      }
    }

    let recipientSeq=0;
    async function validateRecipient(throwError) {
      const f=forms.transfer, c=f.chain, a=f.recipient.trim(), seq=++recipientSeq;
      const ok=await validAddress(c,a);
      if (seq===recipientSeq) {
        const n=$('qgt-recipient-error');
        if(n) n.textContent=a && !ok ? 'Enter a valid ' + meta(c)[2] + ' recipient address.' : '';
      }
      if(!ok && throwError) throw new Error('Enter a valid ' + meta(c)[2] + ' recipient address.');
      return ok;
    }

    function updateWallet(force) {
      if(isSwap(tab) && !w.isBusy() && forms[tab].walletSig!==swapWalletSig()) {
        build();
        return;
      }
      if(isSwap(tab)) {
        const address=$('qgt-token-address');
        if(address)address.readOnly=w.isBusy();
        if(selector)selector.disabled=w.isBusy();
        updateSwapClear(tab);
        for(const b of trade.querySelectorAll('.qgt-evm-choice'))b.disabled=w.isBusy();
      }
      if(tab==='bridge' || !walletBox || !trade.contains(walletBox)) return;
      const f=forms[tab], c=w.state.connections[f.chain];
      const sig=[tab,f.chain,w.state.mode,c?.address,c?.wallet,w.isBusy()].join('|');
      if(!force && sig===walletSignature) return;
      walletSignature=sig;
      walletBox.replaceChildren();
      if(w.state.mode==='external') {
        walletBox.append(el('span',{text:c ? w.walletName(c.wallet)+' · '+w.short(c.address) : 'No wallet connected on '+meta(f.chain)[2]+'.'}));
        walletBox.append(button(c?'Change wallet':'Connect Testnet Wallet',()=>w.openModal(f.chain),'qgw-small'));
        if(tab==='buy' && ['xrpl','xahau','stellar','solana'].includes(f.chain) && c) {
          walletBox.append(button(f.chain==='solana'?'Create BFUZZY token account':'Add token trustline',
            f.chain==='solana'?createAta:addTrustline,'qgw-small'));
        }
      } else {
        walletBox.append(el('span',{text:tab==='transfer' ?
          'Instant Demo Wallet sends small, capped testnet amounts of the native coin or '+tokenName(f.chain)+'. Connect your own wallet for custom tokens.' :
          'Instant Demo Wallet performs a small live testnet swap. No wallet extension needed.'}));
      }
      action.disabled=w.isBusy();
      action.textContent=w.isBusy() ? 'Waiting for testnet transaction…' :
        w.state.mode==='external' && !c ? 'Connect Testnet Wallet →' :
        (w.state.mode==='demo'?'Demo ':'') + (tab==='buy'?'Buy '+tokenName(f.chain):tab==='sell'?'Sell '+tokenName(f.chain):'Send transfer')+' →';
    }

    function row(k,v) { return el('div',{class:'qgt-row'},el('span',{text:k}),el('span',{text:v})); }
    function scheduleQuote(delay=350) {
      clearTimeout(timer);
      const seq=++quoteSeq;
      quote=null;
      if(receiveBox) receiveBox.replaceChildren(el('span',{class:'qgw-muted',text:'Loading live pool quote…'}));
      timer=setTimeout(()=>fetchQuote(seq),delay);
    }
    async function fetchQuote(seq) {
      if(tab!=='buy' && tab!=='sell') return;
      const f=forms[tab], side=tab;
      if(!swapTradable(side,f)) return;
      try {
        const cfg=meta(f.chain);
        parse(f.amount,side==='buy'?cfg[4]:6);
        const params=new URLSearchParams({chain:f.chain,side,amount:f.amount.trim()});
        const d=await api('/api/testnet/pool-quote?'+params.toString());
        if(seq!==quoteSeq || side!==tab) return;
        quote=d.quote;
        const q=quote;
        receiveBox.replaceChildren(
          el('span',{class:'qgw-muted',text:'You receive (estimated)'}),
          el('strong',{text:display(q.amountOut)+' '+q.outputAsset}));
        poolBox.replaceChildren(
          el('div',{class:'qgt-pool-title',text:'Testnet Pool Reserve · '+q.chainName}),
          row('Pool liquidity',display(q.reserves.native)+' '+q.nativeAsset+' + '+display(q.reserves.token)+' '+q.tokenAsset),
          row('Pool fee (0.50%)',display(q.poolFee)+' '+q.inputAsset),
          row('0.50% bridge fees attributed here',display(q.reserves.bridgeFeesAttributed)+' FUZZY'),
          row('Maximum per transaction',side==='buy'?display(q.limits.buyMax)+' '+q.nativeAsset:display(q.limits.sellMax)+' '+q.tokenAsset),
          el('div',{class:'qgt-address'},el('span',{text:'Pool address'}),el('code',{text:q.depositAddress}),w.copyButton(q.depositAddress)),
          el('div',{class:'qgw-muted',text:'Constant-product testnet pool. The 0.50% pool fee stays in this pool. Bridge fees attributed to this chain are included in pool accounting and currently settle in the XRPL Fee Vault. Testnet prices are for testing only.'}));
      } catch(e) {
        if(seq!==quoteSeq || side!==tab) return;
        receiveBox.replaceChildren(el('span',{class:'qgt-error',text:e.message || String(e)}));
        poolBox.replaceChildren();
      }
    }

    async function locked(fn) {
      if(w.isBusy()) throw new Error('Wait for the current testnet transaction to finish.');
      w.setBusy(true);
      try { return await fn(); }
      finally { w.setBusy(false); updateWallet(true); }
    }

    function minimum(q) {
      const dec=q.side==='buy'?6:meta(q.chain)[3];
      const n=parse(q.amountOut,dec)*99n/100n;
      return format(n>0n?n:1n,dec);
    }

    async function submit() {
      if(w.isBusy()) return;
      const side=tab, f=forms[side];
      if(!f || f.chain==='midnight_testnet') return;
      if(isSwap(side) && !swapTradable(side,f)) return;
      try {
        await locked(async()=>{
          if(side==='transfer') return transfer(f);
          return swap(side,f);
        });
      } catch(e) { showError(e); }
    }

    async function swap(side,f) {
      if(!swapTradable(side,f)) throw new Error('No live testnet pool is available for the selected token.');
      const chain=f.chain, cfg=meta(chain);
      const amount=f.amount.trim();
      parse(amount,side==='buy'?cfg[4]:6);
      if(w.state.mode==='demo') {
        const d=await api('/api/testnet/pool-quote?'+new URLSearchParams({chain,side,amount}));
        show('',el('div',{text:'Sending the Instant Demo Wallet swap on '+cfg[2]+'…'}));
        const r=await api('/api/testnet/swap',{chain,side,amount,minReceive:minimum(d.quote)});
        success(r.swap);
        return;
      }
      const c=w.state.connections[chain];
      if(!c){w.openModal(chain);return;}
      if(w.load(STORE,null)) throw new Error('You have a swap payment awaiting verification. Retry verification before starting another swap.');
      show('',el('div',{text:'Checking the testnet pool and your wallet…'}));
      await w.guard(chain);
      const config=await w.getConfig();
      const d=await api('/api/testnet/pool-quote?'+new URLSearchParams({chain,side,amount}));
      const p=await api('/api/testnet/swap-prepare',{chain,side,amount,minReceive:minimum(d.quote),senderAddress:c.address,wallet:c.wallet});
      const q=p.quote;
      const expectedPool=chain==='xrpl'||chain==='xahau'||chain==='stellar'?config[chain].vault:q.poolAddress;
      if(q.chain!==chain || q.side!==side || q.amountIn!==format(parse(amount,side==='buy'?cfg[3]:6),side==='buy'?cfg[3]:6))
        throw new Error('Prepared swap does not match your request.');
      if(['xrpl','xahau','stellar'].includes(chain) && p.recipient!==expectedPool)
        throw new Error('Prepared swap destination does not match the testnet pool.');
      if(chain==='solana' && side==='sell' && p.recipient!==config.solana.vault)
        throw new Error('Prepared swap destination does not match the Solana testnet pool.');
      const asset=side==='buy'?{type:'native',decimals:cfg[3],symbol:cfg[1]}:standardAsset(chain,config);
      const raw=parse(amount,asset.decimals);
      w.store('qg-trade-last-intent-v1',{chain,intentId:p.intentId});
      if(p.prepared.manual) {
        if(p.prepared.destination!==p.recipient || p.prepared.amount!==format(raw,asset.decimals))
          throw new Error('Prepared Xaman payment does not match your request.');
        await manualSwap(p,chain,side,asset);
        return;
      }
      await w.guard(chain);
      show('',el('div',{text:'Approve the payment in '+w.walletName(c.wallet)+'…'}));
      const hash=await sign(chain,c,p.prepared,{asset,raw,recipient:p.recipient,memo:p.intentId,intentId:p.intentId,
        solanaVault:chain==='solana'&&side==='sell',createAta:false});
      if(!hash) throw new Error('The wallet did not return a transaction hash.');
      const pending={chain,side,intentId:p.intentId,txHash:hash};
      w.store(STORE,pending);
      await settle(pending);
    }

    function standardAsset(chain,config) {
      if(isEvm(chain)) return {type:'token',standard:true,decimals:6,symbol:'BFUZZY',contract:config[chain].contract};
      if(chain==='solana') return {type:'token',standard:true,decimals:6,symbol:'BFUZZY',mint:config.solana.mint,program:TOKEN};
      if(chain==='stellar') return {type:'token',standard:true,decimals:7,symbol:'BFUZZY',currency:'BFUZZY',issuer:config.stellar.issuer};
      return {type:'token',standard:true,decimals:6,symbol:tokenName(chain),currency:config[chain].currency,issuer:config[chain].issuer};
    }

    async function sign(chain,c,p,x) {
      await w.guard(chain);
      const bad=()=>{throw new Error('Prepared transaction does not match your request. Nothing was signed.');};
      if(chain==='xrpl'||chain==='xahau') {
        const tx=p.transaction;
        if(!tx || tx.TransactionType!=='Payment' || tx.Account!==c.address || tx.Destination!==x.recipient) bad();
        if(x.asset.type==='native') {
          if(tx.Amount!==x.raw.toString()) bad();
        } else {
          const a=tx.Amount;
          if(!a || typeof a!=='object' || a.currency!==x.asset.currency || a.issuer!==x.asset.issuer || a.value!==format(x.raw,x.asset.decimals)) bad();
        }
        if(x.memo) {
          if(tx.Memos?.length!==1 || tx.Memos[0].Memo?.MemoData!==w.toHex(x.memo)) bad();
        } else if(tx.Memos) bad();
        if(Number(tx.Fee||0)>100000) bad();
        return w.sendLedger(chain,tx);
      }
      if(isEvm(chain)) {
        const provider=await w.switchEvm(chain);
        const accounts=await provider.request({method:'eth_accounts'});
        if(!eq(chain,accounts?.[0],c.address)) throw new Error('EVM wallet account changed. Reconnect your wallet.');
        const expected=x.asset.type==='native' ?
          {to:x.recipient,value:'0x'+x.raw.toString(16),data:'0x'} :
          {to:x.asset.contract,value:'0x0',data:encodeErc20Transfer(x.recipient,x.raw)};
        const tx=p.transaction;
        if(!tx || !eq(chain,tx.from,c.address) || !eq(chain,tx.to,expected.to) ||
          BigInt(tx.value)!==BigInt(expected.value) || String(tx.data).toLowerCase()!==expected.data.toLowerCase() ||
          tx.chainId!==w.EVM[chain].chainId) bad();
        const actual=await provider.request({method:'eth_chainId'});
        if(Number(actual)!==Number(w.EVM[chain].chainId)) throw new Error('Only '+w.EVM[chain].chainName+' is allowed. Mainnet is refused.');
        return provider.request({method:'eth_sendTransaction',params:[{from:c.address,...expected,chainId:w.EVM[chain].chainId}]});
      }
      if(chain==='solana') {
        await w.loadScript('/wallet-vendor/solana-web3.js');
        const web3=w.window.solanaWeb3;
        const conn=new web3.Connection('https://api.devnet.solana.com','confirmed');
        if(await conn.getGenesisHash()!=='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG') throw new Error('Solana RPC is not Devnet.');
        const tx=web3.Transaction.from(w.decodeBase64(p.serialized));
        if(tx.feePayer?.toString()!==c.address) bad();
        const ix=[...tx.instructions];
        let i=0;
        const data=n=>new Uint8Array(n.data);
        if(x.asset.type==='native') {
          const n=ix[i++];
          if(!n || n.programId.toString()!==SYSTEM || n.keys.length!==2 || n.keys[0].pubkey.toString()!==c.address || n.keys[1].pubkey.toString()!==x.recipient) bad();
          const b=data(n),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
          if(b.length!==12 || v.getUint32(0,true)!==2 || v.getBigUint64(4,true)!==x.raw) bad();
        } else {
          const program=x.asset.program||TOKEN;
          if(![TOKEN,TOKEN2022].includes(program)) bad();
          const ata=owner=>web3.PublicKey.findProgramAddressSync(
            [new web3.PublicKey(owner).toBytes(),new web3.PublicKey(program).toBytes(),new web3.PublicKey(x.asset.mint).toBytes()],
            new web3.PublicKey(ATA_PROGRAM))[0].toString();
          const source=ata(c.address);
          const destination=x.solanaVault?x.recipient:ata(x.recipient);
          if(x.createAta) {
            const n=ix[i++];
            const keys=[c.address,destination,x.recipient,x.asset.mint,SYSTEM,program];
            if(!n || n.programId.toString()!==ATA_PROGRAM || n.keys.length!==keys.length ||
              n.keys.some((k,j)=>k.pubkey.toString()!==keys[j]) || data(n).length!==1 || data(n)[0]!==1) bad();
          }
          const n=ix[i++];
          const keys=[source,x.asset.mint,destination,c.address];
          if(!n || n.programId.toString()!==program || n.keys.length!==4 || n.keys.some((k,j)=>k.pubkey.toString()!==keys[j])) bad();
          const b=data(n),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
          if(b.length!==10 || b[0]!==12 || v.getBigUint64(1,true)!==x.raw || b[9]!==x.asset.decimals) bad();
        }
        if(x.memo) {
          const n=ix[i++];
          if(!n || n.programId.toString()!==MEMO || new TextDecoder().decode(n.data)!=='QG-SWAP:'+x.memo) bad();
        }
        if(i!==ix.length) bad();
        const provider=w.phantom();
        w.checkPhantom(provider,c.address);
        const sent=await provider.signAndSendTransaction(tx);
        return typeof sent==='string'?sent:sent?.signature;
      }
      if(chain==='stellar') {
        if(p.networkPassphrase!=='Test SDF Network ; September 2015') bad();
        const signedXdr=await w.freighterSign(p.xdr,c.address);
        const r=await api('/api/testnet/trade-stellar',{chain,intentId:x.intentId,signedXdr});
        return r.hash;
      }
      throw new Error('Unsupported testnet.');
    }

    async function settle(p) {
      show('',el('div',{text:'Verifying your payment on '+meta(p.chain)[2]+'…'}),txRow('Payment transaction',p.chain,p.txHash));
      const attempts=isEvm(p.chain)?30:15;
      for(let i=0;i<attempts;i++) {
        try {
          const r=await api('/api/testnet/swap-user',{chain:p.chain,intentId:p.intentId,txHash:p.txHash});
          w.store(STORE,null);
          w.store('qg-trade-last-intent-v1',null);
          success(r.swap);
          return;
        } catch(e) {
          if(!['tx_pending','bridge_busy','rate_limited'].includes(e.reason) || i===attempts-1) throw e;
          show('',el('div',{text:e.message}),txRow('Payment transaction',p.chain,p.txHash));
          await w.sleep(e.reason==='rate_limited'?15000:isEvm(p.chain)?6000:4000);
        }
      }
    }
    async function retry() {
      const p=w.load(STORE,null);
      if(!p || w.isBusy()) return;
      try {await locked(()=>settle(p));} catch(e){showError(e);}
    }
    function success(s) {
      if(tab!==s.side) selectTab(s.side);
      show('ok',
        el('strong',{text:'✓ Swap confirmed on '+meta(s.chain)[2]}),
        el('div',{text:'You paid '+display(s.amountIn)+' '+s.inputAsset+' and received '+display(s.amountOut)+' '+s.outputAsset+'.'}),
        el('div',{text:'Pool fee: '+display(s.poolFee)+' '+s.inputAsset+' (0.50%)'}),
        txRow('Payment transaction',s.chain,s.lockTxHash),
        txRow('Pool payout',s.chain,s.releaseTxHash));
      scheduleQuote(500);
    }

    async function manualSwap(p,chain,side,asset) {
      const generation=++pollGeneration;
      const hash=el('input',{class:'qgw-input',placeholder:'Paste transaction hash','aria-label':'Xaman transaction hash',autocomplete:'off'});
      const image=await w.qr(p.prepared.url);
      let finished=false;
      async function finish(h) {
        if(finished || w.isBusy()) return;
        finished=true; pollGeneration++;
        const pending={chain,side,intentId:p.intentId,txHash:h};
        w.store(STORE,pending);
        try {await locked(()=>settle(pending));} catch(e){showError(e);}
      }
      const target=show('',el('div',{class:'qgw-manual'},
        el('strong',{text:'Pay with Xaman on '+meta(chain)[2]}),
        el('p',{text:'Switch Xaman to '+meta(chain)[2]+' before approving. Send exactly '+p.prepared.amount+' '+asset.symbol+'.'}),
        image,link('Open payment in Xaman ↗',p.prepared.url),
        el('div',{},'Pool: ',el('code',{text:p.prepared.destination}),' ',w.copyButton(p.prepared.destination)),
        el('div',{},'Destination tag: ',el('code',{text:String(p.prepared.destinationTag)}),' ',w.copyButton(String(p.prepared.destinationTag))),
        el('div',{class:'qgw-muted'},'Swap request ID: ',el('code',{text:p.intentId})),
        hash,
        el('div',{class:'qgw-actions'},
          button('Verify payment',()=>{if(hash.value.trim())finish(hash.value.trim());},'qgw-btn primary'),
          button('Close',()=>{finished=true;pollGeneration++;target.hidden=true;},'qgw-small'))));
      const started=Date.now();
      (async()=>{
        while(generation===pollGeneration && Date.now()-started<15*60*1000) {
          await w.sleep(5000);
          if(generation!==pollGeneration)return;
          try {
            const r=await api('/api/testnet/trade-find',{chain,intentId:p.intentId});
            if(generation!==pollGeneration)return;
            if(r.found){await finish(r.txHash);return;}
          }catch(_){}
        }
      })();
    }

    async function transfer(f) {
      const chain=f.chain;
      if(f.asset==='xmemes' && chain!=='xrpl')throw new Error('BXMEMES is not available for transfers on this testnet chain.');
      if(f.asset==='bp')throw new Error(chain==='solana' ? 'BP is not deployed on Solana Devnet, so testnet transfers are unavailable.' : 'BBP is not available for transfers on this testnet chain.');
      if(f.asset==='listed' && (!f.listedToken || chain!=='xrpl'))throw new Error('This listed token is not available for transfers on this testnet chain.');
      const recipient=f.recipient.trim();
      await validateRecipient(true);
      let asset;
      if(f.asset==='native'||f.asset==='fuzzy') asset={type:f.asset};
      else if(f.asset==='xmemes') asset={type:'custom',issuer:'r4UPddYeGeZgDhSGPkooURsQtmGda4oYQW',currency:'XMEME'};
      else if(f.asset==='listed') asset={type:'custom',issuer:f.listedIssuer,currency:f.listedToken};
      else if(isEvm(chain)) {
        const contract=f.token.trim();
        if(!await validAddress(chain,contract))throw new Error('Enter a valid ERC-20 token contract.');
        asset={type:'custom',contract};
      } else if(chain==='solana') {
        const mint=f.token.trim();
        if(!await validAddress(chain,mint))throw new Error('Enter a valid Solana SPL token mint.');
        asset={type:'custom',mint};
      } else {
        const issuer=f.issuer.trim(),currency=f.currency.trim();
        if(!await validAddress(chain,issuer))throw new Error('Enter a valid token issuer address.');
        if(!currency)throw new Error('Enter the token currency code.');
        asset={type:'custom',issuer,currency};
      }
      const amount=f.amount.trim();
      if(!/^(0|[1-9]\d*)(\.\d+)?$/.test(amount) || Number(amount)<=0)throw new Error('Enter a positive decimal amount.');
      if(w.state.mode==='demo') {
        if(asset.type==='custom') {
          show('',el('div',{text:'Connect your own testnet wallet to send a custom token.'}),
            button('Connect Testnet Wallet',()=>w.openModal(chain),'qgw-small'));
          return;
        }
        show('',el('div',{text:'Sending the Instant Demo Wallet transfer…'}));
        const r=await api('/api/testnet/transfer-demo',{chain,asset,amount,recipientAddress:recipient});
        const t=r.transfer;
        show('ok',el('strong',{text:'✓ Transfer confirmed on '+meta(chain)[2]}),
          el('div',{text:display(t.amount)+' '+t.asset+' sent to '+recipient+'.'}),
          txRow('Transaction',chain,t.releaseTxHash));
        return;
      }
      const c=w.state.connections[chain];
      if(!c){w.openModal(chain);return;}
      if(eq(chain,c.address,recipient))throw new Error('Enter a recipient different from your sending wallet.');
      show('',el('div',{text:'Checking the testnet asset, balance, and recipient…'}));
      await w.guard(chain);
      const p=await api('/api/testnet/transfer-prepare',{chain,asset,amount,senderAddress:c.address,recipientAddress:recipient,wallet:c.wallet});
      if(!eq(chain,p.recipient,recipient))throw new Error('Prepared transfer recipient does not match your request.');
      const a=p.asset;
      if(asset.type==='native' && a.type!=='native')throw new Error('Prepared asset does not match your request.');
      if(asset.type!=='native' && a.type!=='token')throw new Error('Prepared asset does not match your request.');
      if(asset.type==='fuzzy') {
        const expected=standardAsset(chain,await w.getConfig());
        for(const k of ['contract','mint','issuer','currency']) if(expected[k]!==undefined && !eq(chain,a[k],expected[k]))throw new Error('Prepared token does not match your request.');
      }
      if(asset.type==='custom') {
        if(asset.contract && !eq(chain,a.contract,asset.contract))throw new Error('Prepared token does not match your request.');
        if(asset.mint && a.mint!==asset.mint)throw new Error('Prepared token does not match your request.');
        if(asset.issuer && a.issuer!==asset.issuer)throw new Error('Prepared token issuer does not match your request.');
        if(asset.currency) {
          const expected=chain==='stellar'?asset.currency:xrplCurrency(asset.currency);
          if(a.currency!==expected)throw new Error('Prepared token currency does not match your request.');
        }
      }
      const raw=parse(amount,a.decimals);
      if(raw.toString()!==p.amountRaw)throw new Error('Prepared transfer amount does not match your request.');
      if(p.prepared.manual) {
        if(p.prepared.destination!==recipient || p.prepared.amount!==format(raw,a.decimals))throw new Error('Prepared Xaman transfer does not match your request.');
        const image=await w.qr(p.prepared.url);
        const h=el('input',{class:'qgw-input',placeholder:'Paste transaction hash after sending','aria-label':'Xaman transfer transaction hash'});
        const result=el('div');
        show('',el('div',{class:'qgw-manual'},
          el('strong',{text:'Send with Xaman on '+meta(chain)[2]}),
          el('p',{text:'Switch Xaman to '+meta(chain)[2]+'. Send '+format(raw,a.decimals)+' '+a.symbol+' to '+recipient+'.'}),
          image,link('Open transfer in Xaman ↗',p.prepared.url),h,
          button('Show transaction',()=>{
            const v=h.value.trim();
            result.replaceChildren(/^[A-Fa-f0-9]{64}$/.test(v)?txRow('Transaction',chain,v):el('div',{class:'qgt-error',text:'Enter a valid transaction hash.'}));
          },'qgw-small'),result));
        return;
      }
      if(asset.type==='custom') {
        const id=asset.contract||asset.mint||(asset.currency+' / '+asset.issuer);
        if(!window.confirm('Send '+amount+' of this unverified custom token on '+meta(chain)[2]+'?\n\nToken: '+id+'\nRecipient: '+recipient+'\n\nThe issuer may be able to freeze or claw back this token.')) {
          show('',el('div',{text:'Custom token transfer cancelled.'}));
          return;
        }
      }
      show('',el('div',{text:'Approve the transfer in '+w.walletName(c.wallet)+'…'+
        (p.createsTokenAccount?' Your wallet will also pay to create the recipient’s Solana token account.':'')}));
      const hash=await sign(chain,c,p.prepared,{asset:a,raw,recipient,intentId:p.intentId,createAta:p.createsTokenAccount,solanaVault:false});
      if(!hash)throw new Error('The wallet did not return a transaction hash.');
      show('ok',el('strong',{text:'✓ Transfer broadcast on '+meta(chain)[2]}),
        el('div',{text:display(format(raw,a.decimals))+' '+a.symbol+' sent to '+recipient+'.'}),
        txRow('Transaction',chain,hash));
    }

    function xrplCurrency(s) {
      if(/^[0-9a-fA-F]{40}$/.test(s))return s.toUpperCase();
      if(s.length===3)return s;
      return w.toHex(s).padEnd(40,'0');
    }

    async function createAta() {
      if(w.isBusy())return;
      const c=w.state.connections.solana;
      if(!c){w.openModal('solana');return;}
      try {
        await locked(async()=>{
          show('',el('div',{text:'Preparing your Solana Devnet BFUZZY token account…'}));
          await w.guard('solana');
          await w.loadScript('/wallet-vendor/solana-web3.js');
          const web3=w.window.solanaWeb3, config=await w.getConfig();
          const mint=config.solana.mint;
          const ata=web3.PublicKey.findProgramAddressSync(
            [new web3.PublicKey(c.address).toBytes(),new web3.PublicKey(TOKEN).toBytes(),new web3.PublicKey(mint).toBytes()],
            new web3.PublicKey(ATA_PROGRAM))[0].toString();
          const p=await w.api('/api/testnet/bridge-user-trustline',{chain:'solana',address:c.address,wallet:c.wallet});
          if(p.mint!==mint || p.ata!==ata)throw new Error('Prepared token account does not match your wallet.');
          if(p.exists){show('ok',el('div',{text:'Your wallet already has a BFUZZY token account.'}));return;}
          const tx=web3.Transaction.from(w.decodeBase64(p.serialized)),ix=tx.instructions;
          const keys=[c.address,ata,c.address,mint,SYSTEM,TOKEN];
          if(tx.feePayer?.toString()!==c.address || ix.length!==1 || ix[0].programId.toString()!==ATA_PROGRAM ||
            ix[0].keys.length!==keys.length || ix[0].keys.some((k,i)=>k.pubkey.toString()!==keys[i]) ||
            ix[0].data.length!==1 || ix[0].data[0]!==1)throw new Error('Prepared token account transaction does not match your request.');
          const provider=w.phantom();w.checkPhantom(provider,c.address);
          const sent=await provider.signAndSendTransaction(tx);
          const hash=typeof sent==='string'?sent:sent?.signature;
          if(!hash)throw new Error('Phantom did not return a transaction signature.');
          show('ok',el('div',{text:'Token account creation submitted. Your wallet pays the account rent.'}),txRow('Transaction','solana',hash));
          const conn=new web3.Connection('https://api.devnet.solana.com','confirmed');
          for(let i=0;i<30;i++){
            const st=(await conn.getSignatureStatuses([hash]))?.value?.[0];
            if(st?.err)throw new Error('Creating the BFUZZY token account failed.');
            if(st && ['confirmed','finalized'].includes(st.confirmationStatus)){
              show('ok',el('strong',{text:'✓ BFUZZY token account created.'}),txRow('Transaction','solana',hash));return;
            }
            await w.sleep(1000);
          }
        });
      }catch(e){showError(e);}
    }

    async function addTrustline() {
      if(w.isBusy())return;
      const chain=forms[tab].chain,c=w.state.connections[chain];
      if(!c){w.openModal(chain);return;}
      try{
        await locked(async()=>{
          await w.guard(chain);
          const p=await w.api('/api/testnet/bridge-user-trustline',{chain,address:c.address,wallet:c.wallet});
          if(c.wallet==='xaman'){
            show('',el('div',{class:'qgw-manual'},el('strong',{text:'Add trustline in Xaman on '+meta(chain)[2]}),
              await w.qr(p.url),link('Open trustline in Xaman ↗',p.url)));
            return;
          }
          let hash;
          if(chain==='stellar')hash=await w.sendStellar(p,c.address);
          else{
            const cfg=await w.getConfig(),l=p.transaction?.LimitAmount;
            if(p.transaction?.TransactionType!=='TrustSet'||p.transaction.Account!==c.address||
              l?.currency!==cfg[chain].currency||l?.issuer!==cfg[chain].issuer)throw new Error('Prepared trustline does not match your request.');
            hash=await w.sendLedger(chain,p.transaction);
          }
          show('ok',el('div',{text:'Trustline transaction submitted. Wait a few seconds before continuing.'}),txRow('Transaction',chain,hash));
        });
      }catch(e){showError(e);}
    }

    setInterval(()=>{
      if(document.hidden || w.isBusy() || (tab!=='buy'&&tab!=='sell'))return;
      if(forms[tab].chain==='midnight_testnet')return;
      // Refresh without clearing the displayed quote; submission always fetches a fresh quote.
      const f=forms[tab];
      if(quote && quote.chain===f.chain) fetchQuote(++quoteSeq);
    },30000);

    const pending=w.load(STORE,null);
    if(pending) {
      outputs[pending.side]=el('div',{class:'qgt-result',role:'status','aria-live':'polite',hidden:true});
    }
    return { update:()=>updateWallet(false), selectTab };
  }
})();
