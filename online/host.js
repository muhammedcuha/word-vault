"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const { once } = require("node:events");
const { createGateway } = require("../online-gateway");
// Öğrenci sayfasının adresi online/project.json içindeki "site" alanından gelir (varsayılan: https://wordvault.cuha.tr/)
const portal = new URL(require("./project.json").site || "https://wordvault.cuha.tr/").origin + "/";
const root = path.join(__dirname, "..");
const exe = path.join(root, "bin", "cloudflared.exe");
const statusFile = path.join(root, "data", "online-host.json");
const stopFile = path.join(root, "data", "online-stop");
const port = Number(process.env.PORT || 3010);
const origin = "http://127.0.0.1:" + port;
const read = () => {
  try {
    return JSON.parse(fs.readFileSync(statusFile, "utf8"));
  } catch {
    return {};
  }
};
const live = (info) => {
  if (!info.pid) return false;
  try {
    process.kill(info.pid, 0);
    return true;
  } catch {
    return false;
  }
};
async function get(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      ...options,
    });
  } catch (e) {
    throw new Error(
      new URL(url).host +
        " bağlantısı kurulamadı. " +
        (e.cause?.code || e.name),
      { cause: e.cause },
    );
  }
  if (!response.ok)
    throw Error("HTTP " + response.status + " · " + new URL(url).hostname);
  return response.json();
}
async function announce(endpoint) {
  const { packet } = require("./sign");
  let r = await get(portal + "?announce", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(packet(endpoint)),
  });
  if (!r.ok) throw Error("Adres bildirimi onaylanmadı.");
}
async function checkStatus() {
  const info = read();
  if (!live(info)) {
    console.log("Bu bilgisayarda yayın kapalı. Açmak için ONLINE_BASLAT.bat kullanın.");
    return;
  }
  if (info.state !== "ready") {
    console.log("Bağlantı hazırlanıyor. Biraz sonra tekrar kontrol edin.");
    return;
  }
  const status = await get(portal + "?status");
  if (status.service !== "word-vault-portal" || !status.origin || status.origin !== info.endpoint)
    throw Error("Öğrenci sayfası bu bilgisayara bağlı değil. Yayın penceresini kontrol edin.");
  const headers = { Origin: new URL(portal).origin };
  const health = await get(info.endpoint + "/health", { headers });
  if (!health.ok || health.service !== "word-vault-student")
    throw Error("Öğrenci sunucusu yanıt vermedi.");
  const guest = await get(info.endpoint + "/api", { headers });
  if (!guest.guest || guest.admin || guest.room)
    throw Error("Öğrenci girişi doğrulanamadı.");
  console.log("Bağlantı etkin. Öğrenci adresi " + portal);
  console.log("Oda kodunu moderatör ekranından paylaşın. Yeni öğrenciler yalnızca lobide katılabilir.");
}
async function stop() {
  const info = read();
  if (!live(info)) {
    console.log("Çevrimiçi bağlantı zaten kapalı.");
    return;
  }
  fs.writeFileSync(stopFile, info.id);
  for (let i = 0; i < 40; i++) {
    if (read().id !== info.id || !live(info)) {
      console.log("İnternet bağlantısı kapandı. Yerel oyun açık kalır.");
      return;
    }
    await delay(500);
  }
  throw Error("Kapatma gecikti. Çevrimiçi pencereyi kontrol edin.");
}
async function start() {
  const currentHost = read();
  if (live(currentHost)) {
    return checkStatus();
  }
  if (!fs.existsSync(path.join(root, "data", "online-signing.pem")))
    throw Error("Özel imza anahtarı eksik. Yeni kurulumsa önce node online/build.js çalıştırın (anahtarı ve deploy/index.php dosyasını üretir); mevcut kurulumsa data/online-signing.pem dosyasını yedeğinizden geri yükleyin.");
  if (!fs.existsSync(exe)) throw Error("bin/cloudflared.exe eksik. CLOUDFLARED_INDIR.bat ile Cloudflare’ın resmî sürümünü indirin.");
  const digest = crypto
    .createHash("sha256")
    .update(fs.readFileSync(exe))
    .digest("hex");
  if (
    digest !==
    "d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba"
  )
    throw Error("Cloudflare uygulaması doğrulanamadı.");
  if ((await get(origin + "/health")).service !== "word-vault")
    throw Error("Önce BASLAT.bat ile yerel oyunu açın.");
  const portalStatus = await get(portal + "?status");
  if (portalStatus.service !== "word-vault-portal")
    throw Error("Öğrenci sayfası yanıt vermedi.");
  if (portalStatus.origin)
    throw Error(
      "Bu alan adında açık yayın var. Önce diğer yayını kapatın veya 40 saniye bekleyin.",
    );
  const id = crypto.randomUUID();
  const write = (state, endpoint = "") =>
    fs.writeFileSync(
      statusFile,
      JSON.stringify({ pid: process.pid, id, state, endpoint }),
    );
  if (live(read())) throw Error("Başka bir başlatıcı etkin.");
  write("connecting");
  let closing = false,
    tunnel,
    gateway,
    announced = false,
    current = "",
    registered = false,
    reason = "";
  const finish = () => {
    closing = true;
  };
  process.on("SIGINT", finish);
  process.on("SIGTERM", finish);
  process.on("SIGHUP", finish);
  const stopTimer = setInterval(() => {
    if (fs.existsSync(stopFile) && fs.readFileSync(stopFile, "utf8") === id)
      finish();
  }, 500);
  try {
    gateway = createGateway({ origin, publicOrigin: () => current });
    gateway.listen(0, "127.0.0.1");
    await once(gateway, "listening");
    const endpoint = "http://127.0.0.1:" + gateway.address().port;
    console.log("Öğrenci bağlantısı hazırlanıyor…");
    tunnel = spawn(
      exe,
      ["tunnel", "--no-autoupdate", "--protocol", "http2", "--url", endpoint],
      { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    tunnel.on("error", (e) => {
      reason = e.message;
      closing = true;
    });
    tunnel.on("exit", (code) => {
      if (!closing) reason = "Tünel kapandı (" + code + "). " + reason;
      closing = true;
    });
    let log = "";
    function inspect(buf) {
      log = (log + buf.toString()).slice(-4096);
      if (!current)
        current =
          log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0] || "";
      if (log.includes("Registered tunnel connection")) registered = true;
      if (
        process.env.WV_DIAGNOSTICS &&
        buf.toString().includes(".trycloudflare.com")
      )
        console.log("Test bağlantısı", current);
      if (buf.toString().includes(" ERR "))
        reason = buf.toString().trim().slice(-300);
    }
    tunnel.stderr.on("data", inspect);
    tunnel.stdout.on("data", inspect);
    const until = Date.now() + 270000;
    let attempts = 0;
    while (!closing && Date.now() < until) {
      if (current && registered) {
        if (attempts++ % 5 === 0)
          console.log(
            "HTTPS adresi kontrol ediliyor. DNS yayılımı birkaç dakika sürebilir.",
            reason,
          );
        for (let i = 0; !closing && i < (attempts === 1 ? 20 : 10); i++)
          await delay(500);
        if (closing) break;
        try {
          const check = await get(current + "/health", {
            headers: { Origin: new URL(portal).origin },
          });
          if (check.service === "word-vault-student") break;
        } catch (e) {
          reason = e.cause?.code || e.message;
        }
      }
      await delay(1000);
    }
    if (closing) {
      if (reason) throw Error(reason);
      return;
    }
    if (!current || !registered || Date.now() >= until)
      throw Error("Cloudflare bağlantısı kurulamadı. " + reason);
    await announce(current);
    announced = true;
    if ((await get(portal + "?status")).origin !== current)
      throw Error("Alan adı eşleşmedi.");
    console.log(
      "ÖĞRENCİ  " +
        portal +
        "\nBağlantı etkin. Kapatmak için ONLINE_KAPAT.bat kullanın.",
    );
    write("ready", current);
    let failures = 0;
    while (!closing) {
      for (let i = 0; i < 24 && !closing; i++) await delay(500);
      if (closing) break;
      try {
        if ((await get(endpoint + "/health")).service !== "word-vault-student")
          throw Error("Sunucu kapalı.");
        await announce(current);
        failures = 0;
      } catch (e) {
        console.warn("Bağlantı yenilenemedi. " + e.message);
        if (++failures >= 4)
          throw Error("Yeniden başlatmak için ONLINE_BASLAT.bat kullanın.");
      }
    }
    if (tunnel.exitCode !== null && reason) throw Error(reason);
  } finally {
    closing = true;
    clearInterval(stopTimer);
    gateway?.close();
    gateway?.closeAllConnections();
    if (tunnel && tunnel.exitCode === null) tunnel.kill();
    if (announced)
      await announce("").catch(() =>
        console.warn("Durum en geç 40 saniye içinde kapanır."),
      );
    if (read().id === id) fs.rmSync(statusFile, { force: true });
  }
}
const command = process.argv[2];
(command === "stop" ? stop() : command === "status" ? checkStatus() : start()).catch((e) => {
  console.error("HATA", e.message, e.cause?.code || "");
  process.exitCode = 1;
});
