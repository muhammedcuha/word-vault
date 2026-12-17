const { randomBytes, randomInt } = require("crypto");
const rulePages = require("./public/rules");
const {
  createSchedule,
  initial,
  legacy,
  pool,
  roundCount,
} = require("./schedule");
const token = () => randomBytes(24).toString("hex");
const stock = "AEHILMNOPRSTUVACKEPS";
function valid(t, v) {
  let bag = t.letters + (t.joker ? "*" : "");
  if (typeof v !== "string" || !v.length || v.length > 12) return false;
  for (const c of v) {
    if (!bag.includes(c)) return false;
    bag = bag.replace(c, "");
  }
  return true;
}
const fresh = (previousOpening) => ({
  previousOpening,
  game: token(),
  room: String(randomInt(100000, 1000000)),
  phase: "lobby",
  round: 0,
  epoch: 0,
  seconds: 20,
  teams: ["A", "B"].map((id, i) => ({
    id,
    name: i ? "Mavi" : "Yeşil",
    score: 0,
    letters: initial,
    stock,
    players: [],
    turn: -1,
    joker: false,
  })),
  history: [],
});
const active = (t) => t.players[t.turn];
function check(ok, msg = "İşlem geçersiz veya süresi doldu") {
  if (!ok) throw Object.assign(Error(msg), { status: 400 });
}
function next(g, now) {
  g.result = null;
  if (g.round === roundCount) {
    g.phase = "end";
    g.until = 0;
    return;
  }
  g.phase = "prepare";
  g.round++;
  g.until = now + 3000;
  for (const t of g.teams) {
    t.turn = (t.turn + 1) % t.players.length;
    t.answer = null;
    t.draft = "";
    t.seq = 0;
    t.reward = false;
    t.bought = null;
  }
}
function buy(t, c) {
  check(
    typeof c === "string" && c.length === 1 && t.stock.includes(c) && t.reward,
  );
  t.letters += c;
  t.stock = t.stock.replace(c, "");
  t.bought = c;
  t.reward = false;
}
function tick(g, now) {
  if (g.pause || !g.until || now < g.until) return false;
  if (g.phase === "prepare") {
    g.phase = "play";
    g.until = now + 1000 * g.seconds;
    return true;
  }
  if (g.phase === "result") {
    g.phase = "gift";
    g.until = now + 2000;
    for (const t of g.teams) t.letters += g.result.gift;
    return true;
  }
  if (g.phase === "gift") {
    if (g.teams.some((t) => t.reward)) {
      g.phase = "market";
      g.until = now + 10000;
    } else next(g, now);
    return true;
  }
  if (g.phase === "market") {
    for (const t of g.teams) if (t.reward) buy(t, t.stock[0]);
    next(g, now);
    return true;
  }
  const { rounds, gifts } = g.schedule ?? legacy;
  const word = rounds[g.round - 1][1],
    gift = gifts[g.round - 1];
  const rows = g.teams.map((t) => {
    if (!t.answer && t.draft)
      t.answer = { value: t.draft, ms: g.seconds * 1000 };
    let value = t.answer?.value || "";
    return {
      player: active(t).name,
      team: t.name,
      value,
      ms: t.answer?.ms,
      correct:
        value.length === word.length &&
        [...value].every((c, i) => c === "*" || c === word[i]),
    };
  });
  g.teams.forEach((t, i) => {
    let r = rows[i],
      other = rows[1 - i];
    r.win = r.correct && (!other.correct || other.ms - r.ms > 500);
    r.points = (r.correct ? 100 : 0) + (r.win ? 20 : 0);
    if (g.round === roundCount) r.points *= 2;
    t.score += r.points;
    if (!t.joker && r.correct && t.last && t.last !== active(t).id) {
      t.joker = true;
      r.earnedJoker = true;
    }
    t.last = r.correct && g.round > 3 ? active(t).id : null;
    t.reward = r.win;
    g.history.push({ round: g.round, word, ...r });
  });
  g.result = { word, gift, rows };
  g.phase = "result";
  g.until = now + 4000;
  return true;
}
const find = (g, key) =>
  g.teams.find((t) => t.players.some((p) => p.key === key));
