const assert = require("node:assert/strict"),
  {
    fresh,
    act,
    tick,
    view,
    rounds,
    valid,
    pool,
    stock,
    token,
  } = require("./game");
const { spawn } = require("child_process"),
  fs = require("fs"),
  path = require("path"),
  os = require("os");
assert.equal(new Set(pool).size, 35);
assert.equal(new Set(rounds.map((x) => x[1])).size, 20);
assert(!valid({ letters: "GO" }, "GOO"));
assert(!valid({ letters: "GO", joker: true }, "**"));
assert(!valid({ letters: "GO" }, "*O"));
assert(valid({ letters: "GO", joker: true }, "*O"));
function simulation(winner) {
  let g = fresh(),
    now = 1000;
  function send(action, k, data = {}) {
    return act(g, { ...g, action, ...data }, k, k === "admin", now);
  }
  let players = g.teams.map((t) =>
    [0, 1].map((i) => send("join", "", { team: t.id, name: t.id + i })),
  );
  send("start", "admin", { seconds: 10 });
  for (let i = 0; i < 20; i++) {
    now = g.until;
    assert(tick(g, now));
    let word = g.schedule.rounds[i][1];
    for (let j of [0, 1]) {
      let t = g.teams[j],
        k = players[j][i % 2];
      assert.equal(t.players[t.turn].key, k);
      assert(valid({ ...t, joker: false }, word));
      assert.throws(() =>
        send("submit", players[j][1 - (i % 2)], { value: word }),
      );
      if (i === 0) assert.throws(() => send("submit", k, { value: "GG" }));
      let value = j === winner ? (i === 5 ? "*" + word.slice(1) : word) : "A";
      send("submit", k, { value });
      assert.throws(() => send("submit", k, { value: word }));
    }
    assert.equal(g.phase, "result");
    now = g.until;
    tick(g, now);
    now = g.until;
    tick(g, now);
    assert(g.result.rows[winner].correct);
    let team = g.teams[winner];
    assert.equal(team.joker, i >= 4);
    assert.equal(team.stock.length, 20 - i);
    assert.throws(() => send("buy", players[winner][0], { letter: "Z" }));
    if (i % 2) {
      let letter = team.stock[0];
      send("buy", players[winner][0], { letter });
      assert.throws(() => send("buy", players[winner][0], { letter }));
    }
    now = g.until;
    tick(g, now);
  }
  assert.equal(g.phase, "end");
  assert.equal(g.teams[winner].score, 2520);
  assert.equal(g.teams[winner].stock, "");
  assert.equal(g.teams[1 - winner].score, 0);
}
function alternating() {
  let g = fresh(),
    now = 100,
    keys = [];
  function send(action, key, data = {}) {
    return act(g, { ...g, action, ...data }, key, key === "admin", now);
  }
  for (let team of ["A", "B"])
    keys.push(send("join", "", { team, name: team }));
  send("start", "admin", { seconds: 10 });
  for (let i = 0; i < 20; i++) {
    now = g.until;
    tick(g, now);
    let k = keys[i % 2],
      word = g.schedule.rounds[i][1];
    send("draft", k, { seq: 1, value: word });
    assert.throws(() => send("draft", k, { seq: 1, value: "A" }));
    now += 2000;
    send("pause", "admin");
    now += 5000;
    assert(!tick(g, now));
    send("resume", "admin");
    assert.equal(g.until - now, 8000);
    now = g.until;
    tick(g, now);
    assert.throws(() => send("submit", k, { value: word }));
    assert(g.result.rows[i % 2].correct);
    assert(!g.teams.some((x) => x.joker));
    for (let j = 0; j < 3; j++) {
      now = g.until;
      tick(g, now);
    }
  }
  assert.equal(g.phase, "end");
  assert.deepEqual(
    g.teams.map((x) => x.score),
    [1200, 1320],
  );
  console.log("PASS alternating, drafts, timeout, pause duration, no joker");
}
alternating();
simulation(0);
simulation(1);
console.log(
  "PASS 2 x 20 rounds, rotation, repeated letters, joker, market, losers",
);
let proc,
  browser,
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "vault-")),
  url,
  room,
  admin;
