"use strict";
// Quantum Gate preview server: static files + read-only outside-liquidity quote proxy.
// Never logs or returns the upstream provider name, URLs, headers, keys, or stack traces.
const http = require("http");
const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");

const HOST = "127.0.0.1";
const PORT = Number(process.env.QG_PORT || 8799);
const WEBROOT = path.resolve(process.env.QG_WEBROOT || "C:\\bcdex\\quantum-gate-preview");
const SECRET_FILE = process.env.QG_SECRET_FILE || "C:\\bcdex\\quantum-gate-secrets\\outside-liquidity.env";
const UPSTREAM = "https://api.changenow.io/v2/exchange/estimated-amount";
const UPSTREAM_TIMEOUT_MS = 5000;
const CACHE_TTL_MS = 20000;
const CACHE_MAX = 500;
const RL_WINDOW_MS = 60000;
const RL_MAX = 30;
const RL_MAX_IPS = 5000;
const MAX_URL = 256;
const ALLOWED_ORIGINS = new Set(["https://quantumgate.bcdex.app", "https://starship.bcdex.app", "http://127.0.0.1:8799"]);
const TESTNET_ENGINE_URL = "file:///C:/bcdex-8chain-testnet-20261226/bridge-engine.mjs";
const TESTNET_CHAINS = new Set(["xrpl", "solana", "xahau", "stellar", "base_sepolia", "bnb_testnet", "hedera_testnet"]);
const TESTNET_STATUS_TTL_MS = 5000;
const TESTNET_MAX_BODY_BYTES = 1024;
const TESTNET_MIN_INTERVAL_MS = 10000;
const TESTNET_MAX_PER_MIN = 6;
let testnetEnginePromise = null;
let testnetStatusCache = { at: 0, data: null };
const testnetLocks = new Map();
const SPOKE_CHAINS = new Set(["solana", "xahau", "stellar", "base_sepolia", "bnb_testnet", "hedera_testnet"]);

function acquireTestnetLock(key) {
  if (testnetLocks.has(key)) return null;
  const owner = {};
  testnetLocks.set(key, owner);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (testnetLocks.get(key) === owner) testnetLocks.delete(key);
  };
}
function spokeOf(body) {
  const c = body.fromChain === "xrpl" ? body.toChain : body.fromChain;
  return typeof c === "string" && SPOKE_CHAINS.has(c) ? c : null;
}
function busyResponse(req, res) {
  return sendJson(req, res, 409, { ok: false, reason: "bridge_busy", message: "Another live testnet transfer is confirming. Please retry in a few seconds." });
}

// ---------- signed short-lived session / CSRF tokens ----------
const SESSION_SECRET = crypto.randomBytes(32);
const SESSION_TTL_MS = 10 * 60 * 1000;

function sessionMac(payload) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest();
}
function issueSession(origin) {
  const now = Date.now();
  const payload = Buffer.from(JSON.stringify({
    origin, iat: now, exp: now + SESSION_TTL_MS, nonce: crypto.randomBytes(16).toString("hex")
  })).toString("base64url");
  return { token: payload + "." + sessionMac(payload).toString("base64url"), issuedAt: now };
}
function verifySession(req) {
  const token = req.headers["x-qg-session"];
  if (typeof token !== "string" || token.length > 1024) return false;
  const parts = token.split(".");
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return false;
  try {
    const sig = Buffer.from(parts[1], "base64url");
    const expected = sessionMac(parts[0]);
    if (sig.length !== expected.length || !crypto.timingSafeEqual(sig, expected)) return false;
    const d = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const now = Date.now();
    return !!d && d.origin === req.headers.origin && ALLOWED_ORIGINS.has(d.origin) &&
      Number.isSafeInteger(d.iat) && Number.isSafeInteger(d.exp) &&
      d.exp - d.iat === SESSION_TTL_MS && d.iat <= now && now < d.exp &&
      typeof d.nonce === "string" && /^[a-f0-9]{32}$/.test(d.nonce);
  } catch (_) { return false; }
}
function requireSession(req, res) {
  if (verifySession(req)) return true;
  sendJson(req, res, 403, { ok: false, reason: "invalid_session", message: "A valid Quantum Gate session is required. Refresh the page and try again." });
  return false;
}
function handleSession(req, res) {
  if (userWalletLimited(clientIp(req), "session", 60)) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited" }, { "Retry-After": "60" });
  }
  const site = req.headers["sec-fetch-site"];
  if (site !== undefined && site !== "same-origin" && site !== "none") {
    return sendJson(req, res, 403, { ok: false, reason: "forbidden_origin" });
  }
  let origin = req.headers.origin;
  // Browsers normally omit Origin on same-origin GET requests.
  if (origin === undefined) {
    const host = String(req.headers.host || "").toLowerCase();
    if (host === "quantumgate.bcdex.app") origin = "https://quantumgate.bcdex.app";
    else if (host === "starship.bcdex.app") origin = "https://starship.bcdex.app";
    else if (host === "127.0.0.1:8799" || host === "127.0.0.1:" + PORT) origin = "http://127.0.0.1:8799";
  }
  if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
    return sendJson(req, res, 403, { ok: false, reason: "forbidden_origin" });
  }
  const s = issueSession(origin);
  return sendJson(req, res, 200, { ok: true, token: s.token, expiresAt: s.issuedAt + SESSION_TTL_MS, ttlMs: SESSION_TTL_MS });
}
const testnetRl = new Map(); // ip -> { lastAt, winStart, count }

