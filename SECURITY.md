# Güvenlik

## Gizli dosyalar

`data/` klasörü öğretmen bilgisayarında kalmalıdır. Hiçbir yere yüklenmemeli, depoya eklenmemeli, paylaşılmamalıdır.

| Dosya | İçerik |
|---|---|
| `data/admin.key` | Moderatör (öğretmen) anahtarı. Bilen kişi oyunu yönetebilir. |
| `data/online-signing.pem` | İnternet yayınının özel imza anahtarı. Bilen kişi öğrencileri başka bir adrese yönlendirebilir. |
| `data/state.json`, `data/archive-*.json` | Oyun durumu, öğrenci takma adları ve cevapları. |

- **Anahtarlar sızdıysa:** Sunucuyu durdurun ve `admin.key` dosyasını silin; yeniden başlatınca yeni anahtar üretilir.
- **İmza anahtarı sızdıysa:** `online-signing.pem` dosyasını silin, `node online/build.js` ile yeni `deploy/index.php` üretin ve sitenize yeniden yükleyin.

## Tasarım gereği korunanlar

- **Öğretmen uçları internete kapalıdır:** Öğretmen paneli, projeksiyon ve CSV raporu yalnızca öğretmen bilgisayarından açılır. İnternetteki öğrenci geçidi bunlara erişemez.
- **Doğru cevap gizlidir:** Sonuç aşamasına kadar öğrenci tarayıcısına gönderilmez.
- **PHP sayfası en az veriyle çalışır:**
  - Yalnızca imzalı ve 45 saniyeden yeni adres bildirimlerini kabul eder.
  - Yalnızca `*.trycloudflare.com` adreslerine izin verir.
  - Katı bir İçerik Güvenliği Politikası (CSP) kullanır.
  - Kişisel veri saklamaz.
- **Cloudflare istemcisi doğrulanır:** `bin/cloudflared.exe` dosyası SHA-256 özetiyle doğrulanmadan çalıştırılmaz.

## Bildirim

Bir güvenlik açığı bulduysanız lütfen herkese açık bir "issue" açmak yerine [cuha.tr](https://cuha.tr/) üzerindeki e-posta adresine yazın.
