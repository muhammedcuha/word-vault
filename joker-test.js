// Gerçek sürelerle yedi tur. Yalnızca test sunucusunun geçici kaydını okur.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wv-joker-"));
const server = spawn(process.execPath, ["server.js"], {
  cwd: __dirname,
  env: {
    ...process.env,
    WV_DATA: dir,
    WV_HOST: "127.0.0.1",
    PORT: "0",
    WV_LAUNCH: "",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const read = () =>
  JSON.parse(fs.readFileSync(path.join(dir, "state.json"), "utf8"));
const star = (p) => p.locator('[data-action="add"][data-arg="*"]');
const shot = path.join(__dirname, "test-artifacts", "joker.png");
const errors = [];
let browser;

async function page(url) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (err) => errors.push(err.message));
  await p.goto(url);
  return p;
}

async function join(url, room, team, name) {
  const p = await page(url);
  await p.fill("#name", name);
  await p.fill("#room", room);
  await p.selectOption("#team", team);
  await p.click("[data-action=join]");
  await p.waitForSelector(".players span");
  return p;
}

// Geçerli oturumla da kazanılmamış veya ikinci yıldız reddedilmeli.
async function expectInvalid(p, value) {
  const { game, round, phase, epoch } = read();
  const reply = await p.request.post(new URL("/api", p.url()).href, {
    headers: { "x-token": await p.evaluate(() => sessionStorage.student) },
    data: {
      game,
      round,
      phase,
      epoch,
      value,
      action: "submit",
      idempotency: randomUUID().replaceAll("-", ""),
    },
  });
  assert.equal(reply.status(), 400);
  assert(!read().teams[0].answer);
}

async function useJoker(p, round, word) {
  const tile = star(p);
  assert(await tile.isVisible());
  assert(await tile.isEnabled());
  const gold = await tile.evaluate((button) => {
    const style = getComputedStyle(button);
    return [style.color, style.backgroundColor, style.backgroundImage].some(
      (value) =>
        [...value.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)].some(
          ([, r, g, b]) => +r >= 200 && +g >= 135 && +r > +g && +g > +b + 30,
        ),
    );
  });
  assert(gold, "Jokerin rengi altın olmalı");
  if (round === 6) {
    await expectInvalid(p, "**" + word.slice(2));
    assert(await p.locator(".joker-tip").isVisible());
    assert(
      await p
        .locator("[data-action=submit]")
        .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
    );
    await p.mouse.move(0, 0);
    await p.screenshot({ path: shot, fullPage: true, animations: "disabled" });
    await tile.click();
  } else {
    await p.keyboard.press("*");
  }
  assert(await tile.isDisabled());
  await p.keyboard.press("*");
  assert.equal(await p.locator(".rack .gold").count(), 1);
  assert.equal(await p.locator(".rack").textContent(), "★");
  await p.keyboard.type(word.slice(1));
  assert.equal(await p.locator(".rack").textContent(), "★" + word.slice(1));
}

async function run() {
  let output = "";
  for await (const chunk of server.stdout) {
    output += chunk;
    if (/Oda \d{6}/.test(output)) break;
  }
  const link = output.match(/http:\/\/127\.0\.0\.1:\d+\/admin#\w+/)?.[0];
  assert(link, "Test sunucusu başlamadı");
  const url = new URL(link).origin;
  const room = read().room;
  browser = await chromium.launch({
    channel: process.env.WV_BROWSER || "chrome",
  });
  const admin = await page(link);
  const display = await page(url + "/display");
  const green = [
    await join(url, room, "A", "Ada"),
    await join(url, room, "A", "Efe"),
  ];
  const blue = await join(url, room, "B", "Ekin");
  await admin.locator(".players span").nth(2).waitFor();
  await admin.click("[data-action=start]");
  await admin.waitForSelector("[data-action=pause]");
  const rounds = read().schedule.rounds;
  let score = 0;
  for (let round = 1; round <= 7; round++) {
    const [prompt, word] = rounds[round - 1];
    const active = green[(round - 1) % 2];
    const other = green[round % 2];
    await Promise.all(
      [...green, blue].map((p) =>
        p
          .getByRole("heading", { name: prompt, exact: true })
          .waitFor({ timeout: 26000 }),
      ),
    );
    assert.equal(read().round, round);
    assert.equal(await star(blue).count(), 0);
    assert.match(
      await blue.locator(".B .joker-badge").textContent(),
      /2 oyuncu/,
    );
    if (round < 6) {
      assert.equal(await star(active).count(), 0);
      if (round === 5) {
        await expectInvalid(active, "*" + word.slice(1));
        await active.keyboard.press("*");
        assert.equal(await active.locator(".rack").textContent(), "");
      }
      await active.keyboard.type(word);
    } else {
      assert(await star(other).isDisabled());
      await useJoker(active, round, word);
    }
    await blue.keyboard.type(word);
    await Promise.all(
      [active, blue].map((p) => p.click("[data-action=submit]")),
    );
    await display.getByRole("heading", { name: word, exact: true }).waitFor();
    const { teams, result } = read();
    const [row, solo] = result.rows;
    assert(row.correct && solo.correct);
    assert.equal(row.player, round % 2 ? "Ada" : "Efe");
    assert.equal(row.value, round >= 6 ? "*" + word.slice(1) : word);
    assert.equal(row.points, row.win ? 120 : 100);
    score += row.points;
    assert.equal(teams[0].score, score);
    assert.equal(teams[0].joker, round >= 5);
    assert.equal(teams[1].joker, false);
    const badge = display.locator(".A .joker-badge");
    const badgeText = await badge.textContent();
    if (round <= 3) assert.match(badgeText, /4\. tur/);
    if (round === 4) assert.match(badgeText, /1\/2/);
    if (round === 5) assert.match(badgeText, /Altın joker kazanıldı/);
    if (round > 5) assert.match(badgeText, /Altın joker/);
    assert.equal(!!row.earnedJoker, round === 5);
    assert.equal(
      await display.locator(".A .joker-badge.gold").count(),
      Number(round >= 5),
    );
    console.log(
      `PASS ${round}. tur · ${row.player} · ${row.value} → ${word} · +${row.points} · joker ${teams[0].joker ? "var" : "yok"}`,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS Altın joker, tek oyuncu, erken ve çift yıldız engeli, tıklama ve klavye. Görsel:",
    shot,
  );
}

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    if (server.exitCode === null) {
      const done = new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await done;
    }
    for (const file of ["state.json", "admin.key"]) {
      fs.rmSync(path.join(dir, file), { force: true });
    }
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
  });
