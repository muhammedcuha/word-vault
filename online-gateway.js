// İnternet tüneli yalnız bu öğrenci sunucusuna bağlanır. Ana oyun ve
// moderatörün dosyaları, raporu ve yetkileri yerel ağda kalır.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { isIP } = require("node:net");

const staticFiles = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/rules.js": "rules.js",
  "/rules.css": "rules.css",
};
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
};
const studentActions = {
  join: ["name", "team", "room"],
  name: ["name"],
  draft: ["value", "seq"],
  submit: ["value"],
  buy: ["letter"],
};
const keyPattern = /^[a-f0-9]{48}$/;
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const guest = {
  guest: true,
  admin: false,
  game: "join",
  phase: "lobby",
  round: 0,
  epoch: 0,
  remaining: 0,
  paused: false,
  teams: [
    { id: "A", name: "Yeşil", players: [] },
    { id: "B", name: "Mavi", players: [] },
  ],
};

function webOrigin(value) {
  if (!value) return "";
  const url = new URL(value);
  if (url.protocol !== "https:" || url.href !== url.origin + "/")
    throw Error("İnternet adresi yalnızca HTTPS ve alan adını içermeli.");
  return url.origin;
}
function isPlayer(state) {
  return (
    state.admin === false &&
    !state.room &&
    state.teams.some((t) => t.mine && t.players.some((p) => p.me))
  );
}
// Genel sınır, değişik IP adreslerinden gelen istekleri de kapsar. Aynı okul
// IP'sini paylaşan 19 tarayıcı art arda bağlanabilir.
function budget(max, interval) {
  const entries = new Map();
  return (id) => {
    const now = Date.now();
    let entry = entries.get(id);
    if (!entry || now >= entry.until) {
      if (entries.size >= 1024) {
        for (const [k, v] of entries) if (now >= v.until) entries.delete(k);
        if (entries.size >= 1024 && !entry) return false;
      }
      entry = { until: now + interval, count: 0 };
      entries.set(id, entry);
    }
    return ++entry.count <= max;
  };
}
async function readRequest(req) {
  if (
    !/^application\/json(?:;\s*charset=utf-8)?$/i.test(
      req.headers["content-type"] || "",
    )
  )
    return;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return;
  }
}

