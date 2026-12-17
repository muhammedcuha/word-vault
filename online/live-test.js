// Yalnızca açık onayla çalıştırılır. Geçici oyun, gerçek öğrenci portalı.
const { spawn } = require("node:child_process"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { once } = require("node:events");
const data = fs.mkdtempSync(path.join(os.tmpdir(), "wv-live-"));
const read = () =>
  JSON.parse(fs.readFileSync(path.join(data, "state.json"), "utf8"));
const site = "https://wordvault.cuha.tr/";
const classroom = process.argv.includes("--classroom");
let server, host, browser;
async function run() {
  const info = await (await fetch(site + "?status")).json();
  assert(!info.origin, "Devam eden yayın var");
  server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "0",
      WV_DATA: data,
      WV_LAUNCH: "",
      WV_HOST: "127.0.0.1",
    },
    stdio: ["ignore", "pipe", "inherit"],
    windowsHide: true,
  });
  let logs = "";
  for await (const c of server.stdout) {
    logs += c;
    if (logs.includes("Oda ")) break;
  }
  const base = logs.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  browser = await require("playwright-core").chromium.launch({
    channel: "chrome",
  });
  const a = await browser.newPage({ viewport: { width: 390, height: 844 } }),
    b = await browser.newPage();
  for (const p of [a, b]) {
    p.setDefaultTimeout(14000);
    p.on("pageerror", (e) =>
      console.log("page error", e.message.slice(0, 160)),
    );
  }
  await a.goto(site);
  await a.getByText("Şu anda aktif yarışma yok.").waitFor();
  console.log("PASS HTTPS offline");
  host = spawn(process.execPath, ["online/host.js"], {
    env: { ...process.env, PORT: new URL(base).port },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  host.stdout.on("data", (buf) => {
    logs += buf;
    process.stdout.write(buf);
  });
  for (
    let i = 0;
    i < 305 && !logs.includes("Bağlantı etkin") && host.exitCode === null;
    i++
  )
    await delay(1000);
  if (!logs.includes("Bağlantı etkin")) throw Error("Yayın başlatılamadı");
  const { origin } = await (await fetch(site + "?status")).json();
  for (const route of ["/admin", "/report", "/display", "/data/state.json"]) {
    assert.equal((await fetch(origin + route)).status, 404);
  }
  const guest = await (await fetch(origin + "/api")).json();
  assert(guest.guest && guest.teams[0].players.length === 0 && !guest.room);
  await b.goto(site);
  for (const [p, team] of [
    [a, "A"],
    [b, "B"],
  ]) {
    await p.fill("#name", "Deneme " + team);
    await p.fill("#room", read().room);
    await p.selectOption("#team", team);
    await p.click('[data-action="join"]');
    await p.waitForSelector(".players span");
    assert.equal(p.url(), site);
  }
  const pages = [a, b];
  if (classroom) {
    const code = read().room;
    // Her sekme için ayrı sessionStorage. Tarayıcı, öğrenci sayfasının
    // HTTPS bağlantılarını paylaşabilir. Katılım sonrası 19 oturum da açıktır.
    const group = await browser.newContext({
      viewport: { width: 1366, height: 768 },
    });
    for (let i = 0; i < 17; i++) {
      await delay(2000);
      const p = await group.newPage();
      p.setDefaultTimeout(18000);
      await p.goto(site, {waitUntil: "domcontentloaded"});
      await p.fill("#name", "Test " + (i + 3));
      await p.fill("#room", code);
      await p.selectOption("#team", i % 2 ? "B" : "A");
      await p.click('[data-action="join"]');
      await p.waitForSelector(".players span");
      pages.push(p);
      if (pages.length % 5 === 0)
        console.log("Bağlı deneme öğrencileri:", pages.length);
    }
    await Promise.all(
      pages.map((p) =>
        p.locator(".players span").nth(18).waitFor({ state: "attached" }),
      ),
    );
    assert.deepEqual(
      read().teams.map((t) => t.players.length),
      [10, 9],
    );
    const identities = await Promise.all(
      pages.map((p) => p.evaluate(() => sessionStorage.student)),
    );
    assert(identities.every(Boolean));
    assert.equal(new Set(identities).size, 19);
    const spectator = await (await fetch(origin + "/api")).json();
    assert.deepEqual(spectator, guest);
  }
  console.log(
    "PASS public HTTPS test players (" +
      pages.length +
      "), private routes denied",
  );
  let { game, phase, round, epoch } = read();
  const r = await fetch(base + "/api", {
    method: "POST",
    headers: {
      "x-token": fs.readFileSync(path.join(data, "admin.key"), "utf8"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      action: "start",
      seconds: 30,
      idempotency: crypto.randomBytes(20).toString("hex"),
      game,
      phase,
      round,
      epoch,
    }),
  });
  assert.equal(r.status, 200);
  let [prompt, word] = read().schedule.rounds[0];
  await Promise.all(
    pages.map((p) =>
      p.getByRole("heading", { name: prompt, exact: true }).waitFor(),
    ),
  );
  const active = await Promise.all(
    pages.map((p) => p.locator(".pool button:enabled").count()),
  );
  assert.equal(active.filter(Boolean).length, 2);
  await a.keyboard.type(word);
  await a.keyboard.press("Enter");
  await a.getByText("Kilitlendi", { exact: true }).waitFor();
  await a.reload();
  await a.getByText("Kilitlendi", { exact: true }).waitFor();
  await b.keyboard.type("A");
  await b.keyboard.press("Enter");
  await Promise.all(
    pages.map((p) =>
      p.getByRole("heading", { name: word, exact: true }).waitFor(),
    ),
  );
  assert.equal(read().teams[0].score, 120);
  assert.equal(read().teams[1].score, 0);
  await a.screenshot({
    path: classroom
      ? "test-artifacts/online-class.png"
      : "test-artifacts/online.png",
    fullPage: true,
  });
  console.log(
    "PASS real wordvault.cuha.tr → tunnel → PC, correct score 120, wrong score 0, F5 lock",
  );
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (host && host.exitCode === null) {
      const win = process.platform === "win32";
      const stop = spawn(win ? process.env.ComSpec : process.execPath,
        win ? ["/d", "/c", "ONLINE_KAPAT.bat"] : ["online/host.js", "stop"], {
        stdio: ["ignore", "inherit", "inherit"],
        windowsHide: true,
      });
      const [exit] = await once(stop, "exit");
      assert.equal(exit, 0);
      const state = await (
        await fetch(site + "?status", { signal: AbortSignal.timeout(6000) })
      )
        .json()
        .catch(() => ({ origin: "unknown" }));
      if (state.origin) {
        console.error("Yayın hâlâ açık");
        process.exitCode = 1;
      } else console.log("PASS stopped and public page offline");
    }
    await browser?.close();
    server?.kill();
  })
  .catch(async (e) => {
    console.error(e.message);
    process.exitCode = 1;
    await browser?.close();
    server?.kill();
  });
