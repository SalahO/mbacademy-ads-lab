<?php
declare(strict_types=1);
require __DIR__ . '/auth/bootstrap.php';

start_session();
security_headers();

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !check_csrf($_POST['csrf'] ?? null)) {
    header('Location: ./');
    exit;
}

$_SESSION = [];
$p = session_get_cookie_params();
setcookie(session_name(), '', [
    'expires'  => time() - 3600,
    'path'     => $p['path'],
    'secure'   => $p['secure'],
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_destroy();

header('Location: login.php?bye=1');
exit;
