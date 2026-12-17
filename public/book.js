// Öğrenci kural kitapçığı — Word Vault 2.2
// Yalnızca bu tarayıcıda açılır: sunucuya istek göndermez, oyunun durumunu ve diğer oyuncuları etkilemez.
// Öğretmenin kitapçığı projeksiyona yansıtma akışı (app.js → renderRules) ayrıdır ve aynen çalışır.
// Erişim: katılım ekranında ve lobide her zaman; oyun sırasında yalnızca sıra öğrencide değilken.
// Sıra öğrenciye geldiğinde (cevap verme ya da Letter Market seçimi) kitapçık kendiliğinden kapanır.
(function () {
  const student = !["/admin", "/display"].includes(location.pathname);
  let page = 0;
  let allowed = true;
  let note = "";

  const host = () => document.getElementById("book");
  const total = () => (typeof rulePages === "undefined" ? 0 : rulePages.length);
  const b = (n, label, disabled = false, cls = "") =>
    `<button type="button" class="${cls}" data-book="${n}" ${disabled ? "disabled" : ""}>${label}</button>`;

  function render() {
    const el = host();
    if (!el) return;
    const p = page && rulePages[page - 1];
    document.body.classList.toggle("student-book", !!p);
    document.body.classList.toggle("reading", !!p);
    if (!p) {
      if (el.dataset.owner === "student") {
        el.innerHTML = "";
        delete el.dataset.owner;
      }
      return;
    }
    el.dataset.owner = "student";
    const n = total();
    const dots = rulePages
      .map((r, i) => b(i + 1, i + 1, false, i + 1 === page ? "current" : ""))
      .join("");
    el.innerHTML = `<div class="student-tools">
        <strong>Kural kitapçığı · yalnızca senin ekranında</strong>
        ${b(0, "Kitapçığı kapat ✕", false, "primary")}
      </div>
      <section class="rule-sheet">
        <div class="book-meta"><strong>OYUN KURALLARI</strong><span>${page} / ${n}　 ·　 ${p.label}</span></div>
        <div class="book-intro"><h1>${p.title}</h1><div class="example" aria-hidden="true">${p.visual}</div></div>
        <p class="lead">${p.lead}</p>
        <div class="notes">${p.notes.map((x) => `<p>${x}</p>`).join("")}</div>
        <div class="book-pages">
          ${b(page - 1, "← Geri", page === 1)}
          <div class="pages">${dots}</div>
          ${b(page + 1, "İleri →", page === n)}
        </div>
        ${note ? `<p class="student-note">${note}</p>` : ""}
      </section>`;
    const focus = el.querySelector(".primary");
    if (focus && document.activeElement === document.body) focus.focus({ preventScroll: true });
  }

  function open(n) {
    if (!student || !allowed || !total()) return;
    page = Math.min(Math.max(1, n), total());
    note = "";
    render();
    window.scrollTo({ top: 0 });
  }

  function close(reason = "") {
    if (!page) return;
    page = 0;
    note = reason;
    render();
  }

  window.StudentBook = {
    open,
    close,
    get isOpen() {
      return page > 0;
    },
    /** app.js her güncellemede çağırır: sıra bu öğrenciye geldiyse kitapçık kapanır. */
    setAllowed(value) {
      allowed = !!value;
      if (!allowed && page) close();
    },
    get allowed() {
      return allowed;
    },
  };

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-book]");
    if (!t || t.disabled) return;
    e.preventDefault();
    const n = Number(t.dataset.book) || 0;
    if (n) open(n);
    else close();
  });

  document.addEventListener(
    "keydown",
    (e) => {
      if (!page || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.target.matches && e.target.matches("input,select,textarea")) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft" && page > 1) open(page - 1);
      else if (e.key === "ArrowRight" && page < total()) open(page + 1);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
})();
