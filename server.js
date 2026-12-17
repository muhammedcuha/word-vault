const http = require("http"),
  fs = require("fs"),
  os = require("os"),
  path = require("path");
const { fresh, token, act, tick, view } = require("./game");
const dir = process.env.WV_DATA || path.join(__dirname, "data");
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, "state.json"),
  adminFile = path.join(dir, "admin.key");
const admin = fs.existsSync(adminFile)
  ? fs.readFileSync(adminFile, "utf8")
  : token();
if (!/^[a-f0-9]{48}$/.test(admin)) throw Error("Yönetici anahtarı bozuk");
fs.writeFileSync(adminFile, admin);
let g = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : fresh();
function save(x) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(x), { flush: true });
  fs.renameSync(file + ".tmp", file);
  g = x;
}
function log(e) {
  let msg = new Date().toISOString() + " " + e.stack + "\n";
  console.error(msg);
  try {
    fs.appendFileSync(path.join(dir, "errors.log"), msg);
  } catch {}
}
function advance() {
  if (!g.pause && g.until && g.until <= Date.now()) {
    let x = structuredClone(g);
    tick(x, Date.now());
    save(x);
  }
}
function csv() {
  let list = [
    [
      "Tur",
      "Takım",
      "Öğrenci",
      "Kelime",
      "Cevap",
      "Doğru",
      "Süre (ms)",
      "Puan",
    ],
    ...g.history.map((r) => [
      r.round,
      r.team,
      r.player,
      r.word,
      r.value,
      r.correct ? "Evet" : "Hayır",
      r.ms,
      r.points,
    ]),
  ];
  return (
    "\ufeff" +
    list
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v ?? "")
                .replace(/^([=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
const pages = {
  "/": "index.html",
  "/admin": "index.html",
  "/display": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
  "/rules.js": "rules.js",
  "/rules.css": "rules.css",
  "/fonts.css": "fonts.css",
  "/book.js": "book.js",
};
const seen = new Map(),
  contacts = new Map();
function snapshot(key, isAdmin, now) {
  let state = view(g, key, isAdmin, now);
  for (let team of g.teams)
    for (let p of team.players) if (p.key === key) contacts.set(p.id, now);
  if (isAdmin)
    for (let team of state.teams)
      for (let p of team.players)
        p.connected = now - (contacts.get(p.id) || 0) < 5000;
  return state;
}
const server = http.createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (data, status = 200, type = "application/json") => {
    res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
    res.end(typeof data === "string" ? data : JSON.stringify(data));
  };
  try {
    let url = req.url;
    if (Object.hasOwn(pages, url))
      return send(
        fs.readFileSync(path.join(__dirname, "public", pages[url]), "utf8"),
        200,
        url.endsWith("js")
          ? "text/javascript"
          : url.endsWith("css")
            ? "text/css"
            : "text/html",
      );
    if (url === "/health")
      return send({ ok: true, service: "word-vault", version: "2.2" });
    let key = req.headers["x-token"] || "",
      isAdmin = key === admin;
    if (url === "/report" && isAdmin) return send(csv(), 200, "text/csv");
    if (url !== "/api") return send({}, 404);
    let b;
    if (req.method === "POST") {
      if (
        req.headers["content-type"] !== "application/json" ||
        (req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host)
      )
        return send({}, 403);
      let raw = "";
      req.setEncoding("utf8");
      for await (let c of req) {
        raw += c;
        if (raw.length > 4096) return send({}, 413);
      }
      try {
        b = JSON.parse(raw);
      } catch {
        return send({}, 400);
      }
      if (
        !b ||
        typeof b.idempotency !== "string" ||
        !/^\w{20,80}$/.test(b.idempotency)
      )
        return send({}, 400);
    }
    advance();
    if (b) {
      const id = key + ":" + b.idempotency;
      if (seen.has(id)) return send({ error: "İstek zaten işlendi" }, 409);
      let x = structuredClone(g),
        now = Date.now();
      if (tick(x, now)) save(x);
      else {
        let joined = act(x, b, key, isAdmin, now);
        if (b.action === "reset")
          fs.copyFileSync(
            file,
            path.join(dir, "archive-" + Date.now() + ".json"),
          );
        save(x);
        if (joined) key = joined;
        seen.set(id, true);
        if (seen.size > 4096) seen.delete(seen.keys().next().value);
        return send({ ...snapshot(key, isAdmin, now), key: joined });
      }
      return send({ error: "Süre doldu" }, 409);
    }
    send(snapshot(key, isAdmin, Date.now()));
  } catch (e) {
    if (!e.status) log(e);
    send(
      { error: e.status ? e.message : "Sunucu hatası, kayıtları kontrol edin" },
      e.status || 500,
    );
  }
});
server.on("error", (e) => {
  log(e);
  process.exit(1);
});
server.listen(
  Number(process.env.PORT || 3010),
  process.env.WV_HOST || "0.0.0.0",
  () => {
    if (g.until && !g.pause) {
      g.pause = Math.max(1, g.until - Date.now());
      g.epoch++;
    }
    save(g);
    setInterval(() => {
      try {
        advance();
      } catch (e) {
        log(e);
      }
    }, 100);
    let port = server.address().port;
    if (!process.env.WV_LAUNCH)
      console.log("Moderatör http://127.0.0.1:" + port + "/admin#" + admin);
    for (let a of Object.values(os.networkInterfaces()).flat())
      if (a.family === "IPv4" && !a.internal)
        console.log("Öğrenci http://" + a.address + ":" + port);
    console.log("Oda " + g.room);
  },
);
