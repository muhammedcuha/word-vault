@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
set "WV_BATCH=1"
for %%F in (BASLAT.bat launch.ps1 online\host.js online\sign.js online-gateway.js) do (
  if not exist "%%F" (
    echo Eksik dosya %%F. Proje yedegini kontrol edin.
    goto failed
  )
)
rem Yeni kurulum: Cloudflare istemcisi yoksa resmi surumu indir (SHA-256 ve imza dogrulamali).
if not exist "bin\cloudflared.exe" call CLOUDFLARED_INDIR.bat
if not exist "bin\cloudflared.exe" (
  echo bin\cloudflared.exe olmadan internet yayini acilamaz.
  goto failed
)
rem Yeni kurulum: imza anahtari yoksa once ogrenci sayfasini derleyin (anahtar ve deploy\index.php uretilir).
if not exist "data\online-signing.pem" (
  echo data\online-signing.pem yok. Yeni kurulumsa once su komutu calistirin ve deploy\index.php dosyasini sitenize yukleyin:
  echo     node online\build.js
  echo Mevcut kurulumsa anahtari yedeginizden geri yukleyin.
  goto failed
)
call BASLAT.bat
if errorlevel 1 goto failed
node online\host.js
if errorlevel 1 goto failed
exit /b 0
:failed
echo Cevrimici baglanti baslatilamadi. Mesaji kontrol edin.
pause
exit /b 1
