@echo off
rem Word Vault - internet yayini icin Cloudflare Tunnel istemcisini (cloudflared) resmi GitHub surumunden indirir.
rem Yalnizca ONLINE_BASLAT.bat kullanacaksaniz gereklidir; yerel ag oyunu icin gerekmez.
rem Surum sabittir: online\host.js yalnizca bu dosyanin SHA-256 ozetini kabul eder.
setlocal
cd /d "%~dp0"
set "CF_VERSION=2026.12.0"
set "CF_SHA256=d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba"
set "CF_URL=https://github.com/cloudflare/cloudflared/releases/download/%CF_VERSION%/cloudflared-windows-amd64.exe"
if exist "bin\cloudflared.exe" (
  echo bin\cloudflared.exe zaten var.
  goto done
)
if not exist bin mkdir bin
echo Cloudflare cloudflared %CF_VERSION% indiriliyor:
echo %CF_URL%
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; $f='bin\cloudflared.exe'; Invoke-WebRequest -UseBasicParsing -Uri $env:CF_URL -OutFile $f; $h=(Get-FileHash $f -Algorithm SHA256).Hash.ToLower(); $sig=Get-AuthenticodeSignature $f; if ($h -ne $env:CF_SHA256 -or $sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike '*Cloudflare, Inc.*') { Remove-Item $f; throw 'Dosya dogrulanamadi (SHA-256 veya Cloudflare imzasi), silindi.' }"
if errorlevel 1 (
  echo Indirme basarisiz oldu. Dosyayi yukaridaki adresten elle indirip bin\cloudflared.exe olarak kaydedebilirsiniz.
  goto done
)
echo Hazir: bin\cloudflared.exe (SHA-256 ve Cloudflare imzasi dogrulandi)
:done
if not defined WV_BATCH pause
