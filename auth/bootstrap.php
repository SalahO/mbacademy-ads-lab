<?php
/**
 * MBAcademy Ads Lab — authentification mono-utilisateur.
 * Fichier inclus par les pages PHP, jamais appelé directement (voir auth/.htaccess).
 */
declare(strict_types=1);

const APP_ROOT    = __DIR__ . '/..';
const CONFIG_FILE = __DIR__ . '/config.php';
const DATA_DIR    = APP_ROOT . '/data';
const SESSION_IDLE_SECONDS = 8 * 3600;   // déconnexion après 8 h d'inactivité
const MAX_FAILS   = 5;                    // tentatives ratées avant blocage
const LOCK_SECONDS = 15 * 60;             // durée du blocage

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (string)($_SERVER['SERVER_PORT'] ?? '') === '443';
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('mba_adslab');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();

    $now = time();
    if (isset($_SESSION['last']) && $now - (int)$_SESSION['last'] > SESSION_IDLE_SECONDS) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['last'] = $now;
}

function security_headers(): void
{
    header('X-Frame-Options: DENY');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
}

function load_config(): ?array
{
    if (!is_file(CONFIG_FILE)) {
        return null;
    }
    $config = require CONFIG_FILE;
    return (is_array($config) && isset($config['user'], $config['hash'])) ? $config : null;
}

function is_logged_in(): bool
{
    return !empty($_SESSION['uid']);
}

/** Pour les pages HTML : redirige vers l'installation ou la connexion si besoin. */
function require_login(): void
{
    start_session();
    security_headers();
    if (!load_config()) {
        header('Location: setup.php');
        exit;
    }
    if (!is_logged_in()) {
        header('Location: login.php');
        exit;
    }
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function check_csrf($token): bool
{
    return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function ensure_data_dir(): void
{
    foreach ([DATA_DIR, DATA_DIR . '/backups'] as $dir) {
        if (!is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
    }
    $htaccess = DATA_DIR . '/.htaccess';
    if (!is_file($htaccess)) {
        file_put_contents($htaccess, deny_all_htaccess());
    }
}

function deny_all_htaccess(): string
{
    return "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
         . "<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n";
}

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
}

/* ---------- limitation des tentatives de connexion ---------- */

function attempts_update(string $ip, ?callable $change): array
{
    ensure_data_dir();
    $file = DATA_DIR . '/attempts.json';
    $fh = fopen($file, 'c+');
    flock($fh, LOCK_EX);
    $all = json_decode(stream_get_contents($fh) ?: '{}', true) ?: [];
    $now = time();
    foreach ($all as $k => $v) {                 // purge des entrées périmées
        if (($v['until'] ?? 0) < $now && ($v['at'] ?? 0) < $now - LOCK_SECONDS) {
            unset($all[$k]);
        }
    }
    $key = hash('sha256', $ip);
    $cur = $all[$key] ?? ['n' => 0, 'until' => 0, 'at' => 0];
    if ($change) {
        $cur = $change($cur, $now);
        if ($cur === null) {
            unset($all[$key]);
            $cur = ['n' => 0, 'until' => 0, 'at' => 0];
        } else {
            $all[$key] = $cur;
        }
        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, json_encode($all));
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $cur;
}

function attempts_get(string $ip): array
{
    return attempts_update($ip, null);
}

function attempts_fail(string $ip): array
{
    return attempts_update($ip, function (array $c, int $now) {
        $c['n'] = ($c['at'] < $now - LOCK_SECONDS) ? 1 : $c['n'] + 1;
        $c['at'] = $now;
        if ($c['n'] >= MAX_FAILS) {
            $c['until'] = $now + LOCK_SECONDS;
            $c['n'] = 0;
        }
        return $c;
    });
}

function attempts_clear(string $ip): void
{
    attempts_update($ip, fn() => null);
}

/* ---------- gabarit des pages connexion / installation ---------- */

function auth_page(string $title, string $inner): void
{
    $logo = '<svg width="40" height="40" viewBox="0 0 34 34" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d1f"/><stop offset="1" stop-color="#ff8a00"/></linearGradient></defs><rect width="34" height="34" rx="9" fill="url(#lg)"/><path d="M7 24V11l5 7 5-7v13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M20.5 11h4.2a3.1 3.1 0 0 1 0 6.2h-4.2zm0 6.2h4.8a3.4 3.4 0 0 1 0 6.8h-4.8z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>';
    echo '<!doctype html><html lang="fr"><head><meta charset="utf-8">'
       . '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
       . '<meta name="robots" content="noindex">'
       . '<title>' . e($title) . ' · MBAcademy Ads Lab</title>'
       . '<link rel="icon" type="image/svg+xml" href="assets/favicon.svg">'
       . '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap">'
       . '<link rel="stylesheet" href="css/styles.css"></head><body class="auth-body">'
       . '<main class="auth-wrap"><div class="auth-card">'
       . '<div class="logo auth-logo">' . $logo . '<span>MB<span class="ac">Academy</span></span></div>'
       . $inner
       . '</div><p class="auth-foot">Ads Lab · simulateur de rentabilité publicitaire</p></main></body></html>';
}
