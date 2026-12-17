// Tanıtım ekran görüntüleri: kurgusal oyuncularla (Ada, Efe / Ekin, Mert) ayrı bir veri klasöründe kısa bir maç oynatır
// ve docs/ klasörüne görüntüleri kaydeder. Gerçek sınıf verisine (data/) dokunmaz.
// Kullanım: node tools/screenshots.js   (Chrome ya da WV_BROWSER=msedge gerekir; tanıtım sayfası için PHP isteğe bağlıdır)
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const root = path.join(__dirname, "..");
const out = path.join(root, "docs", "kaynak"); // yüksek çözünürlüklü asıllar (depoya girmez); README docs/*.webp kullanır
const PORT = 3031;
const url = "http://127.0.0.1:" + PORT;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wv-shots-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(out, { recursive: true });

async function api(token = "", state, action, extra = {}) {
  const body = action
    ? JSON.stringify({ game: state.game, round: state.round, phase: state.phase, epoch: state.epoch, action, idempotency: crypto.randomBytes(16).toString("hex"), ...extra })
    : undefined;
  const r = await fetch(url + "/api", { method: body ? "POST" : "GET", headers: { "x-token": token, "Content-Type": "application/json" }, body });
  return r.json();
}

(async () => {
  const server = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, PORT: String(PORT), WV_HOST: "127.0.0.1", WV_DATA: dir }, stdio: "ignore" });
  let php;
  try {
    for (let i = 0; i < 50; i++) {
      try { if ((await (await fetch(url + "/health")).json()).ok) break; } catch {}
      await sleep(150);
    }
    const admin = fs.readFileSync(path.join(dir, "admin.key"), "utf8").trim();
    const room = (await api(admin)).room;
    const browser = await require("playwright-core").chromium.launch({ channel: process.env.WV_BROWSER || "chrome" });
    const open = async (route, viewport, mobile = false) => {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
      const p = await ctx.newPage();
      p.setDefaultTimeout(8000);
      await p.goto(url + route);
      return p;
    };
    const shot = async (p, name, opts = {}) => {
      await sleep(350);
      await p.screenshot({ path: path.join(out, name), ...opts });
      console.log("docs/kaynak/" + name);
    };
    const click = (p, action, arg) =>
      p.locator(`[data-action="${action}"]` + (arg !== undefined ? `[data-arg="${arg}"]` : "")).first().click();

    const a = await open("/admin#" + admin, { width: 1440, height: 900 });
    const d = await open("/display", { width: 1600, height: 900 });
    const ada = await open("/", { width: 1440, height: 900 });
    const ekin = await open("/", { width: 390, height: 844 }, true);

    // giriş ekranları
    await shot(ada, "katilim.png");
    for (const [p, name, team] of [[ada, "Ada", "A"], [ekin, "Ekin", "B"]]) {
      await p.fill("#name", name);
      await p.fill("#room", room);
      await p.selectOption("#team", team);
      await click(p, "join");
      await p.waitForSelector("article");
    }
    for (const [name, team] of [["Efe", "A"], ["Mert", "B"]]) {
      const s = await api("");
      await api("", s, "join", { name, room, team });
    }
    // kaptanlar takım adı verir (Mardin'den iki yapı)
    for (const [p, team] of [[ada, "Kervansaray"], [ekin, "Zinciriye"]]) {
      await p.fill("#controls #name", team);
      await click(p, "name");
    }
    await a.getByText("Zinciriye").first().waitFor();
    await a.fill("#seconds", "45");
    await shot(a, "moderator.png");
    await shot(ada, "lobi.png");

    // öğrencinin kendi kitapçığı
    await ada.locator('[data-book="1"]').first().click();
    await ada.locator('.rule-sheet [data-book="4"]').click();
    await shot(ada, "ogrenci-kitapcik.png");
    await ada.locator('[data-book="0"]').first().click();

    // öğretmen kitapçığı projeksiyona yansıtır
    await click(a, "turnPage", 1);
    await click(a, "turnPage", 5);
    await click(a, "projectRules");
    await d.locator(".rule-sheet").waitFor();
    await shot(a, "moderator-kitapcik.png");
    await shot(d, "projeksiyon-kitapcik.png");
    await click(a, "closeBook");
    await d.locator(".rule-sheet").waitFor({ state: "detached" });

    // maç
    await click(a, "start");
    let plan;
    for (let i = 0; i < 60 && !plan; i++) {
      try { plan = JSON.parse(fs.readFileSync(path.join(dir, "state.json"))).schedule; } catch {}
      if (!plan) await sleep(150);
    }
    const [prompt, word] = plan.rounds[0];
    await d.getByText(prompt, { exact: true }).waitFor({ timeout: 12000 });
    await ada.locator(".rack").waitFor();
    for (const letter of word.slice(0, Math.max(1, word.length - 1)))
      await ada.locator(`.pool [data-arg="${letter}"]:not([disabled])`).first().click();
    await ekin.locator(".rack").waitFor();
    await ekin.locator(".pool .tile:not([disabled])").first().click();
    await shot(ada, "ogrenci-cevap.png");
    await shot(ekin, "telefon.png");
    await shot(d, "projeksiyon-oyun.png");
    // Ada doğru, Ekin eksik cevapla kilitler
    await ada.locator(`.pool [data-arg="${word.at(-1)}"]:not([disabled])`).first().click();
    await click(ada, "submit");
    await click(ekin, "submit");
    await d.locator(".verdict").first().waitFor({ timeout: 12000 });
    await shot(d, "projeksiyon-sonuc.png");
    await shot(ada, "ogrenci-sonuc.png");
    await browser.close();

    // tanıtım sayfası (PHP varsa)
    const deploy = path.join(root, "deploy", "index.php");
    if (fs.existsSync(deploy)) {
      try {
        php = spawn("php", ["-S", "127.0.0.1:8098"], { cwd: path.dirname(deploy), stdio: "ignore" });
        await sleep(800);
        const b2 = await require("playwright-core").chromium.launch({ channel: process.env.WV_BROWSER || "chrome" });
        const p = await (await b2.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
        await p.goto("http://127.0.0.1:8098/");
        await p.getByText("Şu anda", { exact: false }).first().waitFor({ timeout: 10000 });
        await shot(p, "tanitim.png");
        await shot(p, "tanitim-tam.png", { fullPage: true });
        await b2.close();
      } catch (e) {
        console.warn("Tanıtım sayfası atlandı:", e.message);
      }
    }
  } finally {
    server.kill();
    if (php) php.kill();
    await sleep(300);
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
