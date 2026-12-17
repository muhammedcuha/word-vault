const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  os = require("os"),
  path = require("path");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wv-browser-"));
const proc = require("child_process").spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    WV_DATA: dir,
    PORT: "0",
    WV_HOST: "127.0.0.1",
    WV_LAUNCH: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
async function run() {
  let out = "";
  for await (const chunk of proc.stdout) {
    out += chunk;
    if (out.includes("Oda ")) break;
  }
  const link = out.match(/http:[^\s]+/)[0],
    url = link.split("/admin")[0],
    room = out.match(/Oda (\d+)/)[1];
  browser = await chromium.launch({
    channel: process.env.WV_BROWSER || "chrome",
  });
  let admin = await browser.newPage();
  await admin.goto(link);
  let pages = await Promise.all(
    Array.from({ length: 19 }, async (_, i) => {
      let p = await browser.newPage({
        viewport:
          i === 0 ? { width: 360, height: 740 } : { width: 1366, height: 768 },
      });
      await p.goto(url);
      await p.fill("#name", "Oyuncu " + (i + 1));
      await p.fill("#room", room);
      await p.selectOption("#team", i % 2 ? "B" : "A");
      return p;
    }),
  );
  let click = (p, x) =>
    p.locator("[data-action=" + x + "]").click({ timeout: 8000 });
  await Promise.all(pages.map((p) => click(p, "join")));
  await Promise.all(
    pages.map((p) =>
      p.locator(".players span").nth(18).waitFor({ timeout: 12000 }),
    ),
  );
  await click(admin, "start");
  await admin.waitForSelector("[data-action=pause]");
  const [prompt, word] = JSON.parse(
    fs.readFileSync(path.join(dir, "state.json")),
  ).schedule.rounds[0];
  await Promise.all(
    pages.map((p) =>
      p.getByText(prompt, { exact: true }).waitFor({ timeout: 9000 }),
    ),
  );
  let active = [];
  for (let p of pages) {
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (await p.locator(".pool button:enabled").count()) active.push(p);
  }
  assert.equal(active.length, 2);
  await Promise.all(
    active.map(async (p) => {
      await p.keyboard.type(word);
      await p.keyboard.press("Enter");
    }),
  );
  await Promise.all(
    pages.map((p) =>
      p.getByRole("heading", { name: word }).waitFor({ timeout: 5000 }),
    ),
  );
  console.log(
    "PASS Chrome x19, 10+9, two active players, result x19, widths 360 and 1366",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    proc.kill();
  });