function getTestnetEngine() {
  if (!testnetEnginePromise) testnetEnginePromise = import(TESTNET_ENGINE_URL);
  return testnetEnginePromise;
}

function testnetRateLimited(ip) {
  const now = Date.now();
  let e = testnetRl.get(ip);
  if (!e) {
    if (testnetRl.size >= RL_MAX_IPS) testnetRl.delete(testnetRl.keys().next().value);
    e = { lastAt: 0, winStart: now, count: 0 };
    testnetRl.set(ip, e);
  }
  if (now - e.lastAt < TESTNET_MIN_INTERVAL_MS) return { limited: true, retryAfter: Math.ceil((TESTNET_MIN_INTERVAL_MS - (now - e.lastAt)) / 1000) };
  if (now - e.winStart >= 60000) { e.winStart = now; e.count = 0; }
  if (e.count >= TESTNET_MAX_PER_MIN) return { limited: true, retryAfter: Math.ceil((60000 - (now - e.winStart)) / 1000) };
  e.lastAt = now;
  e.count++;
  return { limited: false, retryAfter: 0 };
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        if (size > maxBytes * 64) {
          reject(Object.assign(new Error("BODY_TOO_LARGE"), { status: 413 }));
          req.destroy();
        }
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) return reject(Object.assign(new Error("BODY_TOO_LARGE"), { status: 413 }));
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return reject(Object.assign(new Error("INVALID_JSON"), { status: 400 }));
        }
        resolve(parsed);
      } catch (_) {
        reject(Object.assign(new Error("INVALID_JSON"), { status: 400 }));
      }
    });
    req.on("error", () => reject(Object.assign(new Error("READ_ERROR"), { status: 400 })));
    req.on("aborted", () => reject(Object.assign(new Error("READ_ERROR"), { status: 400 })));
    req.on("close", () => {
      if (!req.complete) reject(Object.assign(new Error("READ_ERROR"), { status: 400 }));
    });
  });
}

async function handleTestnetStatus(req, res) {
  if (rateLimited(clientIp(req))) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited" }, { "Retry-After": "60" });
  }
  const now = Date.now();
  if (testnetStatusCache.data && now - testnetStatusCache.at < TESTNET_STATUS_TTL_MS) {
    return sendJson(req, res, 200, { ok: true, ...testnetStatusCache.data });
  }
  try {
    const engine = await getTestnetEngine();
    const data = await engine.getPublicStatus();
    testnetStatusCache = { at: Date.now(), data };
    return sendJson(req, res, 200, { ok: true, ...data });
  } catch (_) {
    return sendJson(req, res, 503, { ok: false, reason: "testnet_status_unavailable" });
  }
}

async function handleTestnetBridge(req, res) {
  const origin = req.headers.origin;
  if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
    return sendJson(req, res, 403, { ok: false, reason: "forbidden_origin" });
  }
  if (!requireSession(req, res)) return;
  const rlCheck = testnetRateLimited(clientIp(req));
  if (rlCheck.limited) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited", retryAfter: rlCheck.retryAfter }, { "Retry-After": String(rlCheck.retryAfter) });
  }
  // Acquire synchronously before the first await. The frontend declares the spoke
  // in X-QG-Chain; clients without that header use a separate admission lock.
  const declared = req.headers["x-qg-chain"];
  if (declared !== undefined && (typeof declared !== "string" || !SPOKE_CHAINS.has(declared))) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
  }
  let lockKey = declared ? "demo:" + declared : "demo:admission";
  let release = acquireTestnetLock(lockKey);
  if (!release) return busyResponse(req, res);
  let executed = false;
  try {
    return await runTestnetBridge(req, res, declared, (spoke) => {
      if (declared) return declared === spoke ? "ok" : "mismatch";
      const next = acquireTestnetLock("demo:" + spoke);
      if (!next) return "busy";
      release();
      release = next;
      lockKey = "demo:" + spoke;
      return "ok";
    }, () => { executed = true; });
  } finally {
    if (executed) {
      const ipEntry = testnetRl.get(clientIp(req));
      if (ipEntry) ipEntry.lastAt = Date.now();
    }
    release();
  }
}

