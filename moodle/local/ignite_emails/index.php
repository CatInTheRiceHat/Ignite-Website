<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Email Studio: design, preview and export Ignite's emails. Staff only. Nothing is sent from here.
// The page is Email Studio alone, without Moodle's own header and styles, so the editor has the whole
// window and looks the same as it does on the Ignite website.
require_once(__DIR__ . '/../../config.php');

require_login(null, false);
$system = context_system::instance();
require_capability(\local_ignite_emails\library::CAPABILITY, $system);

// After signing in again in another tab, the open editor asks for the new session key here, so
// unsaved work can still be saved without reloading the page.
if (optional_param('session', 0, PARAM_BOOL)) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['sesskey' => sesskey()]);
    exit;
}

$PAGE->set_context($system);
$PAGE->set_url('/local/ignite_emails/index.php');

$name = static fn(string $key): string => get_string($key, 'local_ignite_emails');
$script = __DIR__ . '/app/studio.js';
$styles = __DIR__ . '/app/studio.css';
$ready = is_readable($script) && is_readable($styles);
$app = (new moodle_url('/local/ignite_emails/app'))->out(false);
$page = (new moodle_url('/local/ignite_emails/index.php'))->out(false);
$setup = [
    'service' => (new moodle_url('/lib/ajax/service.php'))->out(false),
    'sesskey' => sesskey(),
    'renew' => $page . '?session=1',
    'assetBase' => \local_ignite_emails\library::artwork_site(),
    'exit' => ['href' => (new moodle_url('/admin/search.php'))->out(false), 'label' => $name('back')],
];

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?php echo s($name('studio')); ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&amp;family=Poppins:wght@600;700;800&amp;family=Rammetto+One&amp;display=swap" rel="stylesheet">
<?php if ($ready) { ?>
<link rel="stylesheet" href="<?php echo s($app . '/studio.css?v=' . filemtime($styles)); ?>">
<?php } ?>
</head>
<body style="margin:0;background:#FFF8F0;font-family:Nunito,'Trebuchet MS',sans-serif;color:#1A1A2E">
<?php if ($ready) { ?>
<div id="ignite-email-studio"><p style="padding:48px 24px;text-align:center"><?php echo s($name('opening')); ?></p></div>
<noscript><p style="padding:0 24px;text-align:center"><?php echo s($name('needsscript')); ?></p></noscript>
<script>window.IGNITE_EMAIL_STUDIO = <?php echo json_encode($setup, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES); ?>;</script>
<script src="<?php echo s($app . '/studio.js?v=' . filemtime($script)); ?>"></script>
<?php } else { ?>
<p style="max-width:560px;margin:0 auto;padding:48px 24px;text-align:center"><?php echo s($name('missingapp')); ?></p>
<?php } ?>
</body>
</html>
