<?php
// The pretend site's lib/ajax/service.php: the same request and answer shapes as Moodle's, for the one function the
// plugin declares in db/services.php.
define('AJAX_SCRIPT', true);
require_once(__DIR__ . '/../../config.php');
header('Content-Type: application/json; charset=utf-8');

$functions = [];
require standin::$plugin . '/db/services.php';
$responses = [];
foreach ((array)json_decode((string)file_get_contents('php://input'), true) as $request) {
    $index = (int)($request['index'] ?? 0);
    try {
        if (($_GET['sesskey'] ?? '') !== sesskey()) {
            throw new moodle_exception('invalidsesskey', 'error');
        }
        require_login();
        $function = $functions[(string)($request['methodname'] ?? '')] ?? null;
        if (!$function || empty($function['ajax'])) {
            throw new moodle_exception('servicenotavailable', 'webservice');
        }
        $args = (array)($request['args'] ?? []);
        $responses[$index] = ['error' => false, 'data' => call_user_func([$function['classname'], $function['methodname']],
            (string)($args['action'] ?? ''), (string)($args['payload'] ?? '{}'))];
    } catch (Throwable $problem) {
        $responses[$index] = ['error' => true, 'exception' => ['message' => $problem->getMessage(),
            'errorcode' => $problem instanceof moodle_exception ? $problem->errorcode : 'exception']];
        break;
    }
}
echo json_encode($responses);
