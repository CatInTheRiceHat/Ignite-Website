<?php
// The pretend site's sign-in page. Signing in starts a new session with a new session key, as Moodle does.
require_once(__DIR__ . '/../config.php');
?>
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Log in (stand-in)</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:480px;margin:60px auto;padding:0 20px">
<h1>Log in to the site</h1>
<p><a href="/standin.php?signin=1">Sign in as a member of staff</a></p>
</body></html>