async function boot() {
  proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      WV_HOST: "127.0.0.1",
      WV_DATA: dir,
      PORT: "0",
      WV_LAUNCH: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  let output = "";
  for await (let chunk of proc.stdout) {
    output += chunk;
    if (output.includes("Oda ")) break;
  }
  url = output.match(/http:[^\s]+/)[0].split("/admin")[0];
  admin = output.match(/#(\w+)/)[1];
  room = output.match(/Oda (\d+)/)[1];
}
async function stop() {
  if (proc.exitCode === null && !proc.killed) {
    proc.kill();
    await new Promise((resolve) => proc.once("exit", resolve));
  }
}
async function api(key = "", state, action, extra = {}) {
  let { game, round, phase, epoch } = state || {};
  let r = await fetch(url + "/api", {
    headers: { "x-token": key, "Content-Type": "application/json" },
    method: action ? "POST" : "GET",
    body: action
      ? JSON.stringify({
          game,
          round,
          phase,
          epoch,
          action,
          idempotency: token(),
          ...extra,
        })
      : undefined,
  });
  return r.json();
}
async function load(n) {
  let g = await api();
  assert(!g.room);
  let list = await Promise.all(
    Array.from({ length: n }, (_, i) =>
      api("", g, "join", { name: "S" + i, team: i % 2 ? "B" : "A", room }),
    ),
  );
  assert(list.every((x) => x.key));
  if (n === 19)
    assert((await api("", g, "join", { name: "XX", team: "A", room })).error);
  assert((await api(list[0].key, g, "start", { seconds: 10 })).error);
  g = await api(admin, g, "start", { seconds: 10 });
  let idempotency = token();
  const pauseRequests = await Promise.all(
    [1, 2].map(() => api(admin, g, "pause", { idempotency })),
  );
  assert.equal(pauseRequests.filter((x) => x.paused).length, 1);
  assert.equal(pauseRequests.filter((x) => x.error).length, 1);
  g = await api(admin, await api(admin), "resume");
  let states = await Promise.all(list.map((x) => api(x.key)));
  assert.equal(
    states.filter((x) =>
      x.teams.some((t) => t.players.some((p) => p.me && p.active)),
    ).length,
    2,
  );
  await new Promise((resolve) => setTimeout(resolve, 3200));
  g = await api(admin, await api(admin), "pause");
  g = await api(admin, g, "skip", { team: "A" });
  assert.equal(g.teams[0].players[1].active, true);
  await api(admin, g, "reset");
  room = (await api(admin)).room;
  console.log("PASS concurrent " + n);
}
async function testRulebook(a, d, s, click) {
  const pages = require("./public/rules");
  const lobby = await api();
  const player = await s.evaluate(() => sessionStorage.student);
  assert((await api(player, lobby, "projectRules", { page: 1 })).error);
  for (const page of [-1, 7, 1.5, "2"])
    assert((await api(admin, lobby, "projectRules", { page })).error);
  await click(a, "turnPage");
  await a.locator(".rule-sheet").waitFor();
  assert.equal((await api()).rulePage, 0);
  assert(!(await d.locator(".rule-sheet").count()));
  await click(a, "projectRules");
  for (let i = 0; i < pages.length; i++) {
    if (i) await a.keyboard.press("ArrowRight");
    const title = pages[i].title;
    for (const page of [a, d])
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
    assert(!(await s.locator(".rule-sheet").count()));
    assert.equal((await api()).rulePage, i + 1);
    assert(
      await d.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    );
    if (i === 4) {
      await d.screenshot({ path: "test-artifacts/rules.png" });
      await a.screenshot({
        path: "test-artifacts/moderator.png",
        fullPage: true,
      });
    }
  }
  await click(a, "projectRules");
  await d.locator(".rule-sheet").waitFor({ state: "detached" });
  assert(await a.locator(".rule-sheet").isVisible());
  await a.keyboard.press("ArrowLeft");
  await a.getByRole("heading", { name: pages[4].title }).waitFor();
  await click(a, "projectRules");
  await d.getByRole("heading", { name: pages[4].title }).waitFor();
  await d.reload();
  await d.getByRole("heading", { name: pages[4].title }).waitFor();
  await click(a, "closeBook");
  for (const p of [a, d])
    await p.locator(".rule-sheet").waitFor({ state: "detached" });
  await click(a, "turnPage");
  await click(a, "projectRules");
  await d.locator(".rule-sheet").waitFor();
  assert.equal(await a.inputValue("#seconds"), "10");
  console.log(
    "PASS rulebook: 6 slides, preview, permissions, next/back, projector refresh, stop/close, time input",
  );
}
async function run() {
  await boot();
  await load(14);
  await load(19);
  browser = await require("playwright-core").chromium.launch({
    channel: process.env.WV_BROWSER || "chrome",
  });
  let errors = [];
  async function page(route) {
    let p = await browser.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url + route);
    return p;
  }
  let a = await page("/admin#" + admin),
    d = await page("/display"),
    s = await page("/"),
    b = await page("/");
  let click = (p, x) =>
    p
      .locator('[data-action="' + x + '"]')
      .first()
      .click();
  await d.locator("[data-action=full]").click();
  assert(await d.evaluate(() => !!document.fullscreenElement));
  await a.fill("#seconds", "10");
  for (let [p, id] of [
    [s, "A"],
    [b, "B"],
  ]) {
    await p.fill("#name", id);
    await p.fill("#room", room);
    await p.selectOption("#team", id);
    await click(p, "join");
    await p.waitForSelector("article");
  }
  await click(a, "move");
  await a.locator(".A .players span").waitFor({ state: "detached" });
  await a.locator(".B [data-action=captain]").last().click();
  await a.locator(".B .players span").first().getByText(/A/).first().waitFor();
  await click(a, "move");
  await s.fill("#name", "Orman");
  await click(s, "name");
  await a.getByText(/Orman/).first().waitFor();
  assert.equal(await a.inputValue("#seconds"), "10");
  await testRulebook(a, d, s, click);
  await click(a, "start");
  await d.locator(".rule-sheet").waitFor({ state: "detached" });
  const plan = JSON.parse(
    fs.readFileSync(path.join(dir, "state.json")),
  ).schedule;
  const [prompt, word] = plan.rounds[0];
  assert.equal((await api()).rulePage, 0);
  assert((await api(admin, await api(), "projectRules", { page: 1 })).error);
  await d.getByText(prompt, { exact: true }).waitFor();
  for (const letter of word)
    await s
      .locator("[data-arg=" + letter + "]")
      .first()
      .click();
  let k = await s.evaluate(() => sessionStorage.student);
  await click(a, "pause");
  await s.getByText("Duraklatıldı").waitFor();
  assert(await s.locator("[data-action=submit]").isDisabled());
  await s.keyboard.press("Backspace");
  assert.equal(await s.locator(".rack").textContent(), word);
  let g = await api(k);
  assert((await api(k, g, "submit", { value: word })).error);
  await click(a, "resume");
  await click(s, "submit");
  await s.getByText("Kilitlendi", { exact: true }).waitFor();
  await s.context().setOffline(true);
  await s.getByText("Bağlantı bekleniyor…").waitFor();
  await s.context().setOffline(false);
  await s.getByText("● Bağlı").waitFor();
  await s.reload();
  await s.getByText("Kilitlendi", { exact: true }).waitFor();
  g = await api(k);
  assert.equal(g.teams[0].value, word);
  assert((await api(k, g, "submit", { value: "A" })).error);
  await b.keyboard.type([...word].reverse().join(""));
  await b.keyboard.press("Enter");
  await b.getByRole("heading", { name: word }).waitFor();
  await d.getByRole("heading", { name: word }).waitFor({ timeout: 14000 });
  g = await api(k);
  assert.deepEqual(
    g.result.rows.map((x) => x.correct),
    [true, false],
  );
  await s.waitForSelector("[data-action=buy]", { timeout: 9000 });
  await click(a, "pause");
  await s.getByText("Duraklatıldı").waitFor();
  assert((await api(k, await api(k), "buy", { letter: "A" })).error);
  await click(a, "resume");
  await click(s, "buy");
  await d.getByText(/Market \+/).waitFor();
  assert(
    (
      await (
        await fetch(url + "/report", { headers: { "x-token": admin } })
      ).text()
    ).includes("Orman"),
  );
  assert.deepEqual(errors, []);
  await browser.close();
  await stop();
  await boot();
  g = await api(k);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(dir, "state.json"))).schedule,
    plan,
  );
  assert(g.paused && g.teams[0].mine && g.teams[0].score === 120);
  console.log(
    "PASS Chrome admin/display/A/B, " +
      word +
      ", reversed answer, pause, lock, refresh, timeout, market, CSV, restart",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    await stop();
  });
