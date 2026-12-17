// The endpoint may change when the teacher restarts the tunnel. Keep student tokens on this origin.
// Canlı ders yokken (ya da /?hakkinda adresinde) bekleme ekranı Word Vault'un resmî tanıtım sayfasıdır.
// Bağlantı denetimi, imzalı adres ve öğrenci ekranının başlatılması önceki sürümle aynıdır.
let remote = "", refreshing = false;
const stage = document.getElementById("stage");
const about = new URLSearchParams(location.search).has("hakkinda");
const PROJECT = /*@@PROJECT@@*/ {};

function landing(statusText, live) {
  const repo = PROJECT.repository || "#";
  return `<section class="lp-hero">
    <small>${PROJECT.course || "Mesleki Yabancı Dil I"}　·　Sınıf oyunu</small>
    <h1>Word Vault</h1>
    <p class="lp-lead">Sınıfta iki takımlı İngilizce kelime yarışması. Türkçesini gördüğün kelimeyi İngilizce hatırla, harf taşlarıyla doğru yaz, takımınla sırayla sorumluluk al.</p>
    <div class="lp-status ${live ? "is-live" : ""}">
      <span class="lp-dot" aria-hidden="true"></span>
      <div><strong id="lp-status-text">${statusText}</strong>
      <span>${live ? '<a href="/">Katılım ekranına git →</a>' : "Öğretmen oyunu açtığında katılım ekranı bu sayfada kendiliğinden belirir."}</span></div>
      ${live ? "" : '<button id="retry">Tekrar kontrol et</button>'}
    </div>
    <div class="lp-actions">
      <button type="button" class="book-trigger" data-book="1">Kural kitapçığını oku</button>
      <a class="lp-btn" href="${repo}" target="_blank" rel="noopener">Kendi sınıfında oynat · <span lang="en">GitHub</span> ↗</a>
    </div>
    <p class="lp-en" lang="en">A two-team English vocabulary game for the classroom: students see a Turkish word, recall it in English and spell it with letter tiles. Open source, runs on a teacher's Windows PC, on the local network or online.</p>
  </section>
  <section class="lp-facts" aria-label="Oyun bilgileri">
    <div><b>2–19</b><span>öğrenci</span></div>
    <div><b>2</b><span>takım</span></div>
    <div><b>35</b><span>kelimelik havuz</span></div>
    <div><b>20</b><span>tur</span></div>
    <div><b>10–60</b><span>saniye / tur</span></div>
  </section>
  <section class="lp-sec">
    <small>Ders için tasarlandı</small>
    <h2>Oyunla kazandırılan öğrenme teknikleri</h2>
    <ul class="lp-grid">
      <li><b>Geri çağırma pratiği</b><span>Türkçe kelimeden İngilizcesini hatırlamak, okumaktan daha kalıcı öğrenme sağlar.</span></li>
      <li><b>Doğru yazım</b><span>Harfler tek tek dizilir; çift harf (ROOM, BOOK) ve harf sırası farkındalığı gelişir.</span></li>
      <li><b>Anında geri bildirim</b><span>Her turun sonunda doğru yazım ve iki takımın cevabı birlikte görülür.</span></li>
      <li><b>Sırayla sorumluluk</b><span>Her tur başka bir takım arkadaşı yanıtlar; Altın Joker iki farklı öğrencinin başarısıyla açılır.</span></li>
      <li><b>Kademeli zorluk</b><span>Isınma kelimelerinden turizm ve kültürel miras ağırlıklı finale doğru ilerler.</span></li>
      <li><b>Ders sonrası değerlendirme</b><span>Öğretmen öğrenci, kelime, cevap ve süre bilgilerini CSV raporu olarak indirir.</span></li>
    </ul>
  </section>
  <section class="lp-sec">
    <small>Nasıl oynanır</small>
    <h2>Bir tur dört adımda</h2>
    <img class="lp-shot" src="/onizleme.webp" width="1600" height="900" loading="lazy" alt="Projeksiyon ekranında bir turun sonucu: Kervansaray takımı GO cevabıyla 120 puan aldı" />
    <ol class="lp-steps">
      <li><b>Hazırlan</b><span>Üç saniyelik sayımda sıranın kimde olduğunu gör, ardından Türkçe kelime açılır.</span></li>
      <li><b>Diz</b><span>Harflere tıkla ya da klavyeyi kullan; 12 bölmeli ıstakada İngilizce kelimeyi oluştur.</span></li>
      <li><b>Kilitle</b><span>Enter ya da “Cevabı kilitle”. Kilitlenen cevap değişmez; önce ve doğru kilitleyen bonus alır.</span></li>
      <li><b>Sonuç</b><span>Doğru cevap 100 puan, tur bonusu 20 puan; final turunda puanlar ikiye katlanır.</span></li>
    </ol>
  </section>
  <section class="lp-sec">
    <small>Öğretmenler için</small>
    <h2>Kendi sınıfınızda oynatın</h2>
    <p>Word Vault açık kaynaklıdır. Oyun öğretmenin Windows bilgisayarında Node.js 22+ ile çalışır. Yerel ağda internet gerekmez; isterseniz geçici bir tünelle öğrencileriniz internetten de katılabilir. Kurulum, öğretmen kılavuzu ve kendi alan adınızda yayın adımları GitHub sayfasındadır.</p>
    <p><a class="lp-btn" href="${repo}" target="_blank" rel="noopener"><span lang="en">GitHub</span>’da Word Vault ↗</a>　<a class="lp-btn" href="${repo}/releases/latest" target="_blank" rel="noopener">Son sürümü indir ↗</a></p>
  </section>
  <section class="lp-credit">
    <p>Word Vault ${PROJECT.version || ""}, Muhammed Çuha tarafından Mesleki Yabancı Dil I dersinin uygulamalı kısmı için tasarlandı ve Claude (Anthropic) desteğiyle kodlandı.</p>
    <p><a href="${PROJECT.portfolio || "https://cuha.tr/"}">cuha.tr</a>　·　Kod MIT, içerik CC BY-NC 4.0</p>
  </section>`;
}

function waiting(text, live = false) {
  document.getElementById("role").textContent = about ? "HAKKINDA" : "ÖĞRENCİ";
  document.getElementById("status").textContent = live ? "● Yarışma açık" : "● Beklemede";
  const label = document.getElementById("lp-status-text");
  // sayfa zaten çiziliyse yalnızca durum metnini güncelle (okuyanın yeri kaymasın)
  if (label && !!document.querySelector(".lp-status.is-live") === live) {
    label.textContent = text;
    return;
  }
  stage.innerHTML = landing(text, live);
  const retry = document.getElementById("retry");
  if (retry) retry.onclick = refresh;
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const r = await fetch('/?status', {cache:"no-store", signal:AbortSignal.timeout(6000)});
    const {service,origin} = await r.json();
    if (service !== 'word-vault-portal') throw Error();
    if (remote && remote !== origin) return location.reload();
    if (!origin) return waiting("Şu anda aktif yarışma yok.");
    if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin)) throw Error();
    if (about) return waiting("Şu anda bir yarışma açık.", true);
    if (!remote) {
      const test = await fetch(origin + "/health", {signal:AbortSignal.timeout(6500)});
      if ((await test.json()).service !== "word-vault-student") throw Error();
      remote=origin;
      stage.innerHTML = "";
      startStudent(remote+"/api");
    }
  } catch {
    if(!remote) waiting("Öğretmen bilgisayarına şu anda ulaşılamıyor.");
  } finally { refreshing=false; }
}
waiting("Öğretmen bağlantısı kontrol ediliyor…");
refresh();
setInterval(refresh,10000);
