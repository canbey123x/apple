<?php
/**
 * ElmaCloud — elmaOS için bulut yedekleme API'si.
 * Hesaplar, oturumlar ve yedek verileri MySQL'de (config.php doluysa) veya dosyalarda saklanır.
 * Fotoğraf / ses dosyaları her iki durumda da web'den erişime kapalı "api/data" klasöründe durur.
 */
declare(strict_types=1);

const MAX_ITEM_BYTES = 50 * 1024 * 1024;
const TOKEN_DAYS = 90;
const EPHEMERAL = ['typing', 'signal'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
// Başka bir alan adındaki elmaOS (ör. Netlify) bu sunucuyu kullanabilsin diye. Kimlik doğrulama çerez değil, belirteçle yapılır.
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-Elma-Token, X-Elma-User');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

$CFG = (is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : []) + ['db_host' => 'localhost', 'db_name' => '', 'db_user' => '', 'db_pass' => '', 'quota_mb' => 200, 'allow_register' => true];
define('QUOTA_BYTES', (int)$CFG['quota_mb'] * 1024 * 1024);
$DATA = __DIR__ . '/data';

function out($data, int $code = 200): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $msg, int $code = 400): void { out(['ok' => false, 'error' => $msg], $code); }
set_exception_handler(function (Throwable $e) { error_log('ElmaCloud: ' . $e->getMessage()); fail('Sunucu hatası: ' . ($e instanceof PDOException ? 'veritabanı bağlantısı/sorgusu başarısız' : $e->getMessage()), 500); });