function act(g, b, key, admin, now) {
  check(
    b &&
      b.game === g.game &&
      b.round === g.round &&
      b.phase === g.phase &&
      b.epoch === g.epoch,
    "Ekran güncellendi, tekrar deneyin",
  );
  const t = find(g, key),
    lobby = g.phase === "lobby",
    captain = t?.players[0]?.key === key;
  const label = () => {
    check(
      typeof b.name === "string" && b.name.trim() && b.name.length <= 24,
      "Ad 1–24 karakter olmalı",
    );
    return b.name.trim();
  };
  if (b.action === "pause") {
    check(admin && g.until && !g.pause);
    g.pause = g.until - now;
    g.epoch++;
    return;
  }
  if (b.action === "resume") {
    check(admin && g.pause);
    g.until = now + g.pause;
    g.pause = 0;
    g.epoch++;
    return;
  }
  if (b.action === "reset") {
    check(admin);
    const previousOpening = g.round
      ? (g.schedule ?? legacy).rounds[0][1]
      : g.previousOpening;
    for (let k in g) delete g[k];
    Object.assign(g, fresh(previousOpening));
    return;
  }
  if (b.action === "skip") {
    let team = g.teams.find((x) => x.id === b.team);
    check(
      admin &&
        g.pause &&
        g.phase === "play" &&
        team &&
        !team.answer &&
        team.players.length > 1,
    );
    team.draft = "";
    team.seq = 0;
    team.turn = (team.turn + 1) % team.players.length;
    g.epoch++;
    return;
  }
  check(!g.pause, "Oyun duraklatıldı");
  switch (b.action) {
    case "projectRules":
      check(
        admin &&
          lobby &&
          Number.isInteger(b.page) &&
          b.page >= 0 &&
          b.page <= rulePages.length,
        "Kural sayfasını yalnızca moderatör lobide değiştirebilir.",
      );
      g.rulePage = b.page;
      break;
    case "join": {
      check(lobby && !t && b.room === g.room, "Oda kodunu kontrol edin");
      let team = g.teams.find((x) => x.id === b.team),
        all = g.teams.flatMap((x) => x.players),
        name = label();
      check(
        team && team.players.length < 18 && all.length < 19,
        "Takım veya oda dolu",
      );
      check(
        !all.some(
          (p) =>
            p.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr"),
        ),
        "Bu ad kullanılıyor",
      );
      let k = token();
      team.players.push({ id: token(), key: k, name });
      return k;
    }
    case "captain":
    case "move": {
      check(admin && lobby);
      let src = g.teams.find((x) => x.players.some((p) => p.id === b.id));
      check(src);
      let dest = b.action === "move" ? g.teams.find((x) => x !== src) : src;
      check(dest === src || dest.players.length < 18);
      let [p] = src.players.splice(
        src.players.findIndex((p) => p.id === b.id),
        1,
      );
      if (src === dest) dest.players.unshift(p);
      else dest.players.push(p);
      break;
    }
    case "remove":
      check(admin && lobby);
      for (let x of g.teams) x.players = x.players.filter((p) => p.id !== b.id);
      break;
    case "name":
      check(lobby && captain);
      t.name = label();
      break;
    case "start":
      check(
        admin &&
          lobby &&
          g.teams.every((x) => x.players.length) &&
          Number.isInteger(b.seconds) &&
          b.seconds >= 10 &&
          b.seconds <= 60,
        "İki takım ve 10–60 saniye gerekli",
      );
      g.seconds = b.seconds;
      g.rulePage = 0;
      g.schedule = createSchedule(g.previousOpening);
      next(g, now);
      break;
    case "draft":
      check(
        g.phase === "play" &&
          t &&
          active(t)?.key === key &&
          !t.answer &&
          Number.isSafeInteger(b.seq) &&
          b.seq > t.seq &&
          (b.value === "" || valid(t, b.value)),
      );
      t.seq = b.seq;
      t.draft = b.value;
      break;
    case "submit":
      check(
        g.phase === "play" &&
          t &&
          active(t)?.key === key &&
          !t.answer &&
          valid(t, b.value),
        "Sıra, harfler veya kilit geçersiz",
      );
      t.answer = { value: b.value, ms: g.seconds * 1000 - (g.until - now) };
      if (g.teams.every((x) => x.answer)) {
        g.until = now;
        tick(g, now);
      }
      break;
    case "buy":
      check(g.phase === "market" && captain);
      buy(t, b.letter);
      break;
    default:
      check(false);
  }
}
function view(g, key, admin, now) {
  const { game, phase, round, epoch, seconds, result } = g;
  return {
    game,
    phase,
    round,
    epoch,
    seconds,
    result,
    admin,
    rulePage: phase === "lobby" ? g.rulePage || 0 : 0,
    room: admin ? g.room : undefined,
    remaining: g.pause || Math.max(0, (g.until || 0) - now),
    paused: !!g.pause,
    prompt:
      phase === "play"
        ? (g.schedule ?? legacy).rounds[round - 1][0]
        : undefined,
    teams: g.teams.map((t) => {
      const mine = t === find(g, key);
      return {
        id: t.id,
        name: t.name,
        score: t.score,
        joker: t.joker,
        jokerProgress: t.joker ? 2 : t.last && t.players.length > 1 ? 1 : 0,
        reward: t.reward,
        bought: t.bought,
        submitted: !!t.answer,
        mine,
        letters: mine || admin ? t.letters : undefined,
        stock: mine && phase === "market" ? t.stock : undefined,
        seq: mine && active(t)?.key === key ? t.seq : undefined,
        value:
          mine && active(t)?.key === key
            ? (t.answer?.value ?? t.draft)
            : undefined,
        players: t.players.map((p, i) => ({
          name: p.name,
          id: admin ? p.id : undefined,
          captain: i === 0,
          active: i === t.turn && phase !== "end",
          me: p.key === key,
        })),
      };
    }),
  };
}
module.exports = {
  token,
  fresh,
  act,
  tick,
  view,
  valid,
  rounds: legacy.rounds,
  gifts: legacy.gifts,
  pool,
  stock,
};
