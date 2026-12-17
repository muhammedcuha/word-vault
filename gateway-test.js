const { createGateway } = require("./online-gateway");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const { once } = require("node:events");
const data = fs.mkdtempSync(path.join(os.tmpdir(), "wv-gateway-"));
const server = require("node:child_process").spawn(
  process.execPath,
  ["server.js"],
  {
    env: {
      ...process.env,
      WV_HOST: "127.0.0.1",
      WV_LAUNCH: "",
      WV_DATA: data,
      PORT: "0",
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  },
);
let gate;
async function run() {
  let log = "";
  for await (const buf of server.stdout) {
    log += buf;
    if (log.includes("Oda ")) break;
  }
  const origin = log.match(/http:\/\/127\.0\.0\.1:\d+/)[0],
    admin = fs.readFileSync(path.join(data, "admin.key"), "utf8");
  const room = JSON.parse(fs.readFileSync(path.join(data, "state.json"))).room;
  gate = createGateway({
    origin,
    publicOrigin: "https://sample.trycloudflare.com",
  });
  gate.listen(0, "127.0.0.1");
  await once(gate, "listening");
  const url = "http://127.0.0.1:" + gate.address().port;
  const portal = "https://wordvault.cuha.tr";
  async function api(key = "", body, source = portal) {
    const r = await fetch(url + "/api", {
      headers: {
        origin: source,
        "x-token": key,
        "content-type": "application/json",
      },
      method: body ? "POST" : "GET",
      body: body
        ? JSON.stringify({
            idempotency: crypto.randomBytes(20).toString("hex"),
            ...body,
          })
        : undefined,
    });
    return { status: r.status, body: await r.json() };
  }
  const publicState = (await api()).body;
  assert(publicState.guest && !publicState.room && !publicState.prompt);
  assert.deepEqual((await api(admin)).body, publicState);
  assert.equal((await api("", null, "https://unrelated.example")).status, 403);
  for (let route of [
    "/display",
    "/admin",
    "/report",
    "/data/state.json",
    "/schedule.js",
  ])
    assert.equal((await fetch(url + route)).status, 404);
  const pre = await fetch(url + "/api", {
    method: "OPTIONS",
    headers: { origin: portal },
  });
  assert.equal(pre.headers.get("access-control-allow-origin"), portal);
  const join = { action: "join", team: "A", name: "Test", room };
  assert.equal((await api(admin, join)).status, 403);
  assert.equal((await api("", { ...join, room: "000000" })).status, 400);
  const players = await Promise.all(
    Array.from({ length: 19 }, (_, i) =>
      api("", { ...join, team: i % 2 ? "A" : "B", name: "Test" + i }),
    ),
  );
  assert(
    players.every(
      (r) => r.status === 200 && r.body.key && r.body.teams.some((t) => t.mine),
    ),
  );
  const player = players[0].body;
  assert.deepEqual((await api()).body, publicState);
  for (const action of [
    "pause",
    "start",
    "reset",
    "projectRules",
    "captain",
    "remove",
    "move",
  ])
    assert.equal((await api(player.key, { action })).status, 403);
  const { game, epoch, phase, round } = player;
  const r = await fetch(origin + "/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-token": admin },
    body: JSON.stringify({
      game,
      epoch,
      phase,
      round,
      action: "reset",
      idempotency: crypto.randomBytes(20).toString("hex"),
    }),
  });
  assert(r.ok);
  assert.deepEqual((await api(player.key)).body, publicState);
  let status;
  for (let i = 0; i < 40; i++) {
    status = (await api("", { ...join, room: "000000" })).status;
    if (status === 429) break;
  }
  assert.equal(status, 429);
  console.log(
    "PASS student gateway, anonymous state, CORS, blocked moderator endpoints/actions, 19 players, reset, join limit",
  );
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => {
    gate?.close();
    server.kill();
  });
