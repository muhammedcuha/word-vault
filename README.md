# Word Vault

**Sınıfta iki takımlı İngilizce kelime yarışması** · *A two-team English vocabulary game for the classroom*

[![Testler](https://github.com/muhammedcuha/word-vault/actions/workflows/ci.yml/badge.svg)](https://github.com/muhammedcuha/word-vault/actions/workflows/ci.yml)
![Sürüm](https://img.shields.io/badge/s%C3%BCr%C3%BCm-2.2.0-191816)
![Lisans](https://img.shields.io/badge/kod-MIT-2f6a4c) ![İçerik](https://img.shields.io/badge/i%C3%A7erik-CC%20BY--NC%204.0-285d8f)

Öğrenciler ekranda Türkçe bir kelime görür ve İngilizcesini harf taşlarıyla 12 bölmeli ıstakaya dizer. İki takımdan birer öğrenci aynı soruyu yanıtlar; doğru ve önce kilitleyen takım bonus alır. Sıra her tur takım arkadaşına geçer.

Word Vault, **Mesleki Yabancı Dil I** dersinin uygulamalı kısmı için geliştirildi. Öğretmen oyunu kendi Windows bilgisayarından yönetir. Öğrenciler telefon ya da bilgisayar tarayıcısıyla katılır; yerel ağda internet gerekmez.

**Canlı öğrenci sayfası ve tanıtım:** [wordvault.cuha.tr](https://wordvault.cuha.tr/)

![Öğrenci ekranı: harf taşları ve ahşap ıstaka](docs/ogrenci-cevap.webp)

| Projeksiyon (gece teması) | Telefon |
|---|---|
| ![Projeksiyonda sonuç ekranı](docs/projeksiyon-sonuc.webp) | ![Telefonda öğrenci ekranı](docs/telefon.webp) |

## Öne çıkanlar

- **2–19 öğrenci, 2 takım, 35 kelimelik havuz, 20 tur.** Cevap süresi 10–60 saniye arasında ayarlanır.
- **Adil harf dağıtımı:** Sunucu her soru için gerekli harfleri önceden hesaplar. Hiç bonus kazanamayan bir takım bile her soruyu başlangıç ve ortak harflerle çözebilir. 1.000 maç planındaki 20.000 soru otomatik testle doğrulanır.
- **Letter Market ve Altın Joker:** Bonus kazanan takımın kaptanı harf seçer. Aynı takımdan iki farklı öğrencinin art arda doğru cevabı bir yıldız taşı açar.
- **Ayrı öğretmen ve projeksiyon ekranları:** Öğretmen kural kitapçığını önce kendi ekranında inceler, istediği sayfayı sınıfa yansıtır.
- **Öğrencinin kendi kural kitapçığı (2.2):** Öğrenci kuralları katılım ekranında, lobide ve sırası kendisinde değilken kendi ekranında okuyabilir. Sırası gelince kitapçık kendiliğinden kapanır.
- **Ders sonrası rapor:** Öğrenci, takım, kelime, cevap, doğruluk, süre ve puan bilgileri CSV olarak indirilir.
- **Dayanıklı:** Öğrenci sekmeyi yenilerse oturumu ve kilitli cevabı korunur. Sunucu yeniden başlarsa maç diskten duraklatılmış olarak açılır.

## Hızlı başlangıç (yerel ağ)

1. Öğretmen bilgisayarına [Node.js 22 veya üstünü](https://nodejs.org/) kurun.
2. [Son sürümün](https://github.com/muhammedcuha/word-vault/releases/latest) zip dosyasını indirip yazılabilir bir klasöre çıkarın.
3. **`BASLAT.bat`** dosyasını çalıştırın. Öğretmen (moderatör) ekranı açılır ve öğrencilerin bağlanacağı yerel adres (`http://IP:3010`) gösterilir.
4. Öğrencilere bu adresi ve moderatör ekranındaki **altı haneli oda kodunu** verin.
5. Projeksiyon bağlantısını ikinci ekrana taşıyın, cevap süresini seçip **Başlat**'a basın.

npm kurulumu, internet bağlantısı ya da CDN gerekmez. Ayrıntılı öğretmen kılavuzu: [`OKU.txt`](OKU.txt).

## İnternet üzerinden oynatmak (isteğe bağlı)

Öğrenciler sabit bir web adresinden katılır. Oyun yine öğretmen bilgisayarında çalışır; adres, Cloudflare Quick Tunnel üzerinden öğretmen bilgisayarına bağlanır.

1. `online/project.json` içindeki `site` alanına kendi alt alan adınızı yazın (ör. `https://wordvault.okulunuz.edu.tr/`).
2. `node online/build.js` komutunu çalıştırın. Bu komut size özel imza anahtarını (`data/online-signing.pem`) ve öğrenci sayfasını (`deploy/index.php`) üretir.
3. `deploy/index.php` dosyasını PHP destekli hostinginizde o alt alan adının kök klasörüne yükleyin (HTTPS gerekli).
4. Derste **`ONLINE_BASLAT.bat`** dosyasını çalıştırın. İlk seferde Cloudflare istemcisi, sabit sürümü ve SHA-256 özeti doğrulanarak indirilir (`CLOUDFLARED_INDIR.bat`).
5. Ders sonunda **`ONLINE_KAPAT.bat`** dosyasını çalıştırın.

Ayrıntılar ve sınırlar: [`ONLINE.md`](ONLINE.md). Quick Tunnel geçici bir test bağlantısıdır; kesintisiz hizmet garantisi yoktur.

## Gizlilik ve güvenlik

- `data/` klasöründe moderatör anahtarı, özel imza anahtarı ve öğrenci adları bulunur. **Bu klasörü paylaşmayın, depoya eklemeyin** (`.gitignore` dışarıda bırakır). Ayrıntılar: [`SECURITY.md`](SECURITY.md).
- Doğru cevap sonuç aşamasına kadar öğrenci tarayıcısına gönderilmez. Sunucu her işlemde sırayı, süreyi ve harf envanterini denetler.
- İnternette gerçek ad yerine takma ad kullanılmasını öneririz.

## Geliştirme

```
npm install            # yalnızca testler için (playwright-core)
npm test               # 1.000 maç planı, oyun motoru, 19 eşzamanlı oyuncu, tarayıcı ve joker testleri
npm run test:online    # öğrenci geçidi ve PHP portalı (PHP ve Chrome gerekir)
npm run build:online   # deploy/index.php
npm run build:fonts    # public/fonts.css (gömülü yazı tipleri)
npm run screenshots    # docs/kaynak/ altına tanıtım görüntüleri (kurgusal oyuncularla)
npm run release        # dist/WordVault-<sürüm>.zip
```

| Dosya | Görev |
|---|---|
| `game.js`, `schedule.js` | Oyun kuralları, puanlama, harf ekonomisi, soru sıralaması |
| `server.js` | HTTP sunucusu, zamanlama, kayıt |
| `public/` | Öğrenci, öğretmen ve projeksiyon arayüzü; kural kitapçığı (`rules.js`, `book.js`) |
| `online/` | İnternet yayını: tünel, imzalı adres bildirimi, PHP öğrenci sayfası ve tanıtım |
| `online-gateway.js` | Öğrenci geçidi (öğretmen uçları internete kapalı) |

## Lisans

- **Kod:** [MIT](LICENSE)
- **İçerik** (kelime listesi, kural kitapçığı metinleri, tanıtım metinleri ve görseller): [CC BY-NC 4.0](LICENSE-CONTENT.md). Derslerde serbestçe kullanılabilir; ticari kullanım bu lisansın dışındadır.
- **Yazı tipleri:** Bodoni Moda, Montserrat, JetBrains Mono, [SIL OFL 1.1](assets/fonts/README.md)

## Yapımcı

[Muhammed Çuha](https://cuha.tr/) tarafından Mesleki Yabancı Dil I dersi için tasarlandı ve Claude (Anthropic) desteğiyle kodlandı.

---

### English summary

Word Vault is a classroom game for two teams. Students see a Turkish word and spell its English translation with letter tiles on a 12-slot rack. The first correct lock earns a bonus. The turn rotates through teammates every round.

The teacher runs a small Node.js server on a Windows PC. Students join from any browser on the local network, or online through a fixed web address and a Cloudflare Quick Tunnel.

Features:
- Fair letter scheduling, verified on 20,000 generated questions
- Letter Market and Golden Joker
- Separate teacher and projector screens
- Student-side rulebook
- CSV reports
- Crash-safe saved state

Code: MIT. Content: CC BY-NC 4.0.