function init_dir(string $dir): void {
  if (!is_dir($dir) && !@mkdir($dir, 0750, true)) fail('Sunucuda "api/data" klasörü oluşturulamadı. Klasör izinlerini kontrol edin.', 500);
  if (!file_exists("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "Require all denied\nDeny from all\n");
  if (!file_exists("$dir/index.html")) @file_put_contents("$dir/index.html", '');
  if (!is_writable($dir)) fail('"api/data" klasörüne yazılamıyor. İzinleri 755 yapın.', 500);
}
function body(): array {
  static $b = null;
  if ($b === null) {
    $ct = $_SERVER['CONTENT_TYPE'] ?? '';
    $b = str_contains($ct, 'application/json') ? (json_decode(file_get_contents('php://input') ?: '', true) ?: []) : $_POST;
  }
  return $b;
}
function param(string $k, $def = null) { $b = body(); return $b[$k] ?? $_GET[$k] ?? $def; }
function clean_id(string $s): string { if (!preg_match('/^[A-Za-z0-9_\-]{1,80}$/', $s)) fail('Geçersiz kimlik'); return $s; }
function ukey(string $user): string { return hash('sha256', mb_strtolower(trim($user))); }
function read_json(string $f) { return is_file($f) ? json_decode((string)file_get_contents($f), true) : null; }
function write_json(string $f, $d): void { file_put_contents($f, json_encode($d, JSON_UNESCAPED_UNICODE), LOCK_EX); }
function rrmdir(string $d): void {
  if (!is_dir($d)) return;
  foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) $f->isDir() ? rmdir($f->getPathname()) : unlink($f->getPathname());
  rmdir($d);
}

/* ---------- Depolama: dosya ---------- */
class FileStore {
  function __construct(private string $root) {}
  private function dir(string $u): string { return $this->root . '/u_' . ukey($u); }
  function blobDir(string $u): string { $d = $this->dir($u) . '/items'; if (!is_dir($d)) mkdir($d, 0750, true); return $d; }
  function getUser(string $u): ?array { return read_json($this->dir($u) . '/account.json'); }
  function createUser(string $u, string $name, string $hash): void {
    if (!is_dir($this->dir($u))) mkdir($this->dir($u) . '/items', 0750, true);
    write_json($this->dir($u) . '/account.json', ['user' => $u, 'name' => $name, 'hash' => $hash, 'created' => time(), 'tokens' => []]);
  }
  function addToken(string $u, string $h, int $exp): void {
    $a = $this->getUser($u); $now = time();
    $a['tokens'] = array_slice(array_values(array_filter($a['tokens'] ?? [], fn($x) => $x['exp'] > $now)), -9);
    $a['tokens'][] = ['h' => $h, 'exp' => $exp];
    write_json($this->dir($u) . '/account.json', $a);
  }
  function checkToken(string $u, string $h): bool {
    foreach ($this->getUser($u)['tokens'] ?? [] as $t) if (hash_equals($t['h'], $h) && $t['exp'] > time()) return true;
    return false;
  }
  function removeToken(string $u, string $h): void {
    $a = $this->getUser($u);
    $a['tokens'] = array_values(array_filter($a['tokens'] ?? [], fn($x) => !hash_equals($x['h'], $h)));
    write_json($this->dir($u) . '/account.json', $a);
  }
  function putKV(string $u, string $json, string $device): void { file_put_contents($this->dir($u) . '/kv.json', json_encode(['ts' => time(), 'device' => $device, 'json' => $json]), LOCK_EX); }
  function getKV(string $u): ?array { return read_json($this->dir($u) . '/kv.json'); }
  function putItem(string $u, array $m): void { write_json($this->blobDir($u) . "/{$m['store']}_{$m['id']}.json", $m); }
  function getItem(string $u, string $st, string $id): ?array { return read_json($this->blobDir($u) . "/{$st}_{$id}.json"); }
  function listItems(string $u): array { $r = []; foreach (glob($this->blobDir($u) . '/*.json') ?: [] as $f) if ($m = read_json($f)) $r[] = $m; return $r; }
  function delItem(string $u, string $st, string $id): void { @unlink($this->blobDir($u) . "/{$st}_{$id}.json"); }
  function used(string $u): int { $n = 0; foreach ($this->listItems($u) as $m) $n += (int)$m['size']; $kv = $this->dir($u) . '/kv.json'; return $n + (is_file($kv) ? filesize($kv) : 0); }
  function deleteUser(string $u): void { rrmdir($this->dir($u)); }
  // Olay kuyruğu (iMesaj, okundu bilgisi, yazıyor, FaceTime sinyali, Bul komutları)
  function addEvent(string $u, string $kind, string $from, array $payload): int {
    $f = $this->dir($u) . '/events.json';
    $h = fopen($f, 'c+'); flock($h, LOCK_EX);
    $d = json_decode(stream_get_contents($h) ?: '', true) ?: ['next' => 1, 'list' => []];
    $now = time();
    $d['list'] = array_values(array_filter($d['list'], fn($e) => $e['ts'] > $now - (in_array($e['kind'], EPHEMERAL, true) ? 600 : 30 * 86400)));
    $d['list'] = array_slice($d['list'], -1500);
    $id = $d['next']++;
    $d['list'][] = ['id' => $id, 'kind' => $kind, 'from' => $from, 'data' => $payload, 'ts' => $now];
    ftruncate($h, 0); rewind($h); fwrite($h, json_encode($d, JSON_UNESCAPED_UNICODE)); fflush($h); flock($h, LOCK_UN); fclose($h);
    return $id;
  }
  function events(string $u, int $since): array {
    $d = read_json($this->dir($u) . '/events.json') ?: ['next' => 1, 'list' => []];
    return [array_values(array_filter($d['list'], fn($e) => $e['id'] > $since)), $d['next'] - 1];
  }
  function putDevice(string $u, string $id, array $data): void {
    $f = $this->dir($u) . '/devices.json'; $d = read_json($f) ?: [];
    $d[$id] = $data + ['ts' => time()]; $d[$id]['ts'] = time();
    write_json($f, $d);
  }
  function devices(string $u): array { return read_json($this->dir($u) . '/devices.json') ?: []; }
  function delDevice(string $u, string $id): void { $f = $this->dir($u) . '/devices.json'; $d = read_json($f) ?: []; unset($d[$id]); write_json($f, $d); }
}

/* ---------- Depolama: MySQL ---------- */
class DbStore {
  private PDO $db;
  function __construct(array $c, private string $root) {
    $this->db = new PDO("mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4", $c['db_user'], $c['db_pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_users (id INT AUTO_INCREMENT PRIMARY KEY, ukey CHAR(64) NOT NULL UNIQUE, username VARCHAR(64) NOT NULL, name VARCHAR(100) NOT NULL DEFAULT '', pass_hash VARCHAR(255) NOT NULL, created INT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_tokens (user_id INT NOT NULL, token_hash CHAR(64) NOT NULL, expires INT NOT NULL, PRIMARY KEY (token_hash), KEY (user_id), CONSTRAINT fk_elma_tok FOREIGN KEY (user_id) REFERENCES elma_users(id) ON DELETE CASCADE) ENGINE=InnoDB");
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_kv (user_id INT PRIMARY KEY, ts INT NOT NULL, device VARCHAR(64) NOT NULL DEFAULT '', data LONGTEXT NOT NULL, CONSTRAINT fk_elma_kv FOREIGN KEY (user_id) REFERENCES elma_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_items (user_id INT NOT NULL, store VARCHAR(20) NOT NULL, item_id VARCHAR(80) NOT NULL, size INT NOT NULL, mime VARCHAR(80) NOT NULL DEFAULT '', sig VARCHAR(120) NOT NULL DEFAULT '', meta MEDIUMTEXT NOT NULL, ts INT NOT NULL, PRIMARY KEY (user_id, store, item_id), CONSTRAINT fk_elma_it FOREIGN KEY (user_id) REFERENCES elma_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_events (id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, kind VARCHAR(16) NOT NULL, from_user VARCHAR(64) NOT NULL, data MEDIUMTEXT NOT NULL, ts INT NOT NULL, KEY (user_id, id), KEY (ts), CONSTRAINT fk_elma_ev FOREIGN KEY (user_id) REFERENCES elma_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $this->db->exec("CREATE TABLE IF NOT EXISTS elma_devices (user_id INT NOT NULL, device_id VARCHAR(80) NOT NULL, data TEXT NOT NULL, ts INT NOT NULL, PRIMARY KEY (user_id, device_id), CONSTRAINT fk_elma_dev FOREIGN KEY (user_id) REFERENCES elma_users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  }
  private function q(string $sql, array $p = []): PDOStatement { $s = $this->db->prepare($sql); $s->execute($p); return $s; }
  private function uid(string $u): int { $r = $this->q('SELECT id FROM elma_users WHERE ukey=?', [ukey($u)])->fetch(); if (!$r) fail('Hesap bulunamadı', 401); return (int)$r['id']; }
  function blobDir(string $u): string { $d = $this->root . '/u_' . ukey($u) . '/items'; if (!is_dir($d)) mkdir($d, 0750, true); return $d; }
  function getUser(string $u): ?array {
    $r = $this->q('SELECT username, name, pass_hash, created FROM elma_users WHERE ukey=?', [ukey($u)])->fetch();
    return $r ? ['user' => $r['username'], 'name' => $r['name'], 'hash' => $r['pass_hash'], 'created' => (int)$r['created']] : null;
  }
  function createUser(string $u, string $name, string $hash): void { $this->q('INSERT INTO elma_users (ukey, username, name, pass_hash, created) VALUES (?,?,?,?,?)', [ukey($u), $u, $name, $hash, time()]); }
  function addToken(string $u, string $h, int $exp): void {
    $id = $this->uid($u);
    $this->q('DELETE FROM elma_tokens WHERE user_id=? AND expires<?', [$id, time()]);
    $this->q('INSERT INTO elma_tokens (user_id, token_hash, expires) VALUES (?,?,?)', [$id, $h, $exp]);
  }
  function checkToken(string $u, string $h): bool { return (bool)$this->q('SELECT 1 FROM elma_tokens t JOIN elma_users u ON u.id=t.user_id WHERE u.ukey=? AND t.token_hash=? AND t.expires>?', [ukey($u), $h, time()])->fetch(); }
  function removeToken(string $u, string $h): void { $this->q('DELETE FROM elma_tokens WHERE user_id=? AND token_hash=?', [$this->uid($u), $h]); }
  function putKV(string $u, string $json, string $device): void { $this->q('REPLACE INTO elma_kv (user_id, ts, device, data) VALUES (?,?,?,?)', [$this->uid($u), time(), $device, $json]); }
  function getKV(string $u): ?array { $r = $this->q('SELECT ts, device, data FROM elma_kv WHERE user_id=?', [$this->uid($u)])->fetch(); return $r ? ['ts' => (int)$r['ts'], 'device' => $r['device'], 'json' => $r['data']] : null; }
  function putItem(string $u, array $m): void { $this->q('REPLACE INTO elma_items (user_id, store, item_id, size, mime, sig, meta, ts) VALUES (?,?,?,?,?,?,?,?)', [$this->uid($u), $m['store'], $m['id'], $m['size'], $m['mime'], $m['sig'], json_encode($m['meta'], JSON_UNESCAPED_UNICODE), $m['ts']]); }
  private function row(array $r): array { return ['store' => $r['store'], 'id' => $r['item_id'], 'size' => (int)$r['size'], 'mime' => $r['mime'], 'sig' => $r['sig'], 'meta' => json_decode($r['meta'], true), 'ts' => (int)$r['ts']]; }
  function getItem(string $u, string $st, string $id): ?array { $r = $this->q('SELECT * FROM elma_items WHERE user_id=? AND store=? AND item_id=?', [$this->uid($u), $st, $id])->fetch(); return $r ? $this->row($r) : null; }
  function listItems(string $u): array { return array_map([$this, 'row'], $this->q('SELECT * FROM elma_items WHERE user_id=?', [$this->uid($u)])->fetchAll()); }
  function delItem(string $u, string $st, string $id): void { $this->q('DELETE FROM elma_items WHERE user_id=? AND store=? AND item_id=?', [$this->uid($u), $st, $id]); }
  function used(string $u): int { $id = $this->uid($u); return (int)$this->q('SELECT COALESCE(SUM(size),0) n FROM elma_items WHERE user_id=?', [$id])->fetch()['n'] + (int)($this->q('SELECT COALESCE(LENGTH(data),0) n FROM elma_kv WHERE user_id=?', [$id])->fetch()['n'] ?? 0); }
  function addEvent(string $u, string $kind, string $from, array $payload): int {
    if (random_int(1, 40) === 1) $this->q("DELETE FROM elma_events WHERE ts < ? OR (kind IN ('typing','signal') AND ts < ?)", [time() - 30 * 86400, time() - 600]);
    $this->q('INSERT INTO elma_events (user_id, kind, from_user, data, ts) VALUES (?,?,?,?,?)', [$this->uid($u), $kind, $from, json_encode($payload, JSON_UNESCAPED_UNICODE), time()]);
    return (int)$this->db->lastInsertId();
  }
  function events(string $u, int $since): array {
    $id = $this->uid($u);
    $rows = $this->q('SELECT id, kind, from_user, data, ts FROM elma_events WHERE user_id=? AND id>? ORDER BY id LIMIT 500', [$id, $since])->fetchAll();
    $last = (int)($this->q('SELECT COALESCE(MAX(id),0) m FROM elma_events WHERE user_id=?', [$id])->fetch()['m']);
    return [array_map(fn($r) => ['id' => (int)$r['id'], 'kind' => $r['kind'], 'from' => $r['from_user'], 'data' => json_decode($r['data'], true), 'ts' => (int)$r['ts']], $rows), $last];
  }
  function putDevice(string $u, string $dev, array $data): void { $this->q('REPLACE INTO elma_devices (user_id, device_id, data, ts) VALUES (?,?,?,?)', [$this->uid($u), $dev, json_encode($data, JSON_UNESCAPED_UNICODE), time()]); }
  function devices(string $u): array { $r = []; foreach ($this->q('SELECT device_id, data, ts FROM elma_devices WHERE user_id=?', [$this->uid($u)])->fetchAll() as $x) $r[$x['device_id']] = (json_decode($x['data'], true) ?: []) + ['ts' => (int)$x['ts']]; return $r; }
  function delDevice(string $u, string $dev): void { $this->q('DELETE FROM elma_devices WHERE user_id=? AND device_id=?', [$this->uid($u), $dev]); }
  function deleteUser(string $u): void { $this->q('DELETE FROM elma_users WHERE ukey=?', [ukey($u)]); rrmdir($this->root . '/u_' . ukey($u)); }
}

init_dir($DATA);
$S = $CFG['db_name'] !== '' ? new DbStore($CFG, $DATA) : new FileStore($DATA);

function new_token(string $u): string { global $S; $t = bin2hex(random_bytes(24)); $S->addToken($u, hash('sha256', $t), time() + TOKEN_DAYS * 86400); return $t; }
function auth(): array {
  global $S;
  $tok = (string)($_SERVER['HTTP_X_ELMA_TOKEN'] ?? param('token', ''));
  $u = (string)($_SERVER['HTTP_X_ELMA_USER'] ?? param('user', ''));
  if ($tok === '' || $u === '') fail('Oturum açılmamış', 401);
  $acc = $S->getUser($u);
  if (!$acc) fail('Hesap bulunamadı', 401);
  $h = hash('sha256', $tok);
  if (!$S->checkToken($acc['user'], $h)) fail('Oturum süresi doldu, tekrar giriş yapın', 401);
  return [$acc['user'], $acc, $h];
}

$action = param('action', '');
switch ($action) {
  case 'ping':
    out(['ok' => true, 'name' => 'ElmaCloud', 'quota' => QUOTA_BYTES, 'db' => $S instanceof DbStore ? 'mysql' : 'files', 'register' => (bool)$CFG['allow_register']]);

  case 'register': {
    if (!$CFG['allow_register']) fail('Bu sunucuda yeni hesap açılamıyor', 403);
    $u = trim((string)param('user', ''));
    if (!preg_match('/^[\p{L}0-9_.\-]{3,32}$/u', $u)) fail('Kullanıcı adı 3-32 karakter olmalı (harf, rakam, _ . -)');
    $p = (string)param('pass', '');
    if (mb_strlen($p) < 6) fail('Parola en az 6 karakter olmalı');
    if ($S->getUser($u)) fail('Bu kullanıcı adı alınmış');
    $S->createUser($u, mb_substr(trim((string)param('name', '')) ?: $u, 0, 100), password_hash($p, PASSWORD_DEFAULT));
    out(['ok' => true, 'user' => $u, 'token' => new_token($u)]);
  }

  case 'login': {
    $acc = $S->getUser((string)param('user', ''));
    if (!$acc || !password_verify((string)param('pass', ''), $acc['hash'])) { usleep(700000); fail('Kullanıcı adı veya parola yanlış', 401); }
    out(['ok' => true, 'user' => $acc['user'], 'name' => $acc['name'], 'token' => new_token($acc['user'])]);
  }

  case 'me': {
    [$u, $acc] = auth();
    $kv = $S->getKV($u);
    out(['ok' => true, 'user' => $u, 'name' => $acc['name'], 'created' => $acc['created'], 'used' => $S->used($u), 'quota' => QUOTA_BYTES,
      'kvTime' => $kv['ts'] ?? null, 'kvDevice' => $kv['device'] ?? null, 'items' => count($S->listItems($u))]);
  }

  case 'logout': { [$u, , $h] = auth(); $S->removeToken($u, $h); out(['ok' => true]); }

  case 'put_kv': {
    [$u] = auth();
    $data = param('data');
    if (!is_array($data)) fail('Veri yok');
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    $old = $S->getKV($u);
    if (strlen($json) - strlen($old['json'] ?? '') + $S->used($u) > QUOTA_BYTES) fail('ElmaCloud depolama alanı dolu', 413);
    $S->putKV($u, $json, mb_substr((string)param('device', ''), 0, 60));
    out(['ok' => true, 'ts' => time()]);
  }

  case 'get_kv': {
    [$u] = auth();
    $kv = $S->getKV($u);
    out(['ok' => true, 'ts' => $kv['ts'] ?? null, 'data' => $kv ? json_decode($kv['json'], true) : null]);
  }

  case 'list': { [$u] = auth(); out(['ok' => true, 'items' => $S->listItems($u)]); }

  case 'put_item': {
    [$u] = auth();
    $st = clean_id((string)param('store', ''));
    $id = clean_id((string)param('id', ''));
    if (!in_array($st, ['photos', 'memos'], true)) fail('Geçersiz tür');
    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) fail('Dosya yüklenemedi (sunucunun upload_max_filesize sınırını kontrol edin)');
    $size = (int)$_FILES['file']['size'];
    if ($size > MAX_ITEM_BYTES) fail('Dosya çok büyük', 413);
    $old = $S->getItem($u, $st, $id);
    if ($size - (int)($old['size'] ?? 0) + $S->used($u) > QUOTA_BYTES) fail('ElmaCloud depolama alanı dolu', 413);
    if (!move_uploaded_file($_FILES['file']['tmp_name'], $S->blobDir($u) . "/{$st}_{$id}.bin")) fail('Dosya kaydedilemedi', 500);
    $S->putItem($u, ['store' => $st, 'id' => $id, 'size' => $size, 'mime' => mb_substr((string)($_FILES['file']['type'] ?? ''), 0, 80), 'sig' => mb_substr((string)param('sig', ''), 0, 120), 'meta' => json_decode((string)param('meta', '{}'), true) ?: [], 'ts' => time()]);
    out(['ok' => true]);
  }

  case 'get_item': {
    [$u] = auth();
    $st = clean_id((string)param('store', '')); $id = clean_id((string)param('id', ''));
    $m = $S->getItem($u, $st, $id);
    $f = $S->blobDir($u) . "/{$st}_{$id}.bin";
    if (!$m || !is_file($f)) fail('Bulunamadı', 404);
    header('Content-Type: ' . ($m['mime'] ?: 'application/octet-stream'));
    header('Content-Length: ' . filesize($f));
    readfile($f);
    exit;
  }

  case 'del_item': {
    [$u] = auth();
    $st = clean_id((string)param('store', '')); $id = clean_id((string)param('id', ''));
    $S->delItem($u, $st, $id);
    @unlink($S->blobDir($u) . "/{$st}_{$id}.bin");
    out(['ok' => true]);
  }

  case 'delete_account': {
    [$u, $acc] = auth();
    if (!password_verify((string)param('pass', ''), $acc['hash'])) fail('Parola yanlış', 401);
    $S->deleteUser($u);
    out(['ok' => true]);
  }

  /* ---------- iMesaj / FaceTime / Bul ---------- */
  case 'lookup': {
    auth();
    $acc = $S->getUser((string)param('user', ''));
    if (!$acc) fail('Bu kullanıcı adıyla bir ElmaCloud hesabı yok', 404);
    out(['ok' => true, 'user' => $acc['user'], 'name' => $acc['name']]);
  }

  case 'send': {
    // kind: msg (iMesaj), read (okundu), typing (yazıyor), signal (FaceTime)
    [$u, $acc] = auth();
    $kind = (string)param('kind', '');
    if (!in_array($kind, ['msg', 'read', 'typing', 'signal'], true)) fail('Geçersiz tür');
    $to = $S->getUser((string)param('to', ''));
    if (!$to) fail('Alıcı bulunamadı', 404);
    $data = param('data');
    if (!is_array($data)) fail('Veri yok');
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    if (strlen($json) > 3 * 1024 * 1024) fail('Mesaj çok büyük', 413);
    $data['fromName'] = $acc['name'];
    $id = $S->addEvent($to['user'], $kind, $u, $data);
    // iMesaj gönderilenler, hesabın diğer cihazlarında da görünsün
    if ($kind === 'msg' && mb_strtolower($to['user']) !== mb_strtolower($u)) $S->addEvent($u, 'sent', $u, $data + ['to' => $to['user'], 'toName' => $to['name']]);
    if ($kind === 'read') $S->addEvent($u, 'readme', $u, $data + ['to' => $to['user']]);
    out(['ok' => true, 'id' => $id, 'ts' => time()]);
  }

  case 'poll': {
    [$u] = auth();
    [$list, $last] = $S->events($u, (int)param('since', 0));
    out(['ok' => true, 'events' => $list, 'last' => $last, 'now' => time()]);
  }

  case 'dev_report': {
    [$u] = auth();
    $dev = clean_id((string)param('device', ''));
    $d = param('data');
    if (!is_array($d)) fail('Veri yok');
    $old = $S->devices($u)[$dev] ?? [];
    $keep = array_intersect_key($old, ['lat' => 1, 'lon' => 1, 'acc' => 1, 'locTs' => 1]);
    $clean = ['name' => mb_substr((string)($d['name'] ?? 'Cihaz'), 0, 60), 'model' => mb_substr((string)($d['model'] ?? ''), 0, 60), 'battery' => (float)($d['battery'] ?? 0), 'charging' => !empty($d['charging']), 'lost' => $d['lost'] ?? null];
    if (isset($d['lat'], $d['lon']) && is_numeric($d['lat']) && is_numeric($d['lon'])) $keep = ['lat' => (float)$d['lat'], 'lon' => (float)$d['lon'], 'acc' => (float)($d['acc'] ?? 0), 'locTs' => time()];
    $S->putDevice($u, $dev, $clean + $keep);
    out(['ok' => true]);
  }

  case 'devices': { [$u] = auth(); out(['ok' => true, 'devices' => $S->devices($u), 'now' => time()]); }

  case 'dev_cmd': {
    [$u] = auth();
    $dev = clean_id((string)param('device', ''));
    $cmd = (string)param('cmd', '');
    if (!in_array($cmd, ['sound', 'lost', 'found', 'remove'], true)) fail('Geçersiz komut');
    if ($cmd === 'remove') { $S->delDevice($u, $dev); out(['ok' => true]); }
    $S->addEvent($u, 'cmd', $u, ['device' => $dev, 'cmd' => $cmd, 'msg' => mb_substr((string)param('msg', ''), 0, 200), 'phone' => mb_substr((string)param('phone', ''), 0, 40)]);
    out(['ok' => true]);
  }

  default:
    fail('Bilinmeyen işlem', 404);
}
