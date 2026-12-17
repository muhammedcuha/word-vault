# Word Vault · İnternetten katılım

Öğrenci adresi [wordvault.cuha.tr](https://wordvault.cuha.tr). Adres aynı kalır. Öğretmen bilgisayarı oyunu yönetir. Hosting yalnızca öğrenci sayfasını ve sınıf sunucusuna ait kısa ömürlü bağlantı bilgisini tutar.

## Yeni kurulum (kendi alan adınızla)

1. PHP destekli hostinginizde bir alt alan adı açın (ör. `wordvault.okulunuz.edu.tr`) ve geçerli bir HTTPS sertifikası olduğundan emin olun.
2. `online/project.json` içindeki `site` alanına bu adresi yazın. Öğrenci sayfası, tünel ve öğrenci geçidi bu adresi kullanır.
3. Proje klasöründe `node online/build.js` çalıştırın. İlk çalıştırmada size özel `data/online-signing.pem` üretilir; `deploy/index.php` yalnızca açık anahtarı içerir.
4. `deploy/index.php` dosyasını alt alan adının kök klasörüne yükleyin. Sayfa canlı ders yokken oyunun tanıtım sayfası olarak görünür.
5. İlk yayında `ONLINE_BASLAT.bat`, Cloudflare istemcisini (`bin/cloudflared.exe`) sabit sürüm ve SHA-256 doğrulamasıyla indirir. Elle indirmek için `CLOUDFLARED_INDIR.bat`.

## Ders akışı

1. Öğretmen bilgisayarında proje klasöründen **ONLINE_BASLAT.bat** çalıştır. Yerel sunucu zaten açıksa mevcut odayı kullanır. Önceki oyun sürüyorsa öğrencilerin katılması için gerektiğinde raporu indirip **Yeni oyun** ile lobi aç. Bu işlem eski maçı arşivler.
2. Moderatör penceresi açılır. Öğretmen bilgisayarını uykuya alma ve yayın penceresini açık bırak. **Bağlantı etkin** görünmeden katılımı başlatma. Geçici adresin DNS yayılımı birkaç dakika sürebilir. **ONLINE_KONTROL.bat** siteyi, bu bilgisayara ait bağlantıyı ve öğrenci girişini kontrol eder. Odaya oyuncu eklemez.
3. Öğrencilere yalnızca **https://wordvault.cuha.tr/** adresini ve o derse ait altı haneli kodu ver. Öğrenciler telefon veya bilgisayar tarayıcısından benzersiz bir takma ad ve takım seçer. Başlamış oyuna yeni öğrenci katılamaz.
4. Sınıfta önce bir telefonda mobil veriyle sayfayı dene. Öğrencilerin sayfayı birkaç saniye arayla açması daha güvenilir. Hepsi aynı anda oyunda kalabilir. F5 aynı sekmede oturumu korur. Yerel ağ ve internet adreslerindeki tarayıcı oturumları ayrıdır.
5. Ders bittiğinde **ONLINE_KAPAT.bat** bağlantıyı bitirir. Yerel Word Vault sunucusu açık kalır. Bilgisayar aniden kapanırsa portalın çevrimdışı görünmesi yaklaşık 40–50 saniye sürebilir. Yalnızca sınıf içinde oynamak için **BASLAT.bat** yeterli.

## Bağlantı sorunu olursa

- **Şu anda aktif yarışma yok** görünüyorsa öğretmen bilgisayarında ONLINE_KONTROL.bat çalıştır. Yayın kapalıysa ONLINE_BASLAT.bat ile aç. Sayfa on saniyede bir yeniden kontrol edilir.
- **Bağlantı bekleniyor** görünüyorsa öğrencilerin sekmelerini kapatma. Moderatörden oyunu duraklat ve bağlantıyı kontrol et. Gerekiyorsa ONLINE_KAPAT.bat ile yayını kapatıp ONLINE_BASLAT.bat ile yeniden aç. Öğrenci aynı sekmede aynı adreste F5 ile yeniden bağlanabilir.
- Bir kerede çok sayıda tarayıcı açıldığında HTTPS hatası oluşursa toplu yenileme yapma. Birkaç dakika sonra bir cihazla dene. Gerekirse ders başlamadan önce sınıf ağına geç. Oyun başladıktan sonra yeni adresten giriş yapmak eski oturumu taşımaz.
- Başlatıcı diğer yayının açık olduğunu söylerse aynı klasörü başka bilgisayarda çalıştırmadığından emin ol. Önceki bağlantı beklenmedik şekilde kapandıysa 40 saniye sonra tekrar dene.

## Sınırlar

- Bu bir deneme yayınıdır. [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) geçici adres kullanır ve hizmet sürekliliği garanti etmez. Öğrenci istekleri HTTPS üzerinden Cloudflare'a ve oradan bilgisayarındaki öğrenci geçidine ulaşır. Okul ağının tünellere izin vermesi gerekir. İnternet kesintisinde yerel adresle ayrı bir oturum gerekir.
- Yönetim, projeksiyon, CSV, oyun dosyaları ve ad listeleri misafirlere kapalıdır. Oda kodunu bilenler açık lobiye katılabilir. Yetkili öğrenciler takım adlarını ve oyuncu isimlerini görebilir. İnternette gerçek ad yerine takma ad kullan.
- `data/` gizlidir. Özellikle `admin.key`, `online-signing.pem`, kayıtlar ve yedekleri paylaşma. Anahtarı kaybedersen yeni açık anahtarın bulunduğu sayfayı tekrar dağıtmak gerekir. Sunucu başka bir öğretmen bilgisayarına taşınırsa aynı anda iki bilgisayarda yayın başlatma.
- PHP sayfası kişisel kayıt dosyası almaz. İmzalı adres bildirimi ve erişim zamanı dışında oyun durumu kaydetmez. Hosting ve ağ hizmetlerinin kendi erişim günlükleri olabilir.
- Güncelleme için `node online/build.js` komutu sadece `deploy/index.php` dosyasını üretir. cPanel'de sadece bu dosyayı Word Vault alt alan adı köküne yükle. Yerel öğretmen anahtarı ve özel imza anahtarı bu dosyada bulunmaz. SSL geçerli kalmalı. Sunucu saatini otomatik eşitle, zaman farkı 45 saniyeyi geçerse bildirim reddedilir.
- Yerel denetimler için `npm.cmd run test:online` kullan. PHP, Chrome, Playwright Core, üretilen sayfa ve yerel imza anahtarı gereklidir. Canlı test `node online/live-test.js` iki, `node online/live-test.js --classroom` ise 19 öğrenciyle gerçek portalda geçici bir oyun yayınlar. Sadece ders dışında, çevrimiçi yayın kapalıyken çalıştır. Geçici sunucu asıl oda kayıtlarını değiştirmez.

