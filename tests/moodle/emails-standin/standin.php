<?php
// Controls for the pretend site, used by the browser checks: start again with nothing saved, sign out, sign in
// (which changes the session key, as a real sign-in does), or become someone without the Email Studio permission.
require_once(__DIR__ . '/config.php');
if (isset($_GET['reset'])) {
    standin::reset();
    standin::session(['signedin' => true, 'role' => 'manager']);
}
if (isset($_GET['signout'])) {
    standin::session(['signedin' => false]);
}
if (isset($_GET['signin'])) {
    standin::session(['signedin' => true, 'sesskey' => 'standin' . bin2hex(random_bytes(5))]);
}
if (isset($_GET['role'])) {
    standin::session(['role' => $_GET['role'] === 'student' ? 'student' : 'manager']);
}
if (isset($_GET['signin']) && !isset($_GET['quiet'])) {
    header('Location: /admin/search.php');
    exit;
}
header('Content-Type: application/json');
echo json_encode(['signedin' => standin::session()['signedin'], 'role' => standin::session()['role']]);