async function runTestnetBridge(req, res, declared, bindLock, markExecuted) {
  let body;
  try {
    body = await readJsonBody(req, TESTNET_MAX_BODY_BYTES);
  } catch (e) {
    return sendJson(req, res, e.status || 400, { ok: false, reason: e.message === "BODY_TOO_LARGE" ? "payload_too_large" : "invalid_request" });
  }
  const allowedKeys = new Set(["fromChain", "toChain", "amount"]);
  for (const k of Object.keys(body)) {
    if (!allowedKeys.has(k)) return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  }
  const { fromChain, toChain } = body;
  const amount = Number(body.amount);
  if (typeof fromChain !== "string" || typeof toChain !== "string" || !TESTNET_CHAINS.has(fromChain) || !TESTNET_CHAINS.has(toChain) || fromChain === toChain) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
  }
  if (fromChain !== "xrpl" && toChain !== "xrpl") {
    return sendJson(req, res, 400, { ok: false, reason: "must_route_via_xrpl_hub" });
  }
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 100 || amount > 25000000) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_amount" });
  }

  const bound = bindLock(spokeOf(body));
  if (bound === "mismatch") return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
  if (bound !== "ok") return busyResponse(req, res);
  markExecuted();
  try {
    const engine = await getTestnetEngine();
    const result = await engine.executeBridgeLeg(fromChain, toChain, amount);
    testnetStatusCache = { at: 0, data: null };
    return sendJson(req, res, 200, { ok: true, transfer: result });
  } catch (e) {
    const safeMsg = String(e && e.message || "bridge_execution_failed").replace(/s[A-Za-z0-9]{20,}|0x[a-fA-F0-9]{64}|S[A-Z0-9]{50,}/g, "[redacted]").slice(0, 180);
    return sendJson(req, res, 400, { ok: false, reason: "bridge_failed", message: safeMsg });
  }
}


// ---------- external testnet wallets ----------
const userWalletLimits = new Map();
function userWalletLimited(ip, group, max) {
  const now = Date.now();
  const key = group + ":" + ip;
  let e = userWalletLimits.get(key);
  if (!e || now - e.start >= 60000) {
    if (userWalletLimits.size >= RL_MAX_IPS) userWalletLimits.delete(userWalletLimits.keys().next().value);
    e = { start: now, count: 0 };
    userWalletLimits.set(key, e);
  }
  e.count++;
  return e.count > max;
}

function sendUserBridgeError(req, res, e) {
  if (e && e.safe && e.status) {
    return sendJson(req, res, e.status, { ok: false, reason: e.reason, message: e.message });
  }
  return sendJson(req, res, 503, { ok: false, reason: "testnet_unavailable", message: "The testnet service could not complete this request. If you already sent a transaction, keep its hash and retry verification." });
}

