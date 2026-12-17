const assert = require("node:assert/strict");
const { fresh, act, tick, view, valid } = require("./game");
const { createSchedule, legacy, pool } = require("./schedule");

const approved = new Set(
  "BE BED DO EAT GET GO ROAD STAY TEA THROW WATER BUS FLIGHT GATE HOTEL MAP MARKET PASSPORT ROOM ROUTE TICKET TRAIN TRAVEL TRIP CASTLE CONSERVATION GUIDE HERITAGE HISTORY MONUMENT MUSEUM PALACE TEMPLE TOUR TOURISM".split(
    " ",
  ),
);
assert.deepEqual(new Set(pool), approved);
const encountered = new Set();
let opening;
for (let game = 0; game < 1000; game++) {
  const { rounds, gifts } = createSchedule(opening);
  assert.equal(rounds.length, 20);
  assert.equal(new Set(rounds.map(([, word]) => word)).size, 20);
  assert.match(gifts, /^[A-Z]{20}$/);
  assert.notEqual(rounds[0][1], opening);
  opening = rounds[0][1];
  assert(["GO", "BE", "DO"].includes(opening));
  let letters = "ABDEGORSTW";
  for (const [i, [prompt, word]] of rounds.entries()) {
    assert(prompt && approved.has(word));
    assert(valid({ letters, joker: false }, word));
    if (i < 3) assert(word.length <= 3);
    if (i >= 15) assert(word.length >= 6);
    encountered.add(word);
    letters += gifts[i];
  }
}
assert.deepEqual(encountered, approved);
console.log(
  "PASS 1,000 schedules, 20,000 playable words without joker or purchases, all 35 included",
);

let g = fresh();
let now = 1000;
function post(action, key, extra = {}) {
  const { game, round, phase, epoch } = g;
  return act(
    g,
    { game, round, phase, epoch, action, ...extra },
    key,
    key === "admin",
    now,
  );
}
function advance() {
  now = g.until;
  assert(tick(g, now));
}
function reload() {
  g = JSON.parse(JSON.stringify(g));
}
let last;
for (let game = 0; game < 21; game++) {
  const players = ["A", "B"].map((team) =>
    post("join", "", { name: team, team, room: g.room }),
  );
  post("start", "admin", { seconds: 10 });
  // İlk oyunda sabit sıralı eski sürümün dosya biçimini canlandır.
  if (!game) delete g.schedule;
  const { rounds, gifts } = g.schedule ?? legacy;
  assert.notEqual(rounds[0][1], last);
  last = rounds[0][1];
  for (const [index, [prompt, word]] of rounds.entries()) {
    assert.equal(g.phase, "prepare");
    assert.equal(view(g, "", false, now).prompt, undefined);
    advance();
    reload();
    assert.equal(g.phase, "play");
    for (const key of ["", ...players]) {
      const student = view(g, key, false, now);
      assert.equal(student.prompt, prompt);
      assert(!student.result);
      assert(!("schedule" in student || "previousOpening" in student));
      const json = JSON.stringify(student);
      for (const [, answer] of rounds.slice(index))
        assert(!json.includes(JSON.stringify(answer)));
    }
    for (const key of players) post("submit", key, { value: word });
    assert.equal(g.phase, "result");
    assert.equal(g.result.word, word);
    assert.equal(g.result.gift, gifts[index]);
    assert(g.result.rows.every((row) => row.correct));
    advance();
    assert.equal(g.phase, "gift");
    assert(
      g.teams.every(
        (t) => t.letters === "ABDEGORSTW" + gifts.slice(0, index + 1),
      ),
    );
    advance();
  }
  assert.equal(g.phase, "end");
  assert(g.teams.every((t) => !t.joker && t.score === 2100));
  post("reset", "admin");
  reload();
  post("reset", "admin");
  reload();
}
console.log(
  "PASS 20 random games and one legacy game, hidden answers, reloads and resets",
);
