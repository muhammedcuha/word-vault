# Sürüm notları

## 2.2.0 — 2026-12-16

### Yeni
- **Öğrencinin kendi kural kitapçığı:** Öğrenci kuralları kendi ekranında okuyabilir.
  - Katılım ekranından, lobiden ve oyunda sıra kendisinde değilken açılır.
  - Sırası gelince ya da Letter Market seçimi kendisine düşünce kendiliğinden kapanır.
  - Sunucuya istek göndermez. Öğretmenin kitapçığı projeksiyona yansıtma akışı aynen çalışır.
- **"Taş kasa" teması:** cuha.tr'nin çizim seti dilinden türetildi.
  - Kâğıt zemin ve pafta köşe işaretleri
  - Fildişi harf taşları ve ahşap ıstaka
  - Selçuklu sekiz köşeli yıldız süsü
  - Sonuçta "Doğru / Yanlış" mührü
  - Projeksiyon için koyu gece sürümü
- **Gömülü yazı tipleri:** Bodoni Moda, Montserrat ve JetBrains Mono (`public/fonts.css`). Yerel ağda internetsiz çalışma korunur.
- **wordvault.cuha.tr tanıtım sayfası:** Canlı ders yokken bekleme ekranı oyunun resmî tanıtım sayfasıdır. Ders sırasında `/?hakkinda` adresinden ulaşılır.
- **Arama motoru etiketleri:** Öğrenci sayfasına açıklama, Open Graph ve schema.org etiketleri eklendi.
- **Kendi alan adınızla kurulum:** Adres `online/project.json` dosyasındaki `site` alanından okunur; PHP sayfası, tünel ve öğrenci geçidi bu adresi kullanır.
- **`CLOUDFLARED_INDIR.bat`:** Cloudflare istemcisinin sabit sürümünü SHA-256 ve imza doğrulamasıyla indirir. `ONLINE_BASLAT.bat` gerekirse bunu kendisi çağırır.
- **Yeni araçlar:**
  - `tools/screenshots.js`: kurgusal oyuncularla tanıtım görüntüleri
  - `tools/release.js`: dağıtım paketi
  - `tools/build-fonts.js`: gömülü yazı tipleri

### Değişmeyenler
- Oyun kuralları, puanlama, harf dağıtımı, Letter Market, Altın Joker, süre, kilitleme ve kayıt aynıdır (`game.js`, `schedule.js`).
- Tüm testler bu sürümde de geçer: `npm test` ve `npm run test:online`.

## 2.1.0 — 2026-12-16
- **Kural kitapçığı:** Altı sayfalık kitapçık eklendi. Öğretmen önce kendi ekranında ön izler, sonra projeksiyona yansıtır.
- **Altın Joker:** İki farklı öğrencinin art arda doğru cevabıyla açılır.
- **Takım kartları:** Joker serisi göstergesi eklendi.
- **İnternet yayını:** `wordvault.cuha.tr` ve Cloudflare Quick Tunnel ile internetten katılım.
- **Harf ekonomisi:** Her maç için 35 kelimeden 20 soru seçilir ve doğrulanır.

Ayrıntılı geliştirme notları: [`RAPOR.md`](RAPOR.md).