async function handleUserWallet(req, res, pathname) {
  const origin = req.headers.origin;
  if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
    return sendJson(req, res, 403, { ok: false, reason: "forbidden_origin" });
  }
  const routes = {
    "/api/testnet/bridge-user": { keys: ["fromChain", "toChain", "lockTxHash", "recipientAddress"], fn: "executeUserBridgeLeg", max: 2048 },
    "/api/testnet/bridge-user-prepare": { keys: ["fromChain", "toChain", "amount", "senderAddress", "recipientAddress", "wallet"], fn: "prepareUserBridge", max: 2048 },
    "/api/testnet/bridge-user-trustline": { keys: ["chain", "address", "wallet"], fn: "prepareTrustline", max: 2048 },
    "/api/testnet/bridge-user-stellar": { keys: ["intentId", "signedXdr"], fn: "submitStellar", max: 8192 },
    "/api/testnet/bridge-user-find": { keys: ["intentId"], fn: "findManual", max: 1024 },
    "/api/testnet/faucet-fuzzy": { keys: ["address"], fn: "faucetFuzzy", max: 1024 },
  };
  const route = routes[pathname];
  if (!requireSession(req, res)) return;
  const isBridge = route.fn === "executeUserBridgeLeg";
  const isFaucet = route.fn === "faucetFuzzy";
  const group = isBridge ? "bridge" : isFaucet ? "faucet" : "prepare";
  const ip = clientIp(req);
  const declared = req.headers["x-qg-chain"];
  if (isBridge && declared !== undefined && (typeof declared !== "string" || !SPOKE_CHAINS.has(declared))) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
  }

  let release = null;
  let busy = false;
  let held = false;
  // All initial lock acquisition happens synchronously, before reading the body.
  if (isBridge || isFaucet) {
    const initial = isFaucet ? "faucet" : declared ? "external:" + declared : "external:admission";
    release = acquireTestnetLock(initial);
    busy = !release;
    held = !!release;
  }
  try {
    if (busy && !isBridge) return busyResponse(req, res);
    let body;
    try {
      body = await readJsonBody(req, route.max);
    } catch (e) {
      return sendJson(req, res, e.status || 400, { ok: false, reason: e.message === "BODY_TOO_LARGE" ? "payload_too_large" : "invalid_request" });
    }
    const allowed = new Set([...route.keys, "network", "cluster", "environment", "chainId"]);
    if (Object.keys(body).some(k => !allowed.has(k))) {
      return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
    }
    for (const k of ["network", "cluster", "environment"]) {
      if (body[k] !== undefined && !["testnet", "devnet", "preprod"].includes(String(body[k]).toLowerCase())) {
        return sendJson(req, res, 400, { ok: false, reason: "testnet_only", message: "Quantum Gate only accepts testnet transactions." });
      }
    }
    if (body.chainId !== undefined && ![84532, 97, 296].includes(Number(body.chainId))) {
      return sendJson(req, res, 400, { ok: false, reason: "testnet_only", message: "Only supported EVM testnets are allowed." });
    }

    if (isBridge) {
      const spoke = spokeOf(body);
      if (declared && spoke !== declared) {
        return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
      }
      if (!declared) {
        // Legacy API clients: switch synchronously from the admission lock to the chain lock.
        if (release) { release(); release = null; }
        if (spoke) {
          release = acquireTestnetLock("external:" + spoke);
          busy = !release;
          held = held || !!release;
        }
      }
    }

    const engine = await getTestnetEngine();
    if (isBridge) engine.checkUserReplay(body);
    const max = isBridge ? 20 : isFaucet ? 5 : 60;
    if (userWalletLimited(ip, group, max)) {
      return sendJson(req, res, 429, { ok: false, reason: "rate_limited", message: "Too many requests. Please wait a minute and retry." }, { "Retry-After": "60" });
    }
    if (busy) return busyResponse(req, res);
    const result = await engine[route.fn](body, ip);
    if (isBridge) return sendJson(req, res, 200, { ok: true, transfer: result });
    return sendJson(req, res, 200, { ok: true, ...result });
  } catch (e) {
    return sendUserBridgeError(req, res, e);
  } finally {
    if (release) release();
    if (held) testnetStatusCache = { at: 0, data: null };
  }
}

// ---------- testnet buy, sell, and same-chain transfer ----------
const tradeRoutes = new Map([
  ["/api/testnet/swap", { fn: "executeDemoSwap", keys: ["chain", "side", "amount", "minReceive"], group: "demo" }],
  ["/api/testnet/swap-user", { fn: "executeUserSwap", keys: ["chain", "intentId", "txHash"], group: "external" }],
  ["/api/testnet/swap-prepare", { fn: "prepareSwap", keys: ["chain", "side", "amount", "minReceive", "senderAddress", "wallet"], group: "prepare" }],
  ["/api/testnet/transfer-prepare", { fn: "prepareTransfer", keys: ["chain", "asset", "amount", "senderAddress", "recipientAddress", "wallet"], group: "prepare" }],
  ["/api/testnet/transfer-demo", { fn: "executeDemoTransfer", keys: ["chain", "asset", "amount", "recipientAddress"], group: "demo" }],
  ["/api/testnet/trade-stellar", { fn: "submitTradeStellar", keys: ["chain", "intentId", "signedXdr"], group: "stellar", max: 8192 }],
  ["/api/testnet/trade-find", { fn: "findTradeManual", keys: ["chain", "intentId"], group: "find" }],
]);
const tradeDemoLimits = new Map();

