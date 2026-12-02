<?php
/**
 * Installation : crée le compte unique (identifiant + mot de passe chiffré).
 * Ne fonctionne que tant que auth/config.php n'existe pas.
 */
declare(strict_types=1);
require __DIR__ . '/auth/bootstrap.php';

start_session();
security_headers();

if (load_config()) {
    header('Location: login.php');
    exit;
}

$error = '';
$user  = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $user  = trim((string)($_POST['user'] ?? ''));
    $pass  = (string)($_POST['password'] ?? '');
    $pass2 = (string)($_POST['password2'] ?? '');

    if (!check_csrf($_POST['csrf'] ?? null)) {
        $error = 'La page a expiré. Rechargez-la et recommencez.';
    } elseif (!preg_match('/^[A-Za-z0-9._@-]{3,64}$/', $user)) {
        $error = "L'identifiant doit faire 3 à 64 caractères : lettres, chiffres, point, tiret, @ ou _.";
    } elseif (mb_strlen($pass) < 10) {
        $error = 'Le mot de passe doit faire au moins 10 caractères.';
    } elseif ($pass !== $pass2) {
        $error = 'Les deux mots de passe ne sont pas identiques.';
    } else {
        $content = "<?php\n// Compte Ads Lab créé le " . date('Y-m-d H:i') . ". Ne pas publier ce fichier.\n"
                 . "// Pour changer de mot de passe : supprimez ce fichier puis rouvrez setup.php.\n"
                 . 'return ' . var_export([
                     'user' => $user,
                     'hash' => password_hash($pass, PASSWORD_DEFAULT),
                 ], true) . ";\n";
        if (@file_put_contents(CONFIG_FILE, $content, LOCK_EX) === false) {
            $error = "Impossible d'écrire auth/config.php. Vérifiez que le dossier auth est accessible en écriture (droits 755).";
        } else {
            @chmod(CONFIG_FILE, 0640);
            ensure_data_dir();
            $htaccess = __DIR__ . '/auth/.htaccess';
            if (!is_file($htaccess)) {
                file_put_contents($htaccess, deny_all_htaccess());
            }
            session_regenerate_id(true);
            $_SESSION['uid']  = $user;
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
            header('Location: ./');
            exit;
        }
    }
}

$csrf = csrf_token();
$err  = $error ? '<p class="auth-err" role="alert">' . e($error) . '</p>' : '';
$u    = e($user);

auth_page('Créer votre compte', <<<HTML
<h1>Créer votre compte</h1>
<p class="muted">Première installation. Choisissez l'identifiant et le mot de passe qui protégeront vos projets. Cette page se désactive dès que le compte est créé.</p>
{$err}
<form method="post" class="auth-form">
  <input type="hidden" name="csrf" value="{$csrf}">
  <div class="field"><label for="user">Identifiant</label>
    <input class="txt" id="user" name="user" value="{$u}" autocomplete="username" required autofocus></div>
  <div class="field"><label for="password">Mot de passe <span class="muted">(10 caractères minimum)</span></label>
    <input class="txt" id="password" name="password" type="password" autocomplete="new-password" minlength="10" required></div>
  <div class="field"><label for="password2">Confirmer le mot de passe</label>
    <input class="txt" id="password2" name="password2" type="password" autocomplete="new-password" minlength="10" required></div>
  <button class="btn primary auth-btn" type="submit">Créer mon compte</button>
</form>
HTML);
