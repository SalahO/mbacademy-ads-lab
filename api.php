<?php
/**
 * API des projets.
 *  GET  api.php  → { store: {...} | null, savedAt }
 *  POST api.php  → enregistre le JSON reçu (en-tête X-CSRF-Token obligatoire)
 */
declare(strict_types=1);
require __DIR__ . '/auth/bootstrap.php';

const MAX_BYTES   = 5 * 1024 * 1024;
const KEEP_BACKUPS = 30;
const BACKUP_EVERY = 600; // une sauvegarde de secours toutes les 10 min au plus

start_session();
security_headers();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function reply(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (!load_config() || !is_logged_in()) {
    reply(401, ['error' => 'Non connecté']);
}

ensure_data_dir();
$file = DATA_DIR . '/store.json';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!is_file($file)) {
        reply(200, ['store' => null]);
    }
    $store = json_decode((string)file_get_contents($file), true);
    reply(200, ['store' => $store, 'savedAt' => filemtime($file)]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(405, ['error' => 'Méthode non autorisée']);
}
if (!check_csrf($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
    reply(403, ['error' => 'Jeton de sécurité invalide, rechargez la page']);
}

$raw = (string)file_get_contents('php://input', false, null, 0, MAX_BYTES + 1);
if (strlen($raw) > MAX_BYTES) {
    reply(413, ['error' => 'Données trop volumineuses']);
}
$data = json_decode($raw, true);
if (!is_array($data) || !isset($data['projects']) || !is_array($data['projects']) || count($data['projects']) === 0) {
    reply(400, ['error' => 'Format de projets invalide']);
}

// Sauvegarde de secours de la version précédente
if (is_file($file)) {
    $backups = glob(DATA_DIR . '/backups/store-*.json') ?: [];
    sort($backups);
    $last = end($backups);
    if (!$last || filemtime($last) < time() - BACKUP_EVERY) {
        copy($file, DATA_DIR . '/backups/store-' . date('Ymd-His') . '.json');
        $backups = glob(DATA_DIR . '/backups/store-*.json') ?: [];
        sort($backups);
        foreach (array_slice($backups, 0, max(0, count($backups) - KEEP_BACKUPS)) as $old) {
            @unlink($old);
        }
    }
}

// Écriture atomique
$tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
if (file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_UNICODE), LOCK_EX) === false || !rename($tmp, $file)) {
    @unlink($tmp);
    reply(500, ['error' => "Écriture impossible sur le serveur"]);
}
@chmod($file, 0640);

reply(200, ['ok' => true, 'savedAt' => time()]);
