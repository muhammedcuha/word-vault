const $ = (id) => document.getElementById(id);
const admin = location.pathname === "/admin",
  display = location.pathname === "/display";
const slot = admin ? "moderator" : "student";
if (admin && location.hash) {
  sessionStorage.setItem(slot, location.hash.slice(1));
  history.replaceState(null, "", "/admin");
}
let seq = 0;
let preview = 0;
let key = display ? "" : sessionStorage.getItem(slot) || "",
  s,
  t,
  me,
  selection = "",
  pending = false,
  online = false,
  end = 0,
  serial = 0,
  latest = 0;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const cache = {};
function patch(id, html) {
  if (cache[id] !== html) {
    $(id).innerHTML = html;
    cache[id] = html;
  }
}
// öğrenci kitapçığını açan düğme (book.js dinler; sunucuya istek gitmez)
const bookButton = (label = "Kuralları oku") =>
  `<button type="button" class="book-trigger" data-book="1">${label}</button>`;
const btn = (action, label, disabled = false, arg = "", style = "") =>
  `<button class="${style}" data-action="${action}" data-arg="${arg}" ${disabled ? "disabled" : ""}>${label}</button>`;
$("role").textContent = admin
  ? "MODERATÖR"
  : display
    ? "PROJEKSİYON"
    : "ÖĞRENCİ";
