# Word Vault 2.1 · 16 Aralık 2026

## 2.1 sürümündeki yenilikler

- Önceki uygulamanın kaynak yedeği `before-rulebook.zip` dosyasında tutuluyor. Çalışan lobinin kaydı ayrıca öğretmenin özel veri dizininde yedeklendi.
- `public/rules.js` altı sunum sayfasını içerir. Sunucu yalnızca lobideki moderatörden gelen geçerli sayfa numaralarını kabul eder. Sıfır değeri yayını kapatır. Özel ön izleme tarayıcıda kalır. Oyun başlarken yayının durması ve projeksiyonun oyun ekranına dönmesi otomatiktir.
- Takım kartlarında joker serisi ve tek oyuncu uyarısı gösterilir. İki farklı öğrencinin 4. turdan itibaren art arda doğru yanıtları ödülü açar. Hız bonusu şartı yoktur. En erken 5. tur sonunda ödül kazanılır, 6. turda kullanılabilir.

## İnceleme ve uygulama sırası

1. Dört özgün dosya beta-original.zip içinde saklandı. Ayrıştırılmış .beta kopyası ve beta-test.js ilk hatanın tekrarına ayrıldı.
2. Chrome'da Gitmek sorusuna G ve O tıklanıp kilitlenince `t is not defined` oluştu. Eski HTML olay işleyicisi render içindeki yerel takım değişkenine erişemiyordu. İstek oluşmadığı için GO değerlendirmeye hiç girmiyordu. Eski sunucuda da kilit ve pause denetimi vardı. Sunucuda GO karşılaştırma hatası gözlenmedi.
3. Eski ekranın zaman dışındaki durum değişikliklerinde tüm uygulamayı yenilemesi, odak yüzünden lobi geçişini ertelemesi ve meşgulken işlemi tekrar kuyruğa koyması etkileşim riski yaratıyordu. Eski pause ihlali ayrı bir tarayıcı vakası olarak yeniden üretilemedi. Yeni istemci sabit alanlar, olay delegasyonu ve yerel sayaç kullanır. Sunucu her işlemde oyun, tur, aşama, duraklatma sürümü, yetki, süre ve envanter denetler. Duraklatmadan önceki bekleyen istekler devamda geçersizdir.
4. game.js kurallar ve görünüm, server.js HTTP, zamanlama ve kayıt, public yalnızca kullanıcı arayüzüdür. Cevaplar sonuç aşamasına kadar istemciye verilmez. Aynı dizinde geçici dosyaya yazma, flush ve yeniden adlandırma uygulanır. Başarılı işlem kimliklerinin son 4096 tanesi bellekte tutulur. Sunucu yeniden açılınca bu liste sıfırlanır, kilitler diskte kalır.
5. Windows başlatıcısı ve izole doğrulama sunucuları eklendi. Teknik başvurular [Node dosya sistemi](https://nodejs.org/api/fs.html) ve [Playwright tarayıcı oturumları](https://playwright.dev/docs/browser-contexts).

## Tur ekonomisi

Eski planda yalnızca önceki hediyelerle 12 eksiksiz, 5 tek eksikli, 3 çift eksikli tur vardı. HOTEL H, TICKET K, TEMPLE E, PALACE A, MONUMENT N istiyordu. MUSEUM için U ve M, PASSPORT için S ve P, CONSERVATION için V ve N eksikti. Her tur joker hazır varsayılsa bile en çok 17 tur kurulabiliyordu.

### Yeni oyunların sıralaması

`schedule.js` onaylı 35 kelimeden her başlangıçta 20 benzersiz soru seçer. İlk üç soru ısınma, sonraki altı gündelik kelimeler, altı orta zorluk ve son beş ileri düzeydir. İlk kelime GO, BE veya DO olur. Yeni oyun önceki oyunun açılışıyla başlamaz. Seçim ve sıra sunucuda diske kaydedilir. Yeniden bağlanmak ya da uygulamayı yeniden başlatmak sırayı değiştirmez.

Başlangıç ABDEGORSTW. Sunucu her harfin ihtiyaç duyulan ek kopyalarını ilk gerektikleri tura göre sıralar. Her turdan önceki ortak hediyelerle yeterli kopya yoksa yeni bir kura dener. 64 başarısız denemeden sonra doğrulanan yedek dizilimi kullanır. Her kelime harf harf, market ve joker kullanmadan yeniden doğrulanır. Her hediye ancak sonraki soruda kullanılabilir.

### 2.0 sürümünden kalan kayıtların sıralaması

Bu tablo yalnızca güncelleme öncesinde başlamış ve kaydında kura bulunmayan maçlar içindir.

|Tur|Cevap|Hediye|
|---:|---|---|
|1|GO|I|
|2|BE|N|
|3|WATER|H|
|4|ROAD|L|
|5|TRAIN|U|
|6|HOTEL|C|
|7|THROW|K|
|8|TOUR|T|
|9|GUIDE|M|
|10|CASTLE|P|
|11|TICKET|E|
|12|MARKET|A|
|13|TEMPLE|U|
|14|PALACE|M|
|15|TOURISM|N|
|16|HERITAGE|S|
|17|MUSEUM|P|
|18|MONUMENT|V|
|19|PASSPORT|O|
|20|CONSERVATION|E|

20/20 tur joker ve marketsiz kurulabilir. MUSEUM iki M ve iki U, PASSPORT iki P ve iki S, CONSERVATION iki O ve iki N içerir. Harfler turdan sonra kaybolmaz. Her takımın bağımsız dijital marketi AEHILMNOPRSTUVACKEPS ile başlar. Kazanan kaptan bir kopya alır, süre biterse ilk kalan harf seçilir. Marketin işlevi ek kopya sağlamaktır. Sabit planda hiçbir doğru cevap bu kopyalara bağlı değildir. Fiziksel 40 parçalık eski liste takım başına 30 temel ve ortak harften sonra 10 ek parça bırakır. 20 market ödülünün tamamı için dijital stok kullanılır. Fiziksel sürüm test edilmedi.

3 sn hazırlık, varsayılan 20 sn cevap, 4 sn sonuç, 2 sn dağıtım, kazanan varsa 10 sn market. İki kilit erken sonuç verir. Doğru 100, yanlış veya boş 0. Tek doğru veya 500 ms'den fazla farkla önce gelen doğru +20 alır. Final iki kat. 4. turdan başlayarak iki farklı öğrencinin art arda doğrusu kalıcı joker verir. En erken 5. tur sonunda kazanılır. Her cevapta bir kez kullanılabilir.

## Çalıştırılan testler

- TEST.bat başarıyla tamamlandı. Node.js 26.15.0 ve Playwright Core ile kurulu Chrome kullanıldı. Geliştirme paketleri eksikse ilk test npm ci ile internet gerektirir. Test sunucuları geçici dizin ve rastgele yerel port kullanır.
- İki ayrı 20 turda sürekli kazanan 2520, diğer takım 0 puan aldı. Stok 20'den 0'a indi. Manuel ve otomatik market, stok dışı seçim, tekrarlı harfler, oyuncu rotasyonu, joker, yanlış cevap ve ikinci kilit denendi.
- Dönüşümlü kazanan 20 turda takımlar 1200 ve 1320 aldı. Tek kişilik takımlar joker kazanmadı. Otomatik taslak, tekrarlı sıra numarası, süre aşımı ve duraklatmada kalan sürenin korunması denendi.
- 14 ve 19 eş zamanlı HTTP oturumu, 20. oyuncunun reddi, yetkisiz başlatma, aynı kimlikli çift istek ve sıra geçirme geçti.
- Chrome'da öğretmen, projeksiyon ve iki öğrenciyle tam ekran, takım taşıma, kaptan değişimi, isim, formun korunması, GO ve OG, kilit, duraklatma, çevrimdışı kalıp geri bağlanma, F5, market duraklatma, CSV içeriği ve sunucu yeniden başlatıldıktan sonra kayıt doğrulandı.
- Ek yük testi `node classroom-test.js` ile 19 bağımsız Chrome oturumu 10+9 katıldı. İlk turda iki aktif oyuncu cevapladı. 19 ekranda sonuç ve 360/1366 piksel genişliklerde yatay taşma kontrolü geçti.
- `node schedule-test.js` ile 1.000 maç planının 20.000 sorusu, onaylı havuzun tamamı, 20 tam rastgele oyun ve eski düzende bir maç sınandı. Yanıtların erken iletilmediği ve kayıtların tekrar yüklenebildiği kontrol edildi.
- `node test.js` içinde Chrome ile altı kitapçık sayfası, yayını başlatma ve durdurma, sayfa geçişi, projeksiyonda yenileme, katılımcı yetkileri ve başlatınca otomatik kapanma doğrulandı.
- `node joker-test.js` gerçek zamanlı yedi tur oynar. İki öğrencili takımla açılış, tek öğrencili takımın durumu, erken yıldız, birden fazla yıldız ve sıra dışı kullanım sınanır. 6. turda tıklayarak, 7. turda klavyeyle joker kullanılır. Ekran görüntüleri `test-artifacts` dizininde üretilir.
- Yerel bilgisayarda iki ağ adresi ve loopback üzerinden /health başarılı. Ayrı laboratuvar bilgisayarları, güvenlik duvarından uzak LAN erişimi, Edge, elektrik kesintisi ve fiziksel projektör denenmedi. Tam 20 tur oyun motorunda çalıştırıldı.

## İnternet yayını ve kabul deneyi · 16 Aralık 2026

[wordvault.cuha.tr](https://wordvault.cuha.tr/) için cPanel'deki ayrı dizine yalnızca `deploy/index.php` yüklendi. Sayfa, öğretmen bilgisayarının imzaladığı geçici HTTPS adresini duyurur. Oyuncu istekleri Cloudflare geçidi üzerinden bilgisayardaki öğrenci sunucusuna gider. Ders ve oyun kayıtları, moderatör anahtarı ve özel imzalama anahtarı öğretmen bilgisayarında kalır. Yerel ağ seçeneği çalışmaya devam eder. Kaynakların yayın öncesi yedeği `before-online.zip` dosyasındadır.

| Kontrol | Gözlenen sonuç |
| --- | --- |
| `npm.cmd run test:online` | Yerel geçit ve PHP testleri geçti. Misafir görünümü, kaynak alan adı kontrolü, moderatör işlemlerinin reddi, katılım sınırı, eski ve geçersiz imzalı bildirimler ve tekrar gönderim doğrulandı. PHP tarayıcı testinde uzak adres benzetimle çalıştı. |
| `node online/live-test.js` | Gerçek sitede iki Chrome oturumu ile bekleme ekranı, açılış, katılım, doğru ve yanlış cevap, F5 sonrası kilit, puan ve kapanış geçti. |
| İlk toplu giriş | Aynı ağda çok sayıda yeni tarayıcı bağlantısı aynı anda açılınca HTTPS el sıkışması kesildi. Erişim birkaç dakika içinde geri geldi. Kesin neden belirlenemedi. Tüm öğrencilerin aynı saniyede siteyi açması doğrulanamadı. |
| `node online/live-test.js --classroom` | Aynı bilgisayarda iki bağımsız tarayıcı oturumu ve 17 ayrı sekme sırayla gerçek siteden katıldı. 19 farklı öğrenci anahtarı, 10+9 takım dağılımı, iki aktif oyuncu ve 19 ekranda aynı tur ve sonuç doğrulandı. İlk turda GO 120, A 0 puan aldı. F5 kilidi korudu. |
| İnternet erişim sınırı | Öğrenci geçidi yönetim, rapor, projeksiyon ve kayıt dosyasına 404 döndürdü. Oturumsuz istekte oda kodu ve oyuncular görünmedi. |
| Başlatma ve kapatma | Deneme sonunda `ONLINE_KAPAT.bat` sonrası portalın etkin adresi boşaldı. Ardından `ONLINE_BASLAT.bat` ile asıl yerel sunucuya bağlanıldı. `ONLINE_KONTROL.bat` kapalı, hazırlanıyor ve etkin durumlarında sınandı. Yeni lobide Chrome ile gerçek giriş formu ve yerel moderatörün kural kitapçığı düğmesi kontrol edildi. |

Canlı 19 kişilik deney bir turu kapsar. Farklı fiziksel bilgisayarlar ve mobil veri üzerinden saha testi yapılmadı. Derste öğrencileri birkaç saniye arayla almak ve yerel ağ adresini hazır tutmak önerilir. Ayrıntılar [internet kılavuzunda](ONLINE.md). Deneme görüntüleri [katılım](test-artifacts/online-ready.png), [19 oturumlu sonuç](test-artifacts/online-class.png) ve [Altın Joker](test-artifacts/joker.png).

Önceki 904155 odası ikinci turda duraklatılmıştı. Bağlı oyuncu olmadığı ve ayrı kopya ile etkin kayıt eşleştiği doğrulandıktan sonra yeni lobi açıldı. `data/archive-1797406116077.json` ve `data/saved-904155/state.json` birebir eşleşti. Yedek kayıt ayrı bir yerel sunucuda aynı turda duraklatılmış olarak okundu. `data/saved-904155/AC.bat` önceki kaydı bu bilgisayarda incelemek için 3012 numaralı portu kullanır. Tarayıcıdaki öğrenci oturumları başka bir porta taşınmaz. Bu özel kayıtları paylaşma.