async function handleTrade(req, res, pathname) {
  const origin = req.headers.origin;
  if (typeof origin !== "string" || !ALLOWED_ORIGINS.has(origin)) {
    return sendJson(req, res, 403, { ok: false, reason: "forbidden_origin" });
  }
  if (!requireSession(req, res)) return;
  const route = tradeRoutes.get(pathname);
  const chain = req.headers["x-qg-chain"];
  if (typeof chain !== "string" || !TESTNET_CHAINS.has(chain)) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_chains", message: "Choose a supported testnet chain." });
  }
  const ip = clientIp(req);
  const limits = { demo: 6, external: 20, prepare: 30, stellar: 20, find: 30 };
  if (userWalletLimited(ip, "trade-" + route.group, limits[route.group])) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited", message: "Too many requests. Please wait a minute and retry." }, { "Retry-After": "60" });
  }
  if (route.group === "demo") {
    const now = Date.now();
    const last = tradeDemoLimits.get(ip) || 0;
    if (now - last < 10000) {
      return sendJson(req, res, 429, { ok: false, reason: "rate_limited", message: "Please wait a few seconds before another demo action." }, { "Retry-After": "10" });
    }
    if (tradeDemoLimits.size >= RL_MAX_IPS) tradeDemoLimits.delete(tradeDemoLimits.keys().next().value);
    tradeDemoLimits.set(ip, now);
  }
  // Acquire synchronously before reading the request body.
  const release = acquireTestnetLock("trade-" + route.group + ":" + chain);
  if (!release) return busyResponse(req, res);
  try {
    let body;
    try {
      body = await readJsonBody(req, route.max || 2048);
    } catch (e) {
      return sendJson(req, res, e.status || 400, { ok: false, reason: e.message === "BODY_TOO_LARGE" ? "payload_too_large" : "invalid_request" });
    }
    const allowed = new Set([...route.keys, "network", "cluster", "environment", "chainId"]);
    if (Object.keys(body).some(k => !allowed.has(k))) {
      return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
    }
    if (body.chain !== chain) return sendJson(req, res, 400, { ok: false, reason: "invalid_chains" });
    for (const k of ["network", "cluster", "environment"]) {
      if (body[k] !== undefined && !["testnet", "devnet", "preprod"].includes(String(body[k]).toLowerCase())) {
        return sendJson(req, res, 400, { ok: false, reason: "testnet_only", message: "Quantum Gate only accepts testnet transactions." });
      }
    }
    if (body.chainId !== undefined) {
      const ids = { base_sepolia: 84532, bnb_testnet: 97, hedera_testnet: 296 };
      if (!ids[chain] || Number(body.chainId) !== ids[chain]) {
        return sendJson(req, res, 400, { ok: false, reason: "testnet_only", message: "Only the selected testnet is allowed." });
      }
    }
    const engine = await getTestnetEngine();
    const result = await engine[route.fn](body, ip);
    return sendJson(req, res, 200, { ok: true, ...result });
  } catch (e) {
    return sendUserBridgeError(req, res, e);
  } finally {
    release();
    if (["demo", "external"].includes(route.group)) testnetStatusCache = { at: 0, data: null };
  }
}

async function handlePoolQuote(req, res, url) {
  if (userWalletLimited(clientIp(req), "pool-quote", 90)) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited", message: "Too many quote requests. Please wait a minute." }, { "Retry-After": "60" });
  }
  const p = url.searchParams;
  for (const k of p.keys()) {
    if (!["chain", "side", "amount"].includes(k) || p.getAll(k).length !== 1) {
      return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
    }
  }
  try {
    const engine = await getTestnetEngine();
    const quote = await engine.poolQuote(Object.fromEntries(p));
    return sendJson(req, res, 200, { ok: true, quote });
  } catch (e) {
    return sendUserBridgeError(req, res, e);
  }
}

// Static allowlist: public chain code -> upstream currency/network. Never built from user input.
const CHAINS = new Map([
  ["sol", { currency: "sol", network: "sol" }],
  ["xrp", { currency: "xrp", network: "xrp" }],
  ["eth", { currency: "eth", network: "base" }],
  ["bnb", { currency: "bnb", network: "bsc" }],
  ["xlm", { currency: "xlm", network: "xlm" }],
  ["hbar", { currency: "hbar", network: "hbar" }],
]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".mp3": "audio/mpeg",
};
const NOCACHE_EXT = new Set([".html", ".css", ".js", ".json"]);
// Only these extensions are ever served.
const SERVE_EXT = new Set(Object.keys(MIME));