if (display) {
  document.body.className = "display";
  patch("nav", btn("full", "Tam ekran ↗"));
}
function clock() {
  if ($("clock"))
    $("clock").textContent = s.paused
      ? "Duraklatıldı"
      : Math.max(0, Math.ceil((end - performance.now()) / 1000));
}
function can() {
  return (
    online &&
    !pending &&
    s.phase === "play" &&
    me?.active &&
    !t.submitted &&
    !s.paused &&
    performance.now() < end
  );
}
function renderRules() {
  const live = s.rulePage || 0;
  const number = s.phase === "lobby" ? live || (admin ? preview : 0) : 0;
  const page = rulePages[number - 1];
  document.body.classList.toggle("reading", !!page);
  if (!page) return patch("book", "");
  const total = rulePages.length;
  const toolbar = admin
    ? `<div class="book-tools">
         <strong class="${live ? "on-air" : ""}">${live ? "● Projeksiyonda" : "Ön izleme"}</strong>
         ${btn("projectRules", live ? "Yansıtmayı durdur" : "Projeksiyona yansıt", false, live ? 0 : number, "primary")}
         ${btn("closeBook", "Kitapçığı kapat")}
       </div>`
    : "";
  const pages = rulePages
    .map((r, i) => {
      const position = i + 1;
      const active = number === position ? "current" : "";
      return admin
        ? btn("turnPage", position, false, position, active)
        : `<span class="${active}"></span>`;
    })
    .join("");
  patch(
    "book",
    `${toolbar}<section class="rule-sheet">
     <div class="book-meta"><strong>OYUN KURALLARI</strong><span>${number} / ${total}　 ·　 ${page.label}</span></div>
     <div class="book-intro"><h1>${page.title}</h1><div class="example" aria-hidden="true">${page.visual}</div></div>
     <p class="lead">${page.lead}</p>
     <div class="notes">${page.notes.map((n) => `<p>${n}</p>`).join("")}</div>
     <div class="book-pages">
       ${admin ? btn("turnPage", "← Geri", number === 1, number - 1) : ""}
       <div class="pages">${pages}</div>
       ${admin ? btn("turnPage", "İleri →", number === total, number + 1) : ""}
     </div>
  </section>`,
  );
}
function jokerBadge(x, i) {
  if (x.joker) {
    const won = s.phase === "result" && s.result?.rows[i].earnedJoker;
    return `<span class="joker-badge gold${won ? " earned" : ""}">★ Altın joker${won ? " kazanıldı!" : ""}</span>`;
  }
  if (s.phase === "lobby" && x.players.length === 0) return "";
  if (x.players.length < 2)
    return '<span class="joker-badge">★ Joker için 2 oyuncu gerekli</span>';
  if (s.round < 4)
    return '<span class="joker-badge">★ Joker serisi 4. turda başlar</span>';
  return `<span class="joker-badge ${x.jokerProgress ? "half" : ""}">★ Joker · ${x.jokerProgress || 0}/2</span>`;
}
function render() {
  if (!s) return;
  // öğrenci kitapçığı (book.js): sıra bu öğrencideyse kapanır, değilse açılabilir
  if (!admin && !display && window.StudentBook) {
    const busy =
      !!t &&
      ((s.phase === "play" && me?.active && !t.submitted) ||
        (s.phase === "market" && me?.captain && t.reward));
    StudentBook.setAllowed(!busy);
    patch("nav", t && s.phase !== "lobby" && !busy ? bookButton("Kurallar") : "");
  }
  document.body.classList.toggle("answering", !!t && s.phase === "play");
  if (admin && !s.admin) {
    patch(
      "stage",
      "<section>Moderatör erişimi için öğretmen bilgisayarında BASLAT.bat dosyasını çalıştırın.</section>",
    );
    return;
  }
  if (admin || display) renderRules();
  if (admin)
    patch(
      "nav",
      `<strong>Oda　${s.room}</strong>${s.phase === "lobby" && !preview && !s.rulePage ? btn("turnPage", "Kural kitapçığı", false, 1, "book-trigger") : ""}<a href="/display" target="_blank" rel="noopener">Projeksiyon ↗</a>${btn("csv", "Rapor indir")}${btn("reset", "Yeni oyun")}`,
    );
  if (!admin && !display && !t) {
    patch("teams", "");
    patch("controls", "");
    patch(
      "stage",
      `<section class="join"><small>İNGİLİZCE KELİME YARIŞMASI</small><h1>Oyuna katıl</h1><label>Adın<input id="name" maxlength="24" autocomplete="off" placeholder="Ad soyad"></label><label>Oda kodu<input id="room" inputmode="numeric" maxlength="6" placeholder="6 haneli kod"></label><label>Takım<select id="team"><option value="A">Yeşil</option><option value="B">Mavi</option></select></label>${btn("join", "Katıl →", false, "", "primary")}${bookButton()}</section>`,
    );
    s.teams.forEach(
      (x, i) =>
        ($("team").options[i].text = s.guest ? x.name :
          (i ? "Mavi" : "Yeşil") +
          " · " +
          x.name +
          " (" +
          x.players.length +
          ")"),
    );
    return;
  }
  patch(
    "teams",
    s.teams
      .map(
        (x, i) =>
          `<article class="${x.id}"><div class="line"><strong>${i ? "02" : "01"}　${esc(x.name)}</strong><small>${x.players.length} KİŞİ</small></div><div class="line"><b class="score">${x.score}</b>${jokerBadge(x, i)}</div><div class="players">${x.players.map((p) => `<span class="${p.active ? "active" : ""}">${admin ? (p.connected ? "● " : "○ ") : ""}${p.captain ? "♛ " : ""}${esc(p.name)}${p.me ? " (sen)" : ""}${admin && s.phase === "lobby" ? btn("move", "⇄", false, p.id) + btn("captain", "♛", false, p.id) + btn("remove", "×", false, p.id) : ""}</span>`).join(" ")}</div>${s.phase === "play" ? (x.submitted ? "✓ Kilitlendi" : "Cevap bekleniyor…") : ""}${s.result ? `<p>${esc(s.result.rows[i].value || "—").replace("*", "★")} · <span class="verdict ${s.result.rows[i].correct ? "ok" : "no"}">${s.result.rows[i].correct ? "Doğru" : "Yanlış / boş"}</span> · +${s.result.rows[i].points} puan ${s.phase !== "market" ? "" : x.bought ? "· Market +" + x.bought : x.reward ? "· Market açık" : ""}</p>` : ""}</article>`,
      )
      .join(""),
  );
  let html = "",
    controls = "";
  if (s.phase === "lobby") {
    html =
      "<section><small>LOBİ　 /　 20 TUR</small><h1>Bekleme odası</h1>Her takıma en az bir öğrenci katılmalı. İlk katılan kaptan olur." +
      (!admin && !display ? "<p>" + bookButton("Oyun başlamadan kuralları oku") + "</p>" : "") +
      "</section>";
    if (admin)
      controls =
        '<label>Tur süresi (sn) <input type="number" id="seconds" min="10" max="60" value="20"></label>' +
        btn("start", "Başlat →", false, "", "primary");
    if (me?.captain)
      controls =
        '<input id="name" maxlength="24" placeholder="Takım adı">' +
        btn("name", "Kaydet");
  } else if (s.phase === "end") {
    let [a, b] = s.teams;
    html =
      "<section><small>FİNAL　 /　 20 TUR</small><h1>" +
      (a.score === b.score
        ? "Berabere"
        : esc((a.score > b.score ? a : b).name) + " kazandı") +
      "</h1></section>";
  } else {
    html = `<section><small>TUR　${s.round} / 20　 ·　 ${{ prepare: "HAZIRLAN", play: "İNGİLİZCESİNİ YAZ", result: "SONUÇ", gift: "HARF DAĞITIMI", market: "LETTER MARKET" }[s.phase]}</small><div class="prompt"><h1>${esc(s.prompt || s.result?.word || "Hazır mısın?")}</h1><strong id="clock"></strong></div>${["gift", "market"].includes(s.phase) ? "Ortak harf　+ " + s.result.gift : ""}</section>`;
    if (admin)
      controls =
        btn(
          s.paused ? "resume" : "pause",
          s.paused ? "Devam et" : "Duraklat",
          false,
          "",
          "primary",
        ) +
        (s.paused && s.phase === "play"
          ? s.teams
              .map((x) =>
                btn(
                  "skip",
                  esc(x.name) + " · Sırayı geçir",
                  x.submitted || x.players.length < 2,
                  x.id,
                ),
              )
              .join("")
          : "");
    if (t && s.phase === "play") {
      let letters = t.letters + (t.joker ? "*" : ""),
        left = letters;
      for (let c of selection) left = left.replace(c, "");
      let tile = (c, i, remove) => {
        let disabled =
          !can() || (remove ? !c : !left.includes(c) || selection.length >= 12);
        if (!remove) left = left.replace(c, "");
        return btn(
          remove ? "drop" : "add",
          c === "*" ? "★" : c || "",
          disabled,
          remove ? i : c,
          "tile " + (c === "*" ? "gold" : ""),
        );
      };
      controls = `<small>${t.submitted ? "✓ CEVAP KİLİTLENDİ" : me.active ? "SIRA SENDE" : "TAKIM ARKADAŞIN YARIŞIYOR"}</small><div class="rack">${Array.from({ length: 12 }, (_, i) => tile(selection[i], i, true)).join("")}</div><div class="pool">${[
        ...letters,
      ]
        .sort()
        .map((c, i) => tile(c, i, false))
        .join(
          "",
        )}</div>${t.joker && me.active && !t.submitted ? '<div class="joker-tip">★ Bir harfin yerine yıldızı seç veya * yaz. Her tur bir kez kullanabilirsin.</div>' : ""}${btn("clear", "Temizle", !can() || !selection)}${btn("submit", t.submitted ? "Kilitlendi" : "Cevabı kilitle ↵", !can() || !selection, "", "primary")}`;
    }
    if (t && s.phase === "market")
      controls =
        "<h2>Letter Market</h2>" +
        (t.reward ? "Kaptan bir harf seçebilir." : "Seçim hakkı yok.") +
        '<div class="pool">' +
        [...new Set(t.stock)]
          .map((c) =>
            btn(
              "buy",
              c + " ×" + t.stock.split(c).slice(1).length,
              !me.captain || !t.reward || s.paused || pending || !online,
              c,
            ),
          )
          .join("") +
        "</div>";
  }
  patch("stage", html);
  patch("controls", controls);
  clock();
}
async function sync(body) {
  if (body) {
    if (pending) return;
    pending = true;
    render();
  }
  let id = ++serial;
  try {
    let r = await fetch("/api", {
      method: body ? "POST" : "GET",
      headers: { "x-token": key, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(4000),
    });
    let d = await r.json();
    if (!r.ok) {
      $("error").textContent = d.error || "İstek reddedildi";
      return;
    }
    if (id < latest) return;
    latest = id;
    if (d.key) {
      key = d.key;
      sessionStorage.setItem(slot, key);
    }
    if (body || s?.round !== d.round || s?.phase !== d.phase)
      $("error").textContent = "";
    if (
      s?.game !== d.game ||
      s?.round !== d.round ||
      s?.phase !== d.phase ||
      s?.epoch !== d.epoch
    ) {
      selection = "";
      seq = 0;
    }
    if (s?.game !== d.game || d.phase !== "lobby") preview = 0;
    if (admin && d.rulePage) preview = d.rulePage;
    s = d;
    t = s.teams.find((x) => x.mine);
    me = t?.players.find((p) => p.me);
    if (!me?.active) selection = "";
    if (me?.active && s.phase === "play" && t.seq >= seq) {
      seq = t.seq;
      selection = t.value || "";
    }
    if (t?.submitted) selection = t.value || "";
    end = performance.now() + s.remaining;
    online = true;
    $("status").textContent = "● Bağlı";
  } catch {
    if (id >= latest) {
      online = false;
      $("status").textContent = "Bağlantı bekleniyor…";
    }
  } finally {
    if (body) pending = false;
    render();
  }
}
async function action(a, c) {
  if (a === "full")
    return document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  if (!s || pending || !online) return;
  if (a === "turnPage" || a === "closeBook") {
    if (!admin || !s.admin || s.phase !== "lobby") return;
    if (a === "closeBook") preview = 0;
    if (!s.rulePage) {
      preview = Number(c) || 0;
      render();
      return;
    }
    a = "projectRules";
  }
  if (a === "csv") {
    let r = await fetch("/report", { headers: { "x-token": key } });
    if (!r.ok) return;
    let link = document.createElement("a");
    link.href = URL.createObjectURL(await r.blob());
    link.download = "word-vault.csv";
    link.click();
    return;
  }
  if (["add", "drop", "clear", "submit"].includes(a)) {
    if (!can()) return;
    if (a === "add") {
      let bag = t.letters + (t.joker ? "*" : "");
      for (let l of selection) bag = bag.replace(l, "");
      if (selection.length < 12 && bag.includes(c)) selection += c;
    }
    if (a === "drop")
      selection = selection.slice(0, +c) + selection.slice(+c + 1);
    if (a === "clear") selection = "";
    if (a !== "submit") {
      render();
      let { game, round, phase, epoch } = s;
      let draft = {
        game,
        round,
        phase,
        epoch,
        action: "draft",
        seq: ++seq,
        value: selection,
        idempotency: Array.from(
          crypto.getRandomValues(new Uint8Array(16)),
          (n) => n.toString(16).padStart(2, "0"),
        ).join(""),
      };
      fetch("/api", {
        method: "POST",
        headers: { "x-token": key, "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      }).catch(() => {});
      return;
    }
    if (!selection) return;
  }
  if (
    a === "reset" &&
    !confirm("Mevcut oyun arşivlensin ve yeni oda açılsın mı?")
  )
    return;
  let { game, round, phase, epoch } = s;
  let b = {
    game,
    round,
    phase,
    epoch,
    action: a,
    idempotency: Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join(""),
  };
  if (a === "join" || a === "name") b.name = $("name").value;
  if (a === "join") {
    b.room = $("room").value;
    b.team = $("team").value;
  }
  if (a === "start") b.seconds = Number($("seconds").value);
  if (a === "projectRules") b.page = Number(c) || 0;
  if (a === "submit") b.value = selection;
  if (a === "buy") b.letter = c;
  if (a === "skip") b.team = c;
  if (["remove", "captain", "move"].includes(a)) b.id = c;
  await sync(b);
}
document.addEventListener("click", (e) => {
  let d = e.target.dataset;
  if (d.action) action(d.action, d.arg);
});
document.addEventListener("keydown", (e) => {
  if (
    admin &&
    preview &&
    !pending &&
    !e.target.matches("input,select") &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.repeat
  ) {
    if (e.key === "Escape") return action("closeBook");
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step && rulePages[preview - 1 + step]) {
      e.preventDefault();
      return action("turnPage", preview + step);
    }
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !can()) return;
  let c = e.key.toUpperCase().replace("İ", "I");
  if (e.key === "Enter") {
    e.preventDefault();
    action("submit");
  } else if (e.key === "Backspace" && selection)
    action("drop", selection.length - 1);
  else if (/^[A-Z*]$/.test(c)) action("add", c);
});
setInterval(clock, 100);
async function poll() {
  if (!pending) await sync();
  setTimeout(poll, 400);
}
poll();
