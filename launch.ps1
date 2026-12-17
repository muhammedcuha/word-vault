param([switch]$TestMode)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
try {
 if (!(Get-Command node.exe -ErrorAction SilentlyContinue)) {throw 'Node.js 22 veya daha yeni LTS kurun.'}
 $version=node.exe -p "process.versions.node"
 Write-Host "Node.js $version"
 if ([version]$version -lt [version]'22.0.0') {throw 'Node.js 22 veya ustu gerekli.'}
 foreach ($item in 'server.js','game.js','schedule.js','public/index.html','public/app.js','public/style.css','public/rules.js','public/rules.css','package.json','package-lock.json','test.js','schedule-test.js','joker-test.js') {
  if (!(Test-Path -LiteralPath $item -PathType Leaf)) {throw "Eksik dosya $item"}
  if ($item.EndsWith('.js')) {node.exe --check $item; if ($LASTEXITCODE) {throw "Kod hatasi $item"}}
 }
 node.exe -e "require('./game')"
 if ($LASTEXITCODE) {throw 'Tur plani gecersiz.'}
 if ($TestMode) {
  if (!(Test-Path node_modules/playwright-core/package.json)) {
   Write-Host 'Test bagimliliklari kuruluyor. Ilk kurulum internet gerektirir.'
   npm.cmd ci --no-audit --no-fund
   if ($LASTEXITCODE) {throw 'npm kurulumu basarisiz.'}
  }
  if (!(Test-Path "$env:ProgramFiles\Google\Chrome\Application\chrome.exe")) {$env:WV_BROWSER='msedge'}
  foreach ($suite in 'schedule-test.js','test.js','joker-test.js') {
   Write-Host "Test $suite"
   node.exe $suite
   if ($LASTEXITCODE) {throw "Test basarisiz ($suite). Chrome veya Edge kurulumunu ve yukaridaki hatayi kontrol edin."}
  }
  Write-Host 'Testler gecti.' -ForegroundColor Green
  exit 0
 }
 $port=if ($env:PORT) {[int]$env:PORT} else {3010}
 if ($port -lt 1 -or $port -gt 65535) {throw 'Gecersiz PORT'}
 $base="http://127.0.0.1:$port"
 function Test-VaultHealth {
  try {return ((Invoke-RestMethod -Uri "$base/health" -TimeoutSec 2).service -eq 'word-vault')} catch {return $false}
 }
 try {
  Get-NetFirewallProfile | ForEach-Object {Write-Host "Guvenlik duvari $($_.Name) etkin=$($_.Enabled)"}
  Get-NetConnectionProfile | ForEach-Object {Write-Host "Ag $($_.InterfaceAlias) $($_.NetworkCategory)"}
 } catch {Write-Warning 'Guvenlik duvari durumu okunamadi.'}
 Write-Host "Guvenlik duvarini kapatmayin. Yalniz yetkili okul alt aginda TCP $port erisimini kontrol edin."
 $listeners=Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
 if ($listeners) {
  if (!(Test-VaultHealth)) {throw "Port $port baska uygulamada. Farkli PORT secin."}
  Write-Host 'Sunucu zaten calisiyor.'
 } else {
  $env:WV_LAUNCH='1'
  $proc=Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'server.js' -WorkingDirectory $PSScriptRoot -PassThru -WindowStyle Hidden -RedirectStandardError "$PSScriptRoot\startup.log"
  for ($i=0;$i -lt 30;$i++) {Start-Sleep -Milliseconds 250; if ($proc.HasExited -or (Test-VaultHealth)) {break}}
  if ($proc.HasExited -or !(Test-VaultHealth)) {throw 'Sunucu baslatilamadi. startup.log dosyasina bakin.'}
 }
 $data=if ($env:WV_DATA) {$env:WV_DATA} else {'data'}
 $secret=(Get-Content -Raw -LiteralPath (Join-Path $data 'admin.key')).Trim()
 $state=Invoke-RestMethod -Uri "$base/api" -Headers @{'x-token'=$secret}
 if (!$state.admin) {throw 'Portta farkli bir Word Vault var. PORT degerini degistirin.'}
 Write-Host "Sunucu hazir. ODA $($state.room)" -ForegroundColor Green
 $ips=Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {$_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.InterfaceAlias -notlike 'vEthernet*'}
 foreach ($ip in $ips) {Write-Host "OGRENCI ($($ip.InterfaceAlias)) http://$($ip.IPAddress):$port" -ForegroundColor Cyan}
 if (!$ips) {Write-Warning 'Yerel IP bulunamadi. Wi-Fi veya Ethernet baglantisini kontrol edin.'}
 Write-Host "Projeksiyon $base/display"
 Write-Host "Sunucu arka planda calisir. PID $((Get-NetTCPConnection -LocalPort $port -State Listen | Select-Object -First 1).OwningProcess)"
 Start-Process "$base/admin#$secret"
} catch {Write-Host "HATA $($_.Exception.Message)" -ForegroundColor Red; exit 1}
