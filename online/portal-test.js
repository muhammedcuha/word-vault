const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const { packet } = require("./sign");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "wv-portal-"));
fs.copyFileSync(
  path.join(__dirname, "../deploy/index.php"),
  path.join(temp, "index.php"),
);
const php = spawn("php", ["-S", "127.0.0.1:39615", "-t", temp], {
  stdio: "ignore",
  windowsHide: true,
});
const url = "http://127.0.0.1:39615/";
async function post(body) {
  return (
    await fetch(url + "?announce", {
      method: "POST",
      body: JSON.stringify(body),
    })
  ).status;
}
async function status() {
  return (await (await fetch(url + "?status")).json()).origin;
}
let browser;
async function test() {
  for (let i = 0; i < 40; i++) {
    if (php.exitCode !== null)
      throw new Error("Yerel test için PHP başlatılamadı.");
    if ((await status().catch(() => null)) === "") break;
    await new Promise((r) => setTimeout(r, 150));
  }
  assert.equal(await status(), "");
  browser = await require("playwright-core").chromium.launch({
    channel: "chrome",
  });
  let p = await browser.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.goto(url);
  await p.getByText("Şu anda aktif yarışma yok.").waitFor();
  let origin = "https://test-only.trycloudflare.com",
    body = packet(origin);
  assert.equal(await post({ ...body, message: body.message + " " }), 403);
  assert.equal(await post(packet("https://example.com")), 400);
  assert.equal(await post(packet(origin, Date.now() - 60000)), 400);
  assert.equal(await post(body), 200);
  assert.equal(await post(body), 409);
  assert.equal(await status(), origin);
  await p.route(origin + "/**", (r) =>
    r.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": url.slice(0, -1) },
      json: r.request().url().endsWith("/health")
        ? { service: "word-vault-student" }
        : {
            guest: true,
            game: "join",
            phase: "lobby",
            teams: [
              { name: "Yeşil", players: [] },
              { name: "Mavi", players: [] },
            ],
          },
    }),
  );
  await p.locator("#retry").click();
  await p.locator("#name").waitFor();
  assert.deepEqual(errors, []);
  assert.equal(await post(packet("")), 200);
  assert.equal(await status(), "");
  console.log(
    "PASS portal PHP, signed presence, invalid signatures, expiry, replay, local browser UI with simulated origin, offline",
  );
}
test()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    php.kill();
  });
