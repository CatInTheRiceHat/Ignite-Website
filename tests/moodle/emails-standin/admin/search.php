<?php
// The pretend site's Site administration page, as far as the Email panel goes. The Email Studio link is whatever the
// plugin's own settings.php adds, so it appears here only when the plugin would add it in Moodle.
require_once(__DIR__ . '/../config.php');
require_login();
$ADMIN = new standin_admin();
$hassiteconfig = true;
require standin::$plugin . '/settings.php';
?>
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Site administration (stand-in)</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;color:#1d2125}details{border:1px solid #dee2e6;border-radius:8px;margin:0 0 8px}summary{padding:8px 16px;font-weight:700;cursor:pointer}ul{list-style:none;margin:0;padding:0 16px 10px}li{margin:0 0 4px}a{color:#0f6cbf}.note{color:#6a737b;font-size:14px}</style></head>
<body>
<h1>Site administration</h1>
<p class="note">This is a stand-in for Moodle, used to try Email Studio before it goes on the real site.</p>
<h2>Server</h2>
<details open data-category="email">
<summary>Email</summary>
<ul>
<li><a href="#">Outgoing mail configuration</a></li>
<li><a href="#">Incoming mail configuration</a></li>
<li><a href="#">Message handlers</a></li>
<?php foreach ($ADMIN->added as $entry) { if ($entry['parent'] === 'email') { ?>
<li><a href="<?php echo $entry['page']->url->out(); ?>"><?php echo s($entry['page']->visiblename); ?></a></li>
<?php } } ?>
</ul>
</details>
</body>
</html>
