<?php
declare(strict_types=1);
require __DIR__ . '/auth/bootstrap.php';
require_login();
$csrf = csrf_token();
?>
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>MBAcademy Ads Lab</title>
  <meta name="description" content="Simulateur MBAcademy : rentabilité e-commerce, budget publicitaire optimal et A/B test de landing pages et de créas.">
  <meta name="theme-color" content="#ff5a1f">
  <meta name="robots" content="noindex">
  <meta name="csrf-token" content="<?= e($csrf) ?>">
  <link rel="icon" type="image/svg+xml" href="assets/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap">
  <link rel="stylesheet" href="css/styles.css">
</head>
<body>
<header class="top">
  <div class="wrap top-in">
    <div class="brand"><span class="logo"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d1f"/><stop offset="1" stop-color="#ff8a00"/></linearGradient></defs><rect width="34" height="34" rx="9" fill="url(#lg)"/><path d="M7 24V11l5 7 5-7v13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M20.5 11h4.2a3.1 3.1 0 0 1 0 6.2h-4.2zm0 6.2h4.8a3.4 3.4 0 0 1 0 6.8h-4.8z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg><span>MB<span class="ac">Academy</span></span></span><small>Ads Lab</small></div>
    <label class="proj-pick" for="proj-sel"><span>Projet</span><select id="proj-sel"></select></label>
    <nav class="tabs" role="tablist" aria-label="Sections">
      <button role="tab" data-tab="projets">Projets</button>
      <button role="tab" data-tab="dashboard">Dashboard</button>
      <button role="tab" data-tab="calibrage">Calibrage</button>
      <button role="tab" data-tab="structure">Structure</button>
      <button role="tab" data-tab="budget">Plan de budget</button>
      <button role="tab" data-tab="resultats">Résultats</button>
      <button role="tab" data-tab="analyse">Analyse A/B</button>
    </nav>
    <div class="account">
      <span class="save-state" id="save-state" aria-live="polite"></span>
      <span class="who" title="Connecté"><?= e((string)$_SESSION['uid']) ?></span>
      <form method="post" action="logout.php" id="logout-form">
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
        <button class="btn ghost" type="submit">Déconnexion</button>
      </form>
    </div>
  </div>
</header>
<main class="wrap" id="view"><p class="muted">Chargement…</p></main>

<script src="js/app.js" defer></script>
</body>
</html>