function loadKey() {
  try {
    const txt = fs.readFileSync(SECRET_FILE, "utf8");
    for (const line of txt.split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && /API_KEY$/.test(m[1])) {
        const v = m[2].replace(/^["']|["']$/g, "");
        if (v.length >= 16) return v;
      }
    }
  } catch (_) {}
  return null;
}
let API_KEY = loadKey();

const CSP_CONNECT = [
  "'self'", "https://quantumgate.bcdex.app",
  "https://api.dexscreener.com",
  "https://cloudflareinsights.com",
  "https://api.devnet.solana.com", "wss://api.devnet.solana.com",
  "wss://s.altnet.rippletest.net:51233", "https://s.altnet.rippletest.net:51234",
  "wss://xahau-test.net", "https://xahau-test.net",
  "https://horizon-testnet.stellar.org",
  "https://sepolia.base.org",
  "https://data-seed-prebsc-1-s1.binance.org:8545",
  "https://testnet.hashio.io",
];
function contentSecurityPolicy(scriptSources) {
  return [
    "default-src 'self'",
    "script-src " + ["'self'", "https://static.cloudflareinsights.com", ...(scriptSources || [])].join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src " + CSP_CONNECT.join(" "),
    "media-src 'self'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
const DEFAULT_CSP = contentSecurityPolicy([]);

function baseHeaders() {
  return {
    "Strict-Transport-Security": "max-age=31536000",
    "Content-Security-Policy": DEFAULT_CSP,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
}

function sendJson(req, res, status, obj, extra) {
  const body = JSON.stringify(obj);
  const h = Object.assign(baseHeaders(), {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
  }, extra || {});
  const origin = req.headers.origin;
  if (typeof origin === "string" && ALLOWED_ORIGINS.has(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Vary"] = "Origin";
  }
  res.writeHead(status, h);
  res.end(req.method === "HEAD" ? undefined : body);
}

function sendText(req, res, status, text, extra) {
  const h = Object.assign(baseHeaders(), {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(text),
  }, extra || {});
  res.writeHead(status, h);
  res.end(req.method === "HEAD" ? undefined : text);
}

// ---------- rate limiting ----------
const rl = new Map(); // ip -> { start, count }
function clientIp(req) {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && /^[0-9a-fA-F:.]{3,45}$/.test(cf)) return cf;
  return req.socket.remoteAddress || "unknown";
}
function rateLimited(ip) {
  const now = Date.now();
  let e = rl.get(ip);
  if (!e || now - e.start >= RL_WINDOW_MS) {
    if (rl.size >= RL_MAX_IPS) {
      for (const [k, v] of rl) { if (now - v.start >= RL_WINDOW_MS) rl.delete(k); }
      if (rl.size >= RL_MAX_IPS) rl.delete(rl.keys().next().value);
    }
    e = { start: now, count: 0 };
    rl.set(ip, e);
  }
  e.count++;
  return e.count > RL_MAX;
}

// ---------- quote cache ----------
const cache = new Map(); // key -> { at, estimatedAmount }
const inflight = new Map();
function cacheGet(key) {
  const e = cache.get(key);
  if (!e) return null;
  if (Date.now() - e.at >= CACHE_TTL_MS) { cache.delete(key); return null; }
  return e;
}
function cacheSet(key, estimatedAmount) {
  if (cache.size >= CACHE_MAX) {
    const now = Date.now();
    for (const [k, v] of cache) { if (now - v.at >= CACHE_TTL_MS) cache.delete(k); }
    while (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  }
  const e = { at: Date.now(), estimatedAmount };
  cache.set(key, e);
  return e;
}

async function upstreamQuote(from, to, amount) {
  if (!API_KEY) { API_KEY = loadKey(); if (!API_KEY) return null; }
  const f = CHAINS.get(from), t = CHAINS.get(to);
  const q = new URLSearchParams({
    fromCurrency: f.currency, toCurrency: t.currency,
    fromNetwork: f.network, toNetwork: t.network,
    fromAmount: String(amount), flow: "standard", type: "direct",
  });
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const r = await fetch(UPSTREAM + "?" + q.toString(), {
      method: "GET",
      redirect: "manual",
      signal: ac.signal,
      headers: { "x-changenow-api-key": API_KEY, "accept": "application/json" },
    });
    if (r.status !== 200) return null;
    const j = await r.json().catch(() => null);
    const n = Number(j && j.toAmount);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function handleQuote(req, res, url) {
  if (rateLimited(clientIp(req))) {
    return sendJson(req, res, 429, { ok: false, reason: "rate_limited" }, { "Retry-After": "60" });
  }
  const p = url.searchParams;
  const allowedParams = new Set(["from", "to", "amount"]);
  for (const k of p.keys()) {
    if (!allowedParams.has(k) || p.getAll(k).length !== 1) return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  }
  const from = p.get("from"), to = p.get("to"), amountRaw = p.get("amount");
  if (typeof from !== "string" || typeof to !== "string" || typeof amountRaw !== "string") {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  }
  if (!/^[a-z]{2,5}$/.test(from) || !/^[a-z]{2,5}$/.test(to)) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  }
  if (!CHAINS.has(from) || !CHAINS.has(to)) {
    // Known-but-unsupported worlds (e.g. xahau, midnight) get a clean fallback signal.
    if (/^(xahau|xah|midnight|night|base|solana|xrpl|stellar|hedera|bnb)$/.test(from) || /^(xahau|xah|midnight|night|base|solana|xrpl|stellar|hedera|bnb)$/.test(to)) {
      return sendJson(req, res, 200, { ok: false, reason: "pair_unavailable" });
    }
    return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  }
  if (from === to) return sendJson(req, res, 400, { ok: false, reason: "invalid_request" });
  if (!/^\d{1,8}(\.\d{1,18})?$/.test(amountRaw)) return sendJson(req, res, 400, { ok: false, reason: "invalid_amount" });
  let amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount < 0.0001 || amount > 10000000) {
    return sendJson(req, res, 400, { ok: false, reason: "invalid_amount" });
  }
  amount = Math.round(amount * 1e6) / 1e6;
  if (amount < 0.0001) return sendJson(req, res, 400, { ok: false, reason: "invalid_amount" });

  const key = from + "|" + to + "|" + amount.toFixed(6);
  const hit = cacheGet(key);
  if (hit) {
    return sendJson(req, res, 200, { ok: true, from, to, fromAmount: amount, estimatedAmount: hit.estimatedAmount, source: "outside_liquidity", cachedAt: new Date(hit.at).toISOString() });
  }
  let pr = inflight.get(key);
  if (!pr) {
    pr = upstreamQuote(from, to, amount).finally(() => inflight.delete(key));
    inflight.set(key, pr);
  }
  const est = await pr;
  if (est === null) return sendJson(req, res, 200, { ok: false, reason: "pair_unavailable" });
  const e = cacheSet(key, est);
  return sendJson(req, res, 200, { ok: true, from, to, fromAmount: amount, estimatedAmount: est, source: "outside_liquidity", cachedAt: new Date(e.at).toISOString() });
}

// ---------- static ----------
function insideRoot(p) {
  const rootCmp = process.platform === "win32" ? WEBROOT.toLowerCase() : WEBROOT;
  const pCmp = process.platform === "win32" ? p.toLowerCase() : p;
  return pCmp === rootCmp || pCmp.startsWith(rootCmp + path.sep);
}

async function handleStatic(req, res, rawPath) {
  let decoded;
  try { decoded = decodeURIComponent(rawPath); } catch (_) { return sendText(req, res, 400, "Bad request"); }
  if (decoded.includes("\0") || rawPath.includes("\0") || /%00/i.test(rawPath)) return sendText(req, res, 400, "Bad request");
  if (decoded.includes("\\") || decoded.includes(":")) return sendText(req, res, 403, "Forbidden");
  const segs = decoded.split("/");
  for (const s of segs) {
    if (s === ".." || s === "." ) return sendText(req, res, 403, "Forbidden");
    if (s.startsWith(".")) return sendText(req, res, 403, "Forbidden");
  }
  let rel = decoded.replace(/^\/+/, "");
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const resolved = path.resolve(WEBROOT, rel);
  if (!insideRoot(resolved)) return sendText(req, res, 403, "Forbidden");
  const ext = path.extname(resolved).toLowerCase();
  if (!SERVE_EXT.has(ext)) return sendText(req, res, 404, "Not found");
  try {
    // Reject symlinks anywhere on the path and anything whose real path escapes the root.
    const parts = path.relative(WEBROOT, resolved).split(path.sep);
    let cur = WEBROOT;
    for (const part of parts) {
      cur = path.join(cur, part);
      const st = await fsp.lstat(cur);
      if (st.isSymbolicLink()) return sendText(req, res, 403, "Forbidden");
    }
    const real = await fsp.realpath(resolved);
    const realRoot = await fsp.realpath(WEBROOT);
    const rr = process.platform === "win32" ? realRoot.toLowerCase() : realRoot;
    const rp = process.platform === "win32" ? real.toLowerCase() : real;
    if (!(rp === rr || rp.startsWith(rr + path.sep))) return sendText(req, res, 403, "Forbidden");
    const st = await fsp.stat(real);
    if (!st.isFile()) return sendText(req, res, 404, "Not found");
    if (ext === ".html") {
      // Hash the exact inline scripts served, avoiding 'unsafe-inline' for scripts.
      const content = await fsp.readFile(real);
      const html = content.toString("utf8");
      const hashes = [];
      const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
      let m;
      while ((m = scriptRe.exec(html)) !== null) {
        if (/\bsrc\s*=/i.test(m[1])) continue;
        // Browsers normalize CRLF before hashing inline scripts.
        const normalized = m[2].replace(/\r\n?/g, "\n");
        hashes.push("'sha256-" + crypto.createHash("sha256").update(normalized, "utf8").digest("base64") + "'");
      }
      const h = Object.assign(baseHeaders(), {
        "Content-Type": MIME[ext],
        "Content-Length": content.length,
        "Cache-Control": "no-cache",
        "Content-Security-Policy": contentSecurityPolicy(hashes),
      });
      res.writeHead(200, h);
      return res.end(req.method === "HEAD" ? undefined : content);
    }
    const h = Object.assign(baseHeaders(), {
      "Content-Type": MIME[ext],
      "Content-Length": st.size,
      "Cache-Control": NOCACHE_EXT.has(ext) ? "no-cache" : "public, max-age=300",
    });
    res.writeHead(200, h);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(real).on("error", () => res.destroy()).pipe(res);
  } catch (_) {
    return sendText(req, res, 404, "Not found");
  }
}

const server = http.createServer((req, res) => {
  Promise.resolve().then(async () => {
    const rawUrl = req.url || "/";
    if (rawUrl.length > MAX_URL) return sendText(req, res, 414, "URI too long");
    if (!rawUrl.startsWith("/")) return sendText(req, res, 400, "Bad request");
    const requestHost = String(req.headers.host || "").toLowerCase().split(":")[0];
    if (requestHost === "starship.bcdex.app") {
      const redirectStatus = (req.method === "GET" || req.method === "HEAD") ? 301 : 308;
      res.writeHead(redirectStatus, Object.assign(baseHeaders(), { "Location": "https://quantumgate.bcdex.app" + rawUrl, "Cache-Control": "no-store" }));
      return res.end();
    }
    let url;
    try { url = new URL(rawUrl, "http://127.0.0.1"); } catch (_) { return sendText(req, res, 400, "Bad request"); }
    if (url.pathname === "/api/testnet/bridge") {
      if (req.method !== "POST") return sendText(req, res, 405, "Method not allowed", { "Allow": "POST" });
      return handleTestnetBridge(req, res);
    }
    if (["/api/testnet/bridge-user", "/api/testnet/bridge-user-prepare", "/api/testnet/bridge-user-trustline", "/api/testnet/bridge-user-stellar", "/api/testnet/bridge-user-find", "/api/testnet/faucet-fuzzy"].includes(url.pathname)) {
      if (req.method !== "POST") return sendText(req, res, 405, "Method not allowed", { "Allow": "POST" });
      return handleUserWallet(req, res, url.pathname);
    }
    if (tradeRoutes.has(url.pathname)) {
      if (req.method !== "POST") return sendText(req, res, 405, "Method not allowed", { "Allow": "POST" });
      return handleTrade(req, res, url.pathname);
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendText(req, res, 405, "Method not allowed", { "Allow": "GET, HEAD" });
    }
    if (url.pathname === "/api/testnet/pool-quote") return handlePoolQuote(req, res, url);
    if (url.pathname === "/testnet.html" || url.pathname === "/testnet") {
      res.writeHead(302, Object.assign(baseHeaders(), { "Location": "/", "Cache-Control": "no-store" }));
      return res.end();
    }
    if (url.pathname === "/api/outside-quote") return handleQuote(req, res, url);
    if (url.pathname === "/api/testnet/status") return handleTestnetStatus(req, res);
    if (url.pathname === "/api/testnet/session") {
      if (req.method !== "GET") return sendText(req, res, 405, "Method not allowed", { "Allow": "GET" });
      return handleSession(req, res);
    }
    if (url.pathname === "/api/testnet/wallet-config") {
      if (userWalletLimited(clientIp(req), "wallet-config", 30)) {
        return sendJson(req, res, 429, { ok: false, reason: "rate_limited", message: "Too many requests. Please wait a minute and retry." }, { "Retry-After": "60" });
      }
      try {
        const engine = await getTestnetEngine();
        return sendJson(req, res, 200, { ok: true, ...engine.getUserBridgeConfig() });
      } catch (_) {
        return sendJson(req, res, 503, { ok: false, reason: "testnet_unavailable" });
      }
    }
    if (url.pathname.startsWith("/api/")) return sendJson(req, res, 404, { ok: false, reason: "not_found" });
    return handleStatic(req, res, url.pathname);
  }).catch(() => {
    try { if (!res.headersSent) sendText(req, res, 500, "Server error"); else res.destroy(); } catch (_) {}
  });
});
server.headersTimeout = 10000;
server.requestTimeout = 45000;
server.maxHeadersCount = 50;
server.on("clientError", (err, socket) => { try { socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"); } catch (_) {} });
server.listen(PORT, HOST, () => { console.log("quantum-gate server listening on " + HOST + ":" + PORT + " keyLoaded=" + (API_KEY ? "yes" : "no")); });