function createGateway({
  origin = "http://127.0.0.1:3010",
  publicOrigin = "",
  corsOrigin = new URL(require("./online/project.json").site || "https://wordvault.cuha.tr/").origin,
} = {}) {
  const local = new URL(origin);
  if (
    local.protocol !== "http:" ||
    local.hostname !== "127.0.0.1" ||
    local.href !== local.origin + "/"
  )
    throw Error("Oyun sunucusu aynı bilgisayarda, 127.0.0.1 üzerinde olmalı.");
  const bridge = webOrigin(corsOrigin);
  const fixedDomain =
    typeof publicOrigin === "function" ? null : webOrigin(publicOrigin);
  const assets = new Map(
    Object.entries(staticFiles).map(([route, file]) => [
      route,
      {
        type: types[path.extname(file)],
        data: fs.readFileSync(path.join(__dirname, "public", file)),
      },
    ]),
  );
  const allRequests = budget(450, 1000);
  const requests = budget(240, 1000);
  const allJoins = budget(90, 60000);
  const joins = budget(38, 60000);
  async function localRequest(route, token = "", body) {
    // İstemci başlıkları, URL'si ve çerezleri yerel sunucuya aktarılmaz.
    const reply = await fetch(local.origin + route, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", "x-token": token },
      redirect: "error",
      signal: AbortSignal.timeout(2500),
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: reply.status, data: await reply.json() };
  }
  const server = http.createServer(
    { requestTimeout: 10000, headersTimeout: 7000, maxHeaderSize: 16384 },
    async (req, res) => {
      const send = (status, data = {}, type = "application/json") => {
        res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
        res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data));
      };
      const deny = () => send(403, { error: "İşlem için yetki yok." });
      const limited = () => {
        res.setHeader("Retry-After", "60");
        send(429, { error: "Çok fazla istek. Lütfen biraz bekleyin." });
      };
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Vary", "Origin");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
      );
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      try {
        if (!loopback.has(req.socket.remoteAddress)) return deny();
        const domain = fixedDomain ?? webOrigin(publicOrigin());
        const host = req.headers.host;
        const localHost = ["127.0.0.1", "localhost", "[::1]"].some(
          (ip) => host === ip + ":" + req.socket.localPort,
        );
        if (!localHost && (!domain || host !== new URL(domain).host))
          return deny();
        const from = req.headers.origin;
        const route = req.url;
        const api = route === "/api" || route === "/health";
        if (from !== undefined) {
          if (
            !from ||
            (from !== domain &&
              !(api && from === bridge) &&
              !(localHost && from === "http://" + host))
          )
            return deny();
          if (api) res.setHeader("Access-Control-Allow-Origin", from);
        }
        if (req.method === "OPTIONS" && api && from) {
          res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
          res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, X-Token",
          );
          res.setHeader("Access-Control-Max-Age", "600");
          return send(204);
        }
        if (
          req.method !== "GET" &&
          !(route === "/api" && req.method === "POST")
        )
          return send(405);
        if (!api) {
          const asset = assets.get(route);
          return asset ? send(200, asset.data, asset.type) : send(404);
        }
        const cf = req.headers["cf-connecting-ip"];
        const source = isIP(cf || "") ? cf : req.socket.remoteAddress;
        if (!allRequests("*") || !requests(source)) return limited();
        if (route === "/health") {
          const { status, data } = await localRequest("/health");
          if (status !== 200 || !data.ok || data.service !== "word-vault")
            throw Error();
          return send(200, { ok: true, service: "word-vault-student" });
        }
        const rawKey = req.headers["x-token"];
        const token = keyPattern.test(rawKey || "") ? rawKey : "";
        if (req.method === "GET") {
          if (!token) return send(200, guest);
          const { status, data } = await localRequest("/api", token);
          if (status !== 200) throw Error();
          return send(200, isPlayer(data) ? data : guest);
        }
        const input = await readRequest(req);
        if (
          !input ||
          typeof input.action !== "string" ||
          !Object.hasOwn(studentActions, input.action)
        )
          return deny();
        const { action, idempotency, game, round, phase, epoch } = input;
        if (typeof idempotency !== "string" || !/^\w{20,80}$/.test(idempotency))
          return send(400, { error: "Geçersiz istek." });
        if (action === "join") {
          if (!allJoins("*") || !joins(source)) return limited();
        } else if (!token) return deny();
        // Öğrenci yetkisi her işlemden önce yeniden kontrol edilir. Sıfırlama
        // sonrasında eski oturumla yeni bir odaya katılmak mümkündür.
        const { status, data: state } = await localRequest("/api", token);
        if (status !== 200) throw Error();
        if (state.admin) return deny();
        const body = { action, idempotency, game, round, phase, epoch };
        if (action === "join") {
          if (isPlayer(state)) return deny();
          for (const field of ["game", "round", "phase", "epoch"])
            body[field] = state[field];
        } else if (!isPlayer(state)) return deny();
        for (const field of studentActions[action]) body[field] = input[field];
        const reply = await localRequest(
          "/api",
          action === "join" ? "" : token,
          body,
        );
        if ([400, 409].includes(reply.status))
          return send(reply.status, {
            error: reply.data.error || "İstek reddedildi.",
          });
        if (reply.status !== 200 || !isPlayer(reply.data)) throw Error();
        return send(200, reply.data);
      } catch {
        if (!res.headersSent)
          send(503, { ok: false, error: "Oyun sunucusuna ulaşılamıyor." });
      }
    },
  );
  server.setTimeout(12000);
  server.maxConnections = 256;
  return server;
}
module.exports = { createGateway };
