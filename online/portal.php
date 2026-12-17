<?php
// Word Vault: the hosting account stores only the last signed address, never the host signing key.
declare(strict_types=1);
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Frame-Options: DENY');
$host = '@@HOST@@';
$local = PHP_SAPI === 'cli-server' && $_SERVER['SERVER_NAME'] === '127.0.0.1';
if (!$local && strtolower($_SERVER['HTTP_HOST'] ?? '') !== $host) { http_response_code(404); exit; }
if (!$local && (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off')) {
    header('Location: https://@@HOST@@/', true, 302);
    exit;
}
$key = <<<'PEM'
@@PUBLIC@@
PEM;
$state = __DIR__ . '/.wv-presence.json';
function respond($status, $body) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_GET['announce'])) respond(404, []);
    $packet = json_decode(file_get_contents('php://input', false, null, 0, 2048), true);
    $msg = $packet['message'] ?? null;
    $sig = $packet['signature'] ?? null;
    if (!is_string($msg) || !is_string($sig) || !function_exists('openssl_verify') ||
        openssl_verify($msg, base64_decode($sig, true) ?: '', $key, OPENSSL_ALGO_SHA256) !== 1)
        respond(403, ['error'=>'signature']);
    $record = json_decode($msg, true);
    $stamp = $record['time'] ?? 0;
    $address = $record['origin'] ?? null;
    $now = (int)floor(microtime(true)*1000);
    if (!is_int($stamp) || abs($now-$stamp)>45000 ||
        !is_string($address) || ($address !== '' &&
        !preg_match('~^https://[a-z0-9-]{4,120}\\.trycloudflare\\.com$~D', $address)))
        respond(400, ['error'=>'time or origin']);
    $f = @fopen($state, 'c+');
    if (!$f || !flock($f, LOCK_EX)) respond(503, ['error'=>'write']);
    $old = json_decode(stream_get_contents($f), true);
    if (($old['time'] ?? 0) >= $stamp) { fclose($f); respond(409, ['error'=>'old']); }
    rewind($f);
    $out = json_encode(['origin'=>$address,'time'=>$stamp,'until'=>time()+40]);
    if (!ftruncate($f,0) || fwrite($f,$out)!==strlen($out)) respond(503,['error'=>'write']);
    fflush($f);
    fclose($f);
    respond(200,['ok'=>true]);
}
if (isset($_GET['status'])) {
    $f = @fopen($state,'r');
    $saved = null;
    if ($f && flock($f,LOCK_SH)) {
        $saved = json_decode(stream_get_contents($f),true);
        fclose($f);
    }
    respond(200, ['service'=>'word-vault-portal','origin'=>($saved['until']??0)>time() ? $saved['origin'] : '']);
}
$nonce=base64_encode(random_bytes(20));
header("Content-Security-Policy: default-src 'none'; script-src 'nonce-$nonce'; style-src 'nonce-$nonce'; font-src data:; img-src 'self'; connect-src 'self' https://*.trycloudflare.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
header('Content-Type: text/html; charset=utf-8');
?>
@@HTML@@
