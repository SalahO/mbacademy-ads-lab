<?php
declare(strict_types=1);
require __DIR__ . '/auth/bootstrap.php';

start_session();
security_headers();

$config = load_config();
if (!$config) {
    header('Location: setup.php');
    exit;
}
if (is_logged_in()) {
    header('Location: ./');
    exit;
}

$ip = $_SERVER['REMOTE_ADDR'] ?? 'inconnu';
$error = '';
$state = attempts_get($ip);

if ($state['until'] > time()) {
    $error = 'Trop de tentatives. Réessayez dans ' . (int)ceil(($state['until'] - time()) / 60) . ' min.';
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!check_csrf($_POST['csrf'] ?? null)) {
        $error = 'La page a expiré. Rechargez-la puis reconnectez-vous.';
    } else {
        $user = trim((string)($_POST['user'] ?? ''));
        $pass = (string)($_POST['password'] ?? '');
        $okUser = hash_equals((string)$config['user'], $user);
        $okPass = password_verify($pass, (string)$config['hash']);
        if ($okUser && $okPass) {
            attempts_clear($ip);
            session_regenerate_id(true);
            $_SESSION['uid']  = $config['user'];
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            header('Location: ./');
            exit;
        }
        usleep(600000); // ralentit les essais automatiques
        $state = attempts_fail($ip);
        $error = $state['until'] > time()
            ? 'Trop de tentatives. Accès bloqué pendant 15 min.'
            : 'Identifiant ou mot de passe incorrect.';
    }
}

$csrf = csrf_token();
$bye  = (isset($_GET['bye']) && $_SERVER['REQUEST_METHOD'] === 'GET') ? '<p class="auth-ok">Vous êtes déconnecté.</p>' : '';
$err  = $error ? '<p class="auth-err" role="alert">' . e($error) . '</p>' : '';

auth_page('Connexion', <<<HTML
<h1>Connexion</h1>
<p class="muted">Accédez à vos projets Ads Lab.</p>
{$bye}{$err}
<form method="post" class="auth-form" autocomplete="on">
  <input type="hidden" name="csrf" value="{$csrf}">
  <div class="field"><label for="user">Identifiant</label>
    <input class="txt" id="user" name="user" autocomplete="username" required autofocus></div>
  <div class="field"><label for="password">Mot de passe</label>
    <input class="txt" id="password" name="password" type="password" autocomplete="current-password" required></div>
  <button class="btn primary auth-btn" type="submit">Se connecter</button>
</form>
HTML);
