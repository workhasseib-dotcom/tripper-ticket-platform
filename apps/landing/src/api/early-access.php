<?php
/**
 * Early-access intake for the Tripper Ticket landing page (included in a build only when
 * site.config.json earlyAccess.mode = "form").
 *
 * Behaviour: validates one JSON request and sends ONE email to the recipient configured SERVER-SIDE.
 * It stores nothing else. Compatible with PHP 7.4+.
 *
 * Configuration lives OUTSIDE the web root and is never part of the artifact or the repository:
 * see apps/landing/server/early-access-config.sample.php. No secret reaches the browser.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function ea_respond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}

function ea_len(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

function ea_load_config(): ?array
{
    $candidates = [];
    $env = getenv('TT_EARLY_ACCESS_CONFIG');
    if (is_string($env) && $env !== '') {
        $candidates[] = $env;
    }
    $root = isset($_SERVER['DOCUMENT_ROOT']) ? (string) $_SERVER['DOCUMENT_ROOT'] : '';
    if ($root !== '') {
        $candidates[] = dirname(rtrim($root, '/\\')) . '/tripper-ticket-config/early-access.php';
    }
    foreach ($candidates as $path) {
        if (is_file($path) && is_readable($path)) {
            $cfg = include $path;
            if (is_array($cfg)) {
                return $cfg;
            }
        }
    }
    return null;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    ea_respond(405, ['ok' => false, 'error' => 'method_not_allowed']);
}

$cfg = ea_load_config();
$recipient = is_array($cfg) ? ($cfg['recipient'] ?? '') : '';
$from = is_array($cfg) ? ($cfg['from'] ?? '') : '';
$salt = is_array($cfg) ? ($cfg['salt'] ?? '') : '';
$origins = is_array($cfg) && isset($cfg['allowed_origins']) && is_array($cfg['allowed_origins']) ? $cfg['allowed_origins'] : [];
if (
    !is_string($recipient) || !filter_var($recipient, FILTER_VALIDATE_EMAIL)
    || !is_string($from) || !filter_var($from, FILTER_VALIDATE_EMAIL)
    || !is_string($salt) || strlen($salt) < 24
    || count($origins) === 0
) {
    // Not configured: fail closed and send nothing.
    ea_respond(503, ['ok' => false, 'error' => 'unavailable']);
}

// Same-origin only. Browsers always send Origin on a cross-site or fetch() POST.
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if ($origin === '' || !in_array($origin, $origins, true)) {
    ea_respond(403, ['ok' => false, 'error' => 'forbidden']);
}

$ctype = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
if (strpos($ctype, 'application/json') !== 0) {
    ea_respond(415, ['ok' => false, 'error' => 'unsupported_media_type']);
}

$raw = file_get_contents('php://input', false, null, 0, 8193);
if ($raw === false || strlen($raw) > 8192 || $raw === '') {
    ea_respond(413, ['ok' => false, 'error' => 'invalid_request']);
}
$data = json_decode($raw, true);
if (!is_array($data)) {
    ea_respond(400, ['ok' => false, 'error' => 'invalid_request']);
}

// Bots: filled honeypot or implausibly fast submission get a silent success and nothing is sent.
$honeypot = isset($data['website']) && is_string($data['website']) ? $data['website'] : '';
$elapsed = isset($data['elapsed_ms']) && is_int($data['elapsed_ms']) ? $data['elapsed_ms'] : 0;
if ($honeypot !== '' || $elapsed < 3000) {
    ea_respond(200, ['ok' => true]);
}

function ea_line(array $d, string $key, int $min, int $max): ?string
{
    if (!isset($d[$key]) || !is_string($d[$key])) {
        return null;
    }
    $v = trim($d[$key]);
    if (preg_match('/[\x00-\x1F\x7F]/', $v) === 1) {
        return null;
    }
    $n = ea_len($v);
    return ($n >= $min && $n <= $max) ? $v : null;
}

$name = ea_line($data, 'name', 2, 100);
$company = ea_line($data, 'company', 2, 150);
$email = ea_line($data, 'email', 5, 254);
$types = ['dmc', 'tour_operator', 'travel_agency', 'transfer_operator', 'supplier', 'multi_business', 'other'];
$type = isset($data['business_type']) && is_string($data['business_type']) && in_array($data['business_type'], $types, true)
    ? $data['business_type'] : null;
$consent = isset($data['consent']) && $data['consent'] === true;

$message = '';
if (isset($data['message'])) {
    if (!is_string($data['message'])) {
        ea_respond(422, ['ok' => false, 'error' => 'invalid_fields']);
    }
    $message = str_replace(["\r\n", "\r"], "\n", trim($data['message']));
    if (ea_len($message) > 1000 || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $message) === 1) {
        ea_respond(422, ['ok' => false, 'error' => 'invalid_fields']);
    }
}

if ($name === null || $company === null || $email === null || $type === null || !$consent || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    ea_respond(422, ['ok' => false, 'error' => 'invalid_fields']);
}

// Rate limit: 5 per hour per connection and 300 per day overall. Only HMAC hashes are kept, in the temp directory.
$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
$dir = rtrim(sys_get_temp_dir(), '/\\') . '/tt-ea-' . substr(hash('sha256', $salt), 0, 12);
if (!is_dir($dir)) {
    @mkdir($dir, 0700, true);
}
function ea_hit(string $file, int $window, int $limit): bool
{
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        return true; // storage unavailable: do not block legitimate users
    }
    flock($fh, LOCK_EX);
    $now = time();
    $stamps = json_decode((string) stream_get_contents($fh), true);
    $stamps = is_array($stamps) ? array_values(array_filter($stamps, static function ($t) use ($now, $window) {
        return is_int($t) && $t > $now - $window;
    })) : [];
    $allowed = count($stamps) < $limit;
    if ($allowed) {
        $stamps[] = $now;
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($stamps));
    flock($fh, LOCK_UN);
    fclose($fh);
    return $allowed;
}
if (mt_rand(1, 50) === 1) {
    foreach ((array) glob($dir . '/*.json') as $f) {
        if (@filemtime($f) < time() - 172800) {
            @unlink($f);
        }
    }
}
$ipFile = $dir . '/ip-' . hash_hmac('sha256', $ip, $salt) . '.json';
if (!ea_hit($ipFile, 3600, 5) || !ea_hit($dir . '/global.json', 86400, 300)) {
    ea_respond(429, ['ok' => false, 'error' => 'rate_limited']);
}

$labels = [
    'dmc' => 'DMC', 'tour_operator' => 'Tour operator', 'travel_agency' => 'Travel agency',
    'transfer_operator' => 'Transfer operator', 'supplier' => 'Travel-service supplier',
    'multi_business' => 'Multi-business travel group', 'other' => 'Other',
];
$body = "New early-access request (Tripper Ticket website)\n\n"
    . "Name: {$name}\nWork email: {$email}\nCompany: {$company}\nBusiness type: {$labels[$type]}\n"
    . 'Consent given: yes (' . gmdate('Y-m-d H:i') . " UTC)\n\nMessage:\n"
    . ($message === '' ? '(none)' : $message) . "\n";

$headers = [
    'From: ' . $from,
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];
$params = '-f' . $from;
$sent = @mail($recipient, 'Tripper Ticket early-access request', $body, implode("\r\n", $headers), $params);
if (!$sent) {
    ea_respond(502, ['ok' => false, 'error' => 'delivery_failed']);
}
ea_respond(200, ['ok' => true]);
