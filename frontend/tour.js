/* Quantum Gate flight guide. Self-contained tour with local neural narration. */
(function () {
  'use strict';
  if (window.__qgTourLoaded) return;
  window.__qgTourLoaded = true;

  var STORE = 'qg-tour-v1';
  var VOICE_KEY = 'qg-tour-voice';
  var PULSE_KEY = 'qg-tour-pulse-done';
  var AUDIO_BASE = './assets/tour-audio/';

  var PAGES = {
    index: { file: 'index.html', label: 'Main Gate', badge: 'Main Console' },
    network: { file: 'network.html', label: 'Mission Control', badge: 'Mission Control' },
    angel: { file: 'angel-dao.html', label: 'Angel DAO', badge: 'Angel DAO' }
  };

  function currentPage() {
    var p = (location.pathname || '').toLowerCase();
    if (p.indexOf('network.html') !== -1) return 'network';
    if (p.indexOf('angel-dao.html') !== -1) return 'angel';
    return 'index';
  }

  function $(sel, root) {
    try { return (root || document).querySelector(sel); } catch (e) { return null; }
  }
  function $all(sel, root) {
    try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; }
  }
  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }
  function headingMatch(text) {
    var nodes = $all('h1, h2, h3');
    var want = String(text).toLowerCase();
    for (var i = 0; i < nodes.length; i++) {
      var t = (nodes[i].textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (t.indexOf(want) !== -1) return nodes[i].closest('.step, section, article, .card') || nodes[i];
    }
    return null;
  }
  function firstVisible(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = typeof selectors[i] === 'function' ? selectors[i]() : $(selectors[i]);
      if (el && visible(el)) return el;
      if (el && el.getClientRects && el.getClientRects().length) return el;
    }
    return null;
  }

  function clickTab(id) {
    var btn = document.getElementById(id);
    if (btn && typeof btn.click === 'function') {
      try { btn.click(); } catch (e) {}
    }
  }

  var switchedAwayFromBridge = false;
  function restoreBridge() {
    if (!switchedAwayFromBridge) return;
    clickTab('qgt-tab-bridge');
    switchedAwayFromBridge = false;
  }

  var STEPS = {
    index: [
      {
        id: 'mg-welcome',
        title: 'Welcome aboard',
        body: 'Welcome to Quantum Gate. This is your flight guide for the bridge, the eight worlds, and the pages around them.',
        prompt: 'Look up top — language, live testnet, and Mission Control live here.',
        target: function () {
          return firstVisible([
            '#qg-lang-btn', '#qg-lang-selector', '#qg-language-btn', '.qg-lang-btn',
            '[data-qg-lang]', 'button[aria-label*="anguage"]',
            '.nav-right', 'header.topbar'
          ]);
        }
      },
      {
        id: 'mg-picker',
        title: 'Thirteen tokens, one picker',
        body: 'Open the token picker to switch between all 13 listed tokens, including FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, and more. Your pick carries across the tabs.',
        prompt: 'Try the Select Token button, or just watch along.',
        target: function () { return firstVisible(['#open-token-modal', '.token-trigger-bar', '#leap-console']); }
      },
      {
        id: 'mg-bridge',
        title: 'Bridge: lock and release',
        body: 'On Bridge, tokens lock in the origin vault and release one-for-one from the destination vault. Nothing is burned. The 0.50% bridge fee feeds each chain\'s liquidity pools.',
        prompt: 'This is the Bridge console.',
        before: function () { clickTab('qgt-tab-bridge'); switchedAwayFromBridge = false; },
        target: function () { return firstVisible(['#qgt-panel-bridge', '#qgt-tabs', '#leap-console .panel-card', '#leap-console']); }
      },
      {
        id: 'mg-buysell',
        title: 'Buy and Sell, blank first',
        body: 'Buy opens blank, with the token or contract address box first. Paste an address and the chain is detected, and a connected wallet can set its chain too. A token you picked on Bridge carries into Buy and Sell. Sell works the same way in reverse.',
        prompt: 'Watch Buy open — Sell follows the same blank-first idea.',
        before: function () { clickTab('qgt-tab-buy'); switchedAwayFromBridge = true; },
        target: function () { return firstVisible(['#qgt-token-address', '#qgt-panel-trade', '#qgt-tab-buy', '#qgt-tabs']); }
      },
      {
        id: 'mg-transfer',
        title: 'Transfer anything on one rail',
        body: 'Transfer sends native coins, listed tokens, or a custom token directly on the chain you choose. When this step ends, the console goes back to Bridge.',
        prompt: 'Transfer is up — same chain, your asset.',
        before: function () { clickTab('qgt-tab-transfer'); switchedAwayFromBridge = true; },
        target: function () { return firstVisible(['#qgt-panel-trade', '#qgt-tab-transfer', '#qgt-tabs']); }
      },
      {
        id: 'mg-planets',
        title: 'Eight worlds, one route',
        body: 'The eight planet cards are XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, and Midnight. Click any two planets to set your origin and destination.',
        prompt: 'Try clicking two planets to plot a route.',
        before: function () { restoreBridge(); },
        target: function () {
          var grid = document.getElementById('planet-grid') || document.querySelector('.planet-grid, .planets-grid');
          if (grid && grid.querySelectorAll('.planet-card').length) return grid;
          return firstVisible(['#planet-grid', '.planet-grid', '.planets-grid']);
        }
      },
      {
        id: 'mg-continue',
        title: 'Main Gate complete',
        body: 'That is the Main Gate. Continue to Mission Control and the flight guide will pick up right there.',
        prompt: 'Next stop: the orbital map.',
        before: function () { restoreBridge(); },
        continueTo: 'network',
        continueLabel: 'Next: Mission Control →',
        target: function () {
          var grid = document.getElementById('planet-grid') || document.querySelector('.planet-grid, .planets-grid');
          if (grid && grid.querySelectorAll('.planet-card').length) return grid;
          return firstVisible(['#planet-grid', '.planet-grid', '.planets-grid']);
        }
      }
    ],
    network: [
      {
        id: 'mc-selector',
        title: 'Pick a token to inspect',
        body: 'Mission Control can focus on one token. Choose any of the 13 listed tokens, or paste a token address, and the planetary view scopes to that token.',
        prompt: 'Use the token selector or address lookup when it is on the page.',
        target: function () {
          return firstVisible([
            '#mc-token-bar', '#mc-token-trigger', '#mc-addr-input', '#mc-token-pick',
            '#mc-token-select', '#mc-token-picker', '#qg-mc-token',
            '#mc-token-address', '[data-mc-token-picker]', '.mc-token-picker',
            '.mc-header', 'header.topbar'
          ]);
        }
      },
      {
        id: 'mc-orbital',
        title: 'Live orbital map',
        body: 'The center planet is the native hub, and seven spoke worlds orbit it. Tap any planet to inspect its vault status.',
        prompt: 'Tap a planet on the map if you want a closer look.',
        target: function () { return firstVisible(['#qg-orbital-canvas', '#qg-orbital', '#qg-orbital-stage']); }
      },
      {
        id: 'mc-custody',
        title: 'Where the tokens live',
        body: 'The custody matrix and the live testnet ledger show where tokens sit on each chain, and they check that vault backing stays one-for-one.',
        prompt: 'Counts per chain — no price tags, just location.',
        target: function () {
          var body = document.getElementById('mc-registry-tbody');
          if (body) return body.closest('.mc-card-panel, section, div') || body;
          return firstVisible(['.mc-reg-table', '#mc-tx-tbody']);
        }
      },
      {
        id: 'mc-continue',
        title: 'Mission Control complete',
        body: 'You have seen the map and the vault picture. Continue to the Community Angel DAO and the guide will resume there.',
        prompt: 'Next stop: Angel DAO.',
        continueTo: 'angel',
        continueLabel: 'Next: Angel DAO →',
        target: function () {
          var body = document.getElementById('mc-tx-tbody');
          if (body) return body.closest('.mc-card-panel, section') || body;
          return firstVisible(['#qg-orbital']);
        }
      }
    ],
    angel: [
      {
        id: 'ad-raise',
        title: 'Open community angel raise',
        body: 'This page is the Community Angel DAO proposal: an open community raise capped at $1,000,000. The legal structure comes first, before any raise opens.',
        prompt: 'A proposal for community review.',
        target: function () { return headingMatch('Open $1M Community Raise') || headingMatch('Community Angel DAO') || $('h1'); }
      },
      {
        id: 'ad-fees',
        title: 'Bridge fees and voting',
        body: '0.25% of bridge fees is redistributed pro-rata to contributors. Contributors also receive DAO governance voting rights.',
        prompt: 'Pro-rata share, plus a vote.',
        target: function () { return headingMatch('0.25% Bridge Fee Redistribution') || headingMatch('Decentralized DAO Governance'); }
      },
      {
        id: 'ad-wallet',
        title: 'Registered wallet',
        body: 'Each contributor registers a wallet to receive funds, so payouts go to the wallet they chose.',
        prompt: 'Registered wallet to receive funds.',
        target: function () { return headingMatch('Registered Wallet to Receive Funds'); }
      },
      {
        id: 'ad-finish',
        title: 'Flight Certified — Ready to Leap!',
        body: 'You made it through the Main Gate, Mission Control, and the Angel DAO. Head back to Quantum Gate, or replay the tour anytime.',
        prompt: 'Flight certified.',
        finish: true,
        target: function () { return null; }
      }
    ]
  };

  var state = {
    open: false,
    page: currentPage(),
    index: 0,
    mode: 'page',
    voiceOn: true
  };

  var root, card, spot, dim, launch, audio;
  var placeTimer = 0;

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) { return null; }
  }
  function writeSession(obj) {
    try {
      if (!obj) sessionStorage.removeItem(STORE);
      else sessionStorage.setItem(STORE, JSON.stringify(obj));
    } catch (e) {}
  }
  function voicePref() {
    try {
      var v = localStorage.getItem(VOICE_KEY);
      if (v === 'off') return false;
    } catch (e) {}
    return true;
  }
  function setVoicePref(on) {
    state.voiceOn = !!on;
    try { localStorage.setItem(VOICE_KEY, on ? 'on' : 'off'); } catch (e) {}
  }

  function languageGateOpen() {
    var sels = [
      '#qg-lang-modal', '#qg-language-modal', '#language-modal', '#qg-lang-gate', '#qgLangGate', '.qg-lang-gate',
      '[data-qg-lang-modal]', '.qg-lang-modal', '#qg-lang-overlay'
    ];
    for (var i = 0; i < sels.length; i++) {
      var el = $(sels[i]);
      if (!el) continue;
      if (el.hidden) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      var st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      if (visible(el) || el.classList.contains('open') || el.classList.contains('show')) return true;
    }
    var dialogs = $all('[role="dialog"], dialog[open], .qg-modal-backdrop.open');
    for (var j = 0; j < dialogs.length; j++) {
      var d = dialogs[j];
      if (!visible(d) && !d.open) continue;
      var txt = (d.textContent || '').toLowerCase();
      var idc = ((d.id || '') + ' ' + (d.className || '')).toLowerCase();
      if (idc.indexOf('lang') !== -1 || txt.indexOf('choose your language') !== -1 || txt.indexOf('select a language') !== -1 || txt.indexOf('select your language') !== -1) return true;
    }
    return false;
  }

  function steps() { return STEPS[state.page] || []; }
  function step() { return steps()[state.index] || null; }

  function stopAudio() {
    if (!audio) return;
    try { audio.pause(); audio.currentTime = 0; } catch (e) {}
    setWave(false);
  }
  function setWave(on) {
    var wave = card && card.querySelector('.qg-tour-wave');
    if (wave) wave.classList.toggle('on', !!on);
  }
  function playStepAudio() {
    if (!audio || !state.open || !state.voiceOn) { setWave(false); return; }
    var s = step();
    if (!s) return;
    var src = AUDIO_BASE + 'step-' + s.id + '.mp3';
    try {
      audio.pause();
      audio.src = src;
      var p = audio.play();
      if (p && p.then) {
        p.then(function () { setWave(true); }).catch(function () { setWave(false); });
      } else setWave(true);
    } catch (e) { setWave(false); }
  }

  function saveProgress(extra) {
    var payload = {
      active: state.open,
      page: state.page,
      index: state.index,
      mode: state.mode
    };
    if (extra) {
      for (var k in extra) payload[k] = extra[k];
    }
    writeSession(payload);
  }

  function ensureDom() {
    if (root) return;
    launch = document.createElement('button');
    launch.type = 'button';
    launch.id = 'qg-tour-launch';
    launch.setAttribute('aria-label', 'Take the tour');
    launch.innerHTML = '<span class="qg-tour-launch-dot" aria-hidden="true"></span><span>Tour</span>';
    launch.addEventListener('click', function () { openPicker(); });
    document.body.appendChild(launch);

    root = document.createElement('div');
    root.id = 'qg-tour-root';
    root.hidden = true;
    root.innerHTML =
      '<div id="qg-tour-dim"></div>' +
      '<div id="qg-tour-spot" hidden></div>' +
      '<div id="qg-tour-card" role="dialog" aria-modal="false" aria-labelledby="qg-tour-title"></div>';
    document.body.appendChild(root);
    card = root.querySelector('#qg-tour-card');
    spot = root.querySelector('#qg-tour-spot');
    dim = root.querySelector('#qg-tour-dim');

    audio = document.createElement('audio');
    audio.id = 'qg-tour-audio';
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.addEventListener('ended', function () { setWave(false); });
    audio.addEventListener('pause', function () { if (audio.ended || audio.paused) setWave(false); });
    audio.addEventListener('play', function () { setWave(true); });
    root.appendChild(audio);

    window.addEventListener('resize', schedulePlace);
    window.addEventListener('scroll', schedulePlace, true);
    document.addEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (!state.open) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'Escape') { e.preventDefault(); closeTour(true); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  }

  function schedulePlace() {
    if (!state.open) return;
    if (placeTimer) cancelAnimationFrame(placeTimer);
    placeTimer = requestAnimationFrame(place);
  }

  function overlapArea(a, b) {
    var x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x <= 0 || y <= 0) return 0;
    return x * y;
  }

  function clamp(n, min, max) {
    if (max < min) return min;
    return Math.min(max, Math.max(min, n));
  }

  function spotlightRect(target, pad) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var r = target.getBoundingClientRect();
    var top = Math.max(8, r.top - pad);
    var left = Math.max(8, r.left - pad);
    var right = Math.min(vw - 8, r.right + pad);
    var bottom = Math.min(vh - 8, r.bottom + pad);
    return { top: top, left: left, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  function applySpot(sr) {
    if (!sr || sr.width <= 12 || sr.height <= 12) {
      spot.hidden = true;
      if (dim) dim.style.opacity = '1';
      return null;
    }
    spot.hidden = false;
    spot.style.top = sr.top + 'px';
    spot.style.left = sr.left + 'px';
    spot.style.width = sr.width + 'px';
    spot.style.height = sr.height + 'px';
    if (dim) dim.style.opacity = '0';
    return sr;
  }

  function cardBox(left, top, cw, ch) {
    return { left: left, top: top, right: left + cw, bottom: top + ch, width: cw, height: ch };
  }

  function fitsViewport(box, vw, vh) {
    return box.left >= 8 && box.top >= 8 && box.right <= vw - 8 && box.bottom <= vh - 8;
  }

  function choosePlacement(sr, cw, ch, vw, vh) {
    var gap = 18;
    var candidates = [];
    if (sr.right + gap + cw <= vw - 8) {
      candidates.push({
        name: 'right',
        left: sr.right + gap,
        top: clamp(sr.top, 8, vh - ch - 8)
      });
    }
    if (sr.left - gap - cw >= 8) {
      candidates.push({
        name: 'left',
        left: sr.left - gap - cw,
        top: clamp(sr.top, 8, vh - ch - 8)
      });
    }
    if (sr.bottom + gap + ch <= vh - 8) {
      candidates.push({
        name: 'below',
        left: clamp(sr.left + sr.width / 2 - cw / 2, 8, vw - cw - 8),
        top: sr.bottom + gap
      });
    }
    if (sr.top - gap - ch >= 8) {
      candidates.push({
        name: 'above',
        left: clamp(sr.left + sr.width / 2 - cw / 2, 8, vw - cw - 8),
        top: sr.top - gap - ch
      });
    }
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var box = cardBox(c.left, c.top, cw, ch);
      if (fitsViewport(box, vw, vh) && overlapArea(box, sr) === 0) return { name: c.name, box: box };
    }
    return null;
  }

  function dockOpposite(sr, cw, ch, vw, vh) {
    var gap = 12;
    var bottomTop = vh - ch - 8;
    var topTop = 8;
    var left = clamp((vw - cw) / 2, 8, vw - cw - 8);
    var bottomBox = cardBox(left, bottomTop, cw, ch);
    var topBox = cardBox(left, topTop, cw, ch);
    var targetMid = (sr.top + sr.bottom) / 2;
    var preferBottom = targetMid < vh * 0.55;
    var order = preferBottom ? [bottomBox, topBox] : [topBox, bottomBox];
    for (var i = 0; i < order.length; i++) {
      if (fitsViewport(order[i], vw, vh) && overlapArea(order[i], sr) === 0) return order[i];
    }
    return preferBottom ? bottomBox : topBox;
  }

  function clipSpotAwayFromCard(sr, box) {
    if (!sr || overlapArea(sr, box) === 0) return sr;
    var gap = 10;
    var clipped = { top: sr.top, left: sr.left, right: sr.right, bottom: sr.bottom };
    var cardMid = (box.top + box.bottom) / 2;
    var spotMid = (sr.top + sr.bottom) / 2;
    if (cardMid >= spotMid) clipped.bottom = Math.min(clipped.bottom, box.top - gap);
    else clipped.top = Math.max(clipped.top, box.bottom + gap);
    clipped.width = clipped.right - clipped.left;
    clipped.height = clipped.bottom - clipped.top;
    if (clipped.height < 8) return sr;
    return clipped;
  }

  function visibleSpotOf(target) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var pad = 14;
    var r = target.getBoundingClientRect();
    var top = Math.max(8, r.top - pad);
    var left = Math.max(8, r.left - pad);
    var right = Math.min(vw - 8, r.right + pad);
    var bottom = Math.min(vh - 8, r.bottom + pad);
    return { top: top, left: left, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  function keepSpotOnTarget(sr, box, target) {
    if (!sr || !box || overlapArea(sr, box) === 0) return sr;
    var base = target ? visibleSpotOf(target) : sr;
    var gap = 10;
    var clipped = { top: base.top, left: base.left, right: base.right, bottom: base.bottom };
    var cardMid = (box.top + box.bottom) / 2;
    var spotMid = (base.top + base.bottom) / 2;
    if (cardMid >= spotMid) clipped.bottom = Math.min(clipped.bottom, box.top - gap);
    else clipped.top = Math.max(clipped.top, box.bottom + gap);
    clipped.top = Math.max(clipped.top, base.top);
    clipped.bottom = Math.min(clipped.bottom, base.bottom);
    clipped.width = clipped.right - clipped.left;
    clipped.height = clipped.bottom - clipped.top;
    if (clipped.height < 24) return base;
    return clipped;
  }

  function place() {
    if (!state.open || !card) return;
    var s = step();
    var target = null;
    if (s && typeof s.target === 'function') {
      try { target = s.target(); } catch (e) { target = null; }
    }
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var cw = card.offsetWidth || 360;
    var ch = card.offsetHeight || 220;
    var head = stickyHeaderOffset();
    var chosen = null;
    var sr = null;
    if (!target || !target.getBoundingClientRect) {
      applySpot(null);
      chosen = cardBox(Math.max(8, (vw - cw) / 2), Math.max(72, (vh - ch) / 2), cw, ch);
    } else {
      sr = visibleSpotOf(target);
      applySpot(sr);
      var mode = layoutMode(target);
      var pick = choosePlacement(sr, cw, ch, vw, vh);
      if (mode === 'side' && pick && (pick.name === 'right' || pick.name === 'left')) {
        chosen = pick.box;
      } else if (pick && mode !== 'cardTop' && mode !== 'cardBottom') {
        chosen = pick.box;
      } else if (mode === 'cardTop') {
        chosen = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
      } else if (mode === 'cardBottom') {
        chosen = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
      } else if (pick) {
        chosen = pick.box;
      } else {
        chosen = dockOpposite(sr, cw, ch, vw, vh);
      }
      if (chosen && overlapArea(chosen, sr) > 0) {
        var alt = null;
        if (pick && overlapArea(pick.box, sr) === 0) alt = pick.box;
        if (!alt) {
          var topBox = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
          var botBox = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
          if (overlapArea(topBox, sr) === 0) alt = topBox;
          else if (overlapArea(botBox, sr) === 0) alt = botBox;
        }
        if (alt) chosen = alt;
        else {
          sr = keepSpotOnTarget(sr, chosen, target);
          applySpot(sr);
        }
      }
    }
    card.style.top = Math.round(chosen.top) + 'px';
    card.style.left = Math.round(chosen.left) + 'px';
    card.style.right = 'auto';
    card.style.bottom = 'auto';
    if (target && sr && !spot.hidden) {
      var placed = card.getBoundingClientRect();
      var live = visibleSpotOf(target);
      if (overlapArea(placed, live) > 0) {
        var moved = null;
        var topBox2 = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
        var botBox2 = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
        if (overlapArea(placed, topBox2) > 1 && overlapArea(botBox2, live) === 0) moved = botBox2;
        else if (overlapArea(topBox2, live) === 0) moved = topBox2;
        else if (overlapArea(botBox2, live) === 0) moved = botBox2;
        if (moved) {
          card.style.top = Math.round(moved.top) + 'px';
          card.style.left = Math.round(moved.left) + 'px';
          placed = card.getBoundingClientRect();
        }
        if (overlapArea(placed, live) > 0) applySpot(keepSpotOnTarget(live, placed, target));
        else applySpot(live);
      } else {
        applySpot(live);
      }
    }
  }

  function stickyHeaderOffset() {
    var off = 8;
    var nodes = document.querySelectorAll('header, .topbar, .site-header');
    for (var i = 0; i < nodes.length; i++) {
      var st = window.getComputedStyle(nodes[i]);
      if (st.position !== 'fixed' && st.position !== 'sticky') continue;
      var r = nodes[i].getBoundingClientRect();
      if (r.height > 0 && r.top <= 4) off = Math.max(off, Math.ceil(r.bottom) + 8);
    }
    return off;
  }

  function maxScrollY() {
    var h = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0);
    return Math.max(0, h - window.innerHeight);
  }

  function scrollWindowTo(y) {
    var top = Math.max(0, Math.min(maxScrollY(), y));
    try { window.scrollTo({ top: top, left: window.scrollX || 0, behavior: 'auto' }); }
    catch (e) { window.scrollTo(0, top); }
  }

  function syncCompact(target) {
    if (!card) return;
    var tall = false;
    if (target && target.getBoundingClientRect) {
      var r = target.getBoundingClientRect();
      tall = r.height > window.innerHeight * 0.55;
    }
    card.classList.toggle('qg-tour-compact', !!tall);
  }

  function layoutMode(target) {
    syncCompact(target);
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var cw = card.offsetWidth || 360;
    var ch = card.offsetHeight || 220;
    var gap = 18;
    var head = stickyHeaderOffset();
    var r = target.getBoundingClientRect();
    var side = (r.right + gap + cw <= vw - 8) || (r.left - gap - cw >= 8);
    if (side && r.height <= vh - head - 16) return 'side';
    if (r.height + ch + gap + head + 16 <= vh) return 'stack';
    var roomBelowCardTop = (vh - 8) - (head + ch + gap);
    var roomAboveCardBottom = (vh - ch - 8 - gap) - head;
    if (roomBelowCardTop >= roomAboveCardBottom) return 'cardTop';
    return 'cardBottom';
  }

  function scrollTargetIntoView(target) {
    if (!target || !target.getBoundingClientRect) return;
    var r = target.getBoundingClientRect();
    var docTop = r.top + (window.scrollY || window.pageYOffset || 0);
    var vh = window.innerHeight;
    var ch = card.offsetHeight || 220;
    var gap = 18;
    var head = stickyHeaderOffset();
    var mode = layoutMode(target);
    var desiredViewportTop;
    if (mode === 'side') {
      var free = vh - head;
      desiredViewportTop = head + Math.max(8, (free - r.height) / 2);
      if (r.height > free - 16) desiredViewportTop = head + 8;
    } else if (mode === 'stack') {
      desiredViewportTop = head + 8;
    } else if (mode === 'cardTop') {
      desiredViewportTop = head + ch + gap;
    } else {
      desiredViewportTop = head + 8;
    }
    scrollWindowTo(docTop - desiredViewportTop);
  }

  var planetZoomSaved = null;
  function restorePlanetGrid() {
    var grid = document.getElementById('planet-grid');
    if (!grid || planetZoomSaved === null) return;
    grid.style.zoom = planetZoomSaved;
    planetZoomSaved = null;
  }
  function fitPlanetGrid(target) {
    var s = step();
    var grid = document.getElementById('planet-grid');
    if (!grid || !s || (s.id !== 'mg-planets' && s.id !== 'mg-continue') || window.innerWidth < 900) {
      restorePlanetGrid();
      return;
    }
    if (planetZoomSaved === null) planetZoomSaved = grid.style.zoom || '';
    grid.style.zoom = planetZoomSaved;
    var cardBottom = card.getBoundingClientRect().bottom || 320;
    var avail = window.innerHeight - cardBottom - 32;
    var h = grid.getBoundingClientRect().height;
    if (h > avail && avail > 180) {
      var scale = Math.max(0.52, Math.min(1, avail / h));
      grid.style.zoom = String(scale);
    }
  }

  function scrollToTarget(done) {
    var s = step();
    var target = null;
    if (s && typeof s.target === 'function') {
      try { target = s.target(); } catch (e) { target = null; }
    }
    syncCompact(target);
    scrollTargetIntoView(target);
    place();
    fitPlanetGrid(target);
    scrollTargetIntoView(target);
    place();
    var settle = function () {
      var again = null;
      if (s && typeof s.target === 'function') {
        try { again = s.target(); } catch (e) { again = null; }
      }
      scrollTargetIntoView(again || target);
      place();
      if (done) done();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () { requestAnimationFrame(settle); });
    }
    setTimeout(settle, 350);
  }

  function pickerHtml(collapsed) {
    var buttons = '<button type="button" data-tour-jump="here">This page</button>' +
      '<button type="button" data-tour-jump="index">Main Gate</button>' +
      '<button type="button" data-tour-jump="network">Mission Control</button>' +
      '<button type="button" data-tour-jump="angel">Angel DAO</button>' +
      '<button type="button" data-tour-jump="full">Full 3-page tour</button>';
    if (collapsed) {
      return '<details class="qg-tour-pages"><summary>Pages</summary><div class="qg-tour-picker" aria-label="Choose a tour">' + buttons + '</div></details>';
    }
    return '<div class="qg-tour-picker" aria-label="Choose a tour">' + buttons + '</div>';
  }

  function render() {
    var list = steps();
    var s = step();
    if (!s) return;
    var offset = state.page === 'network' ? 7 : state.page === 'angel' ? 11 : 0;
    var n = offset + state.index + 1;
    var total = 15;
    var pageMeta = PAGES[state.page];
    var pct = Math.round((n / total) * 100);
    var isLast = state.index === total - 1;
    var primary = 'Next →';
    if (s.continueTo) primary = s.continueLabel;
    else if (s.finish) primary = 'Finish Tour';
    else if (isLast) primary = 'Finish Tour';

    var body = '';
    if (s.finish) {
      body = '<div class="qg-tour-celebrate"><div class="qg-tour-burst" aria-hidden="true">✦ ✧ ✦</div>' +
        '<h2 id="qg-tour-title">' + s.title + '</h2><p>' + s.body + '</p></div>';
    } else {
      body = '<h2 id="qg-tour-title">' + s.title + '</h2><p>' + s.body + '</p>';
    }
    if (s.prompt) body += '<div class="qg-tour-prompt">' + s.prompt + '</div>';

    var actions = '';
    if (s.finish) {
      actions = '<button type="button" class="qg-tour-btn" data-tour-replay>Replay Tour</button>' +
        '<button type="button" class="qg-tour-btn" data-tour-home>Back to Quantum Gate</button>' +
        '<button type="button" class="qg-tour-btn primary" data-tour-finish>Finish Tour</button>';
    } else {
      actions = '<button type="button" class="qg-tour-btn primary" data-tour-next>' + primary + '</button>';
    }

    card.innerHTML =
      '<div class="qg-tour-kicker">' +
        '<div class="qg-tour-badge">Step ' + n + ' of ' + total + ' · ' + pageMeta.badge + '</div>' +
        '<div class="qg-tour-voicebar">' +
          '<span class="qg-tour-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-voice aria-pressed="' + (state.voiceOn ? 'true' : 'false') + '">' + (state.voiceOn ? 'Voice On' : 'Muted') + '</button>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-replay-voice aria-label="Replay narration">Replay</button>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-close aria-label="Close tour">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="qg-tour-progress" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      pickerHtml(true) +
      body +
      '<div class="qg-tour-nav">' +
        '<button type="button" class="qg-tour-btn" data-tour-back' + (state.index === 0 ? ' disabled' : '') + '>← Back</button>' +
        '<div class="qg-tour-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="qg-tour-hint">Arrow keys move the guide. Esc closes it.</div>';

    bindCard();
  }

  function bindCard() {
    var nextBtn = card.querySelector('[data-tour-next]');
    if (nextBtn) nextBtn.addEventListener('click', next);
    var backBtn = card.querySelector('[data-tour-back]');
    if (backBtn) backBtn.addEventListener('click', back);
    var closeBtn = card.querySelector('[data-tour-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeTour(true); });
    var voiceBtn = card.querySelector('[data-tour-voice]');
    if (voiceBtn) voiceBtn.addEventListener('click', function () {
      setVoicePref(!state.voiceOn);
      if (!state.voiceOn) stopAudio();
      else playStepAudio();
      render();
      place();
      if (state.voiceOn) playStepAudio();
    });
    var replayVoice = card.querySelector('[data-tour-replay-voice]');
    if (replayVoice) replayVoice.addEventListener('click', function () { playStepAudio(); });
    var replay = card.querySelector('[data-tour-replay]');
    if (replay) replay.addEventListener('click', function () {
      state.mode = 'full';
      goPage('index', 0, 'full', true);
    });
    var finishBtn = card.querySelector('[data-tour-finish]');
    if (finishBtn) finishBtn.addEventListener('click', function () { closeTour(true); });
    var home = card.querySelector('[data-tour-home]');
    if (home) home.addEventListener('click', function () {
      stopAudio();
      writeSession(null);
      restoreBridge();
      if (currentPage() === 'index') closeTour(false);
      else location.href = './index.html';
    });
    $all('[data-tour-jump]', card).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jump = btn.getAttribute('data-tour-jump');
        if (jump === 'here') {
          state.mode = 'page';
          state.index = 0;
          showStep(true);
          return;
        }
        if (jump === 'full') {
          state.mode = 'full';
          goPage('index', 0, 'full', true);
          return;
        }
        state.mode = 'page';
        goPage(jump, 0, 'page', true);
      });
    });
  }

  function showStep(play) {
    var s = step();
    if (!s) return;
    if (typeof s.before === 'function') {
      try { s.before(); } catch (e) {}
    }
    render();
    saveProgress();
    setTimeout(function () {
      scrollToTarget();
      if (play) playStepAudio();
    }, 60);
  }

  function openAt(page, index, mode, play) {
    ensureDom();
    state.page = page;
    state.index = index || 0;
    state.mode = mode || 'page';
    state.open = true;
    root.hidden = false;
    if (launch) launch.hidden = true;
    hideWelcomePrompt();
    showStep(!!play);
  }

  function openPicker() {
    ensureDom();
    state.page = currentPage();
    state.index = 0;
    state.mode = 'page';
    state.open = true;
    root.hidden = false;
    if (launch) launch.hidden = true;
    hideWelcomePrompt();
    var pageMeta = PAGES[state.page];
    card.innerHTML =
      '<div class="qg-tour-kicker">' +
        '<div class="qg-tour-badge">Flight Guide · ' + pageMeta.label + '</div>' +
        '<div class="qg-tour-voicebar">' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-close aria-label="Close tour">✕</button>' +
        '</div>' +
      '</div>' +
      '<h2 id="qg-tour-title">Take the tour</h2>' +
      '<p>A short guided spin with a voice briefing. Start on this page, jump to another, or fly the full three-page tour.</p>' +
      pickerHtml() +
      '<div class="qg-tour-nav"><span></span><button type="button" class="qg-tour-btn primary" data-tour-start>Start Tour</button></div>' +
      '<div class="qg-tour-hint">Voice starts when you press Start Tour.</div>';
    spot.hidden = true;
    if (dim) dim.style.opacity = '1';
    var closeBtn = card.querySelector('[data-tour-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeTour(true); });
    var start = card.querySelector('[data-tour-start]');
    if (start) start.addEventListener('click', function () {
      openAt(currentPage(), 0, 'page', true);
    });
    $all('[data-tour-jump]', card).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jump = btn.getAttribute('data-tour-jump');
        if (jump === 'full') { goPage('index', 0, 'full', true); return; }
        if (jump === 'here') { openAt(currentPage(), 0, 'page', true); return; }
        goPage(jump, 0, 'page', true);
      });
    });
    place();
  }

  function goPage(page, index, mode, play) {
    var here = currentPage();
    if (page === here) {
      openAt(page, index, mode, play);
      return;
    }
    stopAudio();
    writeSession({ active: true, page: page, index: index || 0, mode: mode || 'page', resume: true, play: !!play });
    location.href = './' + PAGES[page].file + '?tour=1';
  }

  function next() {
    var list = steps();
    var s = step();
    if (!s) return;
    if (s.continueTo) {
      if (state.page === 'index') restoreBridge();
      goPage(s.continueTo, 0, 'full', true);
      return;
    }
    if (s.finish || state.index >= list.length - 1) {
      closeTour(true);
      return;
    }
    if (s.id === 'mg-transfer') restoreBridge();
    state.index += 1;
    showStep(true);
  }

  function back() {
    if (state.index <= 0) return;
    state.index -= 1;
    showStep(true);
  }

  function closeTour(restore) {
    restorePlanetGrid();
    stopAudio();
    state.open = false;
    if (root) root.hidden = true;
    if (launch) launch.hidden = false;
    if (restore) restoreBridge();
    writeSession(null);
  }

  function maybePulse() {
    if (!launch || languageGateOpen()) return;
    var done = false;
    try { done = localStorage.getItem(PULSE_KEY) === '1'; } catch (e) {}
    if (done) return;
    launch.classList.add('qg-tour-pulse');
    try { localStorage.setItem(PULSE_KEY, '1'); } catch (e) {}
    setTimeout(function () { if (launch) launch.classList.remove('qg-tour-pulse'); }, 5200);
  }

  function tourQuery() {
    try { return new URLSearchParams(location.search).get('tour') === '1'; } catch (e) { return false; }
  }

  function langStored() {
    try { return !!localStorage.getItem('qg_lang'); } catch (e) { return false; }
  }

  function promptSeen() {
    try { return localStorage.getItem('qg_tour_prompt_seen') === '1'; } catch (e) { return false; }
  }

  function markPromptSeen() {
    try { localStorage.setItem('qg_tour_prompt_seen', '1'); } catch (e) {}
  }

  function languageGatePresent() {
    return !!document.querySelector('#qg-lang-modal, #qg-language-modal, #language-modal, #qg-lang-gate, #qgLangGate, .qg-lang-gate, [data-qg-lang-modal], .qg-lang-modal, #qg-lang-overlay, script[src*="i18n.js"]');
  }

  function hideWelcomePrompt() {
    var el = document.getElementById('qg-tour-welcome');
    if (el) el.hidden = true;
  }

  function showWelcomePrompt() {
    if (state.open || tourQuery() || promptSeen()) return;
    if (languageGateOpen()) return;
    ensureDom();
    var el = document.getElementById('qg-tour-welcome');
    if (!el) {
      el = document.createElement('div');
      el.id = 'qg-tour-welcome';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'qg-tour-welcome-title');
      el.innerHTML =
        '<div class="qg-tour-welcome-card">' +
          '<div class="qg-tour-badge">Flight Guide</div>' +
          '<h2 id="qg-tour-welcome-title">Want a quick tour?</h2>' +
          '<p>Take a short guided spin around Quantum Gate, with a voice briefing for every stop.</p>' +
          '<div class="qg-tour-welcome-actions">' +
            '<button type="button" class="qg-tour-welcome-go" data-welcome-tour>Take the Tour</button>' +
            '<button type="button" class="qg-tour-welcome-skip" data-welcome-skip>Skip</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(el);
      el.querySelector('[data-welcome-tour]').addEventListener('click', function () {
        markPromptSeen();
        hideWelcomePrompt();
        state.mode = 'full';
        goPage('index', 0, 'full', true);
      });
      el.querySelector('[data-welcome-skip]').addEventListener('click', function () {
        markPromptSeen();
        hideWelcomePrompt();
      });
    }
    el.hidden = false;
  }

  function maybeWelcomePrompt() {
    if (state.open || tourQuery() || promptSeen()) return;
    if (languageGateOpen()) return;
    if (!langStored() && languageGatePresent()) return;
    showWelcomePrompt();
  }

  function boot() {
    ensureDom();
    state.voiceOn = voicePref();
    window.addEventListener('qg:language-chosen', function () {
      setTimeout(maybeWelcomePrompt, 60);
    });
    var saved = readSession();
    var here = currentPage();
    if ((!saved || !saved.active) && tourQuery()) {
      saved = { active: true, resume: true, page: here, index: 0, mode: 'full' };
    }
    if (saved && saved.active && saved.resume && saved.page === here) {
      var startIndex = Number(saved.index) || 0;
      var mode = saved.mode || 'full';
      writeSession({ active: true, page: here, index: startIndex, mode: mode });
      var tries = 0;
      (function waitGate() {
        if (languageGateOpen() && tries < 600) {
          tries += 1;
          setTimeout(waitGate, 250);
          return;
        }
        openAt(here, startIndex, mode, true);
        const unlock=()=>{ if(audio && audio.paused && state.open && state.voiceOn) playStepAudio(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
        window.addEventListener('pointerdown', unlock, {once:true});
        window.addEventListener('keydown', unlock, {once:true});
      })();
    } else {
      var pulseTries = 0;
      (function waitPulse() {
        if ((languageGateOpen() || (!langStored() && languageGatePresent())) && pulseTries < 600) {
          pulseTries += 1;
          setTimeout(waitPulse, 300);
          return;
        }
        maybePulse();
        maybeWelcomePrompt();
      })();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
