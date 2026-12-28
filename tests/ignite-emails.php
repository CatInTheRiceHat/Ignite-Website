<?php
// Checks Email Studio's Moodle plugin without a Moodle site: the plugin's own code runs against the stand-ins in
// tests/moodle/emails-standin/moodle.php. Run with: php tests/ignite-emails.php
$data = sys_get_temp_dir() . '/ignite-emails-check-' . bin2hex(random_bytes(4));
putenv('IGNITE_EMAILS_STANDIN_DATA=' . $data);
require __DIR__ . '/moodle/emails-standin/moodle.php';
$plugin = dirname(__DIR__) . '/moodle/local/ignite_emails';
standin::$plugin = $plugin;
$CFG = (object)['wwwroot' => 'https://learn.example.test'];
$DB = $GLOBALS['DB'];
standin::session(['signedin' => true, 'role' => 'manager']);

use local_ignite_emails\external\request;
use local_ignite_emails\library;

$checks = 0;
function check(bool $ok, string $message): void {
    global $checks;
    if (!$ok) {
        throw new RuntimeException('FAILED: ' . $message);
    }
    $checks++;
    echo "PASS $message\n";
}
/** Ask the way the page does: an action and JSON details in, a decoded answer out. */
function ask(string $action, array $details = []) {
    return json_decode(request::execute($action, json_encode($details)), true);
}
function refused(callable $call, string $code, string $message): void {
    try {
        $call();
    } catch (moodle_exception $problem) {
        check($problem->errorcode === $code, $message);
        return;
    }
    throw new RuntimeException('FAILED (nothing was refused): ' . $message);
}
function template(string $id, string $name, array $more = []): string {
    // Written the way a browser writes JSON: slashes and accented or curly characters are left as they are.
    return json_encode(array_merge(['id' => $id, 'name' => $name, 'blocks' => [], 'theme' => new stdClass()], $more), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}
// A real 2 x 1 PNG, and things that only claim to be pictures.
$png = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAC0lEQVR4nGNgQAYAAA4AAamRc7EAAAAASUVORK5CYII=';

try {
    // ---- the files Moodle reads at install ----
    $plugin_ = new stdClass();
    (static function () use ($plugin, $plugin_) { $plugin = $plugin_; require standin::$plugin . '/version.php'; })();
    check($plugin_->component === 'local_ignite_emails' && $plugin_->version >= 2026122000 && $plugin_->supported === [502, 502], 'version.php names the plugin and the Moodle version it is for');
    $capabilities = [];
    require $plugin . '/db/access.php';
    check(array_keys($capabilities) === [library::CAPABILITY] && $capabilities[library::CAPABILITY]['contextlevel'] === CONTEXT_SYSTEM
        && array_keys($capabilities[library::CAPABILITY]['archetypes']) === ['manager'], 'one site-wide permission, given to managers only');
    $functions = [];
    require $plugin . '/db/services.php';
    check(array_keys($functions) === ['local_ignite_emails_request'] && class_exists($functions['local_ignite_emails_request']['classname'])
        && $functions['local_ignite_emails_request']['ajax'] === true && $functions['local_ignite_emails_request']['capabilities'] === library::CAPABILITY,
        'one web service function, for signed-in pages, tied to the permission');
    $schema = simplexml_load_file($plugin . '/db/install.xml');
    $tables = $schema->TABLES->TABLE;
    check(count($tables) === 1 && (string)$tables[0]['NAME'] === library::TABLE && strlen(library::TABLE) <= 53, 'install.xml creates the one table the code uses');
    $fields = array_map(static fn($field) => (string)$field['NAME'], iterator_to_array($tables[0]->FIELDS->FIELD, false));
    check($fields === ['id', 'templateid', 'revision', 'deleted', 'data', 'timecreated', 'timemodified'], 'the table has the fields the code reads and writes');
    check((string)$tables[0]->INDEXES->INDEX['UNIQUE'] === 'true' && (string)$tables[0]->INDEXES->INDEX['FIELDS'] === 'templateid', 'a template id can be stored only once');
    foreach (['pluginname', 'studio', 'ignite_emails:manage', 'back', 'opening', 'needsscript', 'missingapp', 'badaction', 'badtemplate',
            'templatetoolarge', 'conflict', 'badpicture', 'picturetoolarge', 'pictureinuse', 'studio_desc', 'studio_open', 'heading_automatic', 'welcome', 'welcome_desc', 'finish', 'finish_desc', 'certificate', 'certificate_desc',
            'task', 'task:finish', 'task:certificates', 'privacy:certificate', 'privacy:queued', 'privacy:student', 'privacy:parent', 'privacy:finish'] as $key) {
        get_string($key, 'local_ignite_emails');
    }
    check(true, 'every message the plugin can show has its words');

    // ---- the link in Site administration ----
    $hassiteconfig = true;
    $ADMIN = new standin_admin();
    require $plugin . '/settings.php';
    check(count($ADMIN->added) === 2 && $ADMIN->added[0]['parent'] === 'email' && $ADMIN->added[0]['page']->visiblename === 'Email Studio'
        && $ADMIN->added[0]['page']->url->out(false) === 'https://learn.example.test/local/ignite_emails/index.php'
        && $ADMIN->added[0]['page']->req_capability === library::CAPABILITY, 'Email Studio is added to the Email panel of Site administration');
    $automatic = $ADMIN->added[1]['page'];
    check($ADMIN->added[1]['parent'] === 'localplugins' && $automatic->visiblename === 'Ignite Emails'
        && array_column($automatic->settings, 'default', 'name') === ['local_ignite_emails/welcome' => 0, 'local_ignite_emails/finish' => 0, 'local_ignite_emails/certificate' => 0]
        && str_contains($automatic->settings[0]->information, '/local/ignite_emails/index.php'),
        'the settings page leads to Email Studio and has the three automatic emails, all off until someone switches them on');
    $ADMIN = new standin_admin(['server', 'localplugins']);
    require $plugin . '/settings.php';
    check($ADMIN->added[0]['parent'] === 'server', 'on a site with no Email panel it goes under Server instead');
    standin::session(['role' => 'student']);
    $hassiteconfig = false;
    $ADMIN = new standin_admin();
    require $plugin . '/settings.php';
    check($ADMIN->added === [], 'someone without the permission gets no link');

    // ---- who may use it ----
    refused(static fn() => ask('list'), 'nopermissions', 'someone without the permission cannot read the library');
    refused(static fn() => ask('save', ['id' => 'x', 'base' => 0, 'template' => template('x', 'X')]), 'nopermissions', 'or save to it');
    refused(static fn() => ask('addpicture', ['name' => 'a.png', 'content' => $png]), 'nopermissions', 'or upload a picture');
    standin::session(['role' => 'manager']);

    // ---- templates ----
    check(ask('ping') === ['ok' => true], 'the keep-alive call answers');
    check(ask('list') === ['templates' => [], 'removed' => []], 'a new site has nothing saved, so the page shows the starters from its own code');
    $sent = template('holiday-launch', 'Holiday launch', ['subject' => 'Courses open “soon” & more']);
    $first = ask('save', ['id' => 'holiday-launch', 'base' => 0, 'template' => $sent]);
    check($first['revision'] === 1 && abs($first['modified'] - time()) <= 2, 'the first save of a template is revision 1');
    $listed = ask('list');
    check(count($listed['templates']) === 1 && $listed['templates'][0]['id'] === 'holiday-launch' && $listed['templates'][0]['revision'] === 1, 'and it is in the library afterwards');
    $stored = $listed['templates'][0]['template'];
    check($stored === $sent && str_contains($stored, '"theme":{}') && str_contains($stored, 'Courses open “soon” & more'), 'a template comes back exactly as it was saved, with empty objects and punctuation intact');
    $second = ask('save', ['id' => 'holiday-launch', 'base' => 1, 'template' => template('holiday-launch', 'Holiday launch v2')]);
    check($second['revision'] === 2, 'saving again from the current revision moves it on by one');
    refused(static fn() => ask('save', ['id' => 'holiday-launch', 'base' => 1, 'template' => template('holiday-launch', 'Stale')]), 'conflict', 'a save based on an older revision is refused, so a teammate’s work is not overwritten');
    check(str_contains(ask('list')['templates'][0]['template'], 'Holiday launch v2'), 'and the newer version is still the one stored');
    refused(static fn() => ask('save', ['id' => 'holiday-launch', 'base' => 0, 'template' => template('holiday-launch', 'Late')]), 'conflict', 'someone who never saw the saved version cannot replace it either');

    refused(static fn() => ask('save', ['id' => '../etc', 'base' => 0, 'template' => template('../etc', 'X')]), 'badtemplate', 'an id with odd characters is refused');
    refused(static fn() => ask('save', ['id' => 'a', 'base' => 0, 'template' => template('b', 'X')]), 'badtemplate', 'a template whose own id differs is refused');
    refused(static fn() => ask('save', ['id' => 'a', 'base' => 0, 'template' => '{not json']), 'badtemplate', 'something that is not a template is refused');
    refused(static fn() => ask('save', ['id' => 'a', 'base' => 0, 'template' => json_encode(['id' => 'a', 'name' => 'No blocks'])]), 'badtemplate', 'a template with no block list is refused');
    refused(static fn() => ask('save', ['id' => 'big', 'base' => 0, 'template' => template('big', str_repeat('x', library::MAX_TEMPLATE_BYTES))]), 'templatetoolarge', 'an enormous template is refused with a reason');
    refused(static fn() => ask('explode'), 'badaction', 'an unknown request is refused');
    refused(static fn() => request::execute('list', 'not json'), 'badaction', 'so is one whose details cannot be read');

    ask('save', ['id' => 'abc123def456', 'base' => 0, 'template' => template('abc123def456', 'My own email')]);
    ask('remove', ['id' => 'abc123def456', 'starter' => false]);
    $listed = ask('list');
    check(count($listed['templates']) === 1 && $listed['removed'] === [], 'deleting a template someone made removes it and leaves no trace');
    ask('remove', ['id' => 'holiday-launch', 'starter' => true]);
    check(ask('list') === ['templates' => [], 'removed' => ['holiday-launch']], 'deleting a starter is remembered, so it does not come back from the code');
    ask('remove', ['id' => 'course-opening', 'starter' => true]);
    check(ask('list')['removed'] === ['course-opening', 'holiday-launch'] || ask('list')['removed'] === ['holiday-launch', 'course-opening'], 'a starter nobody ever saved can be deleted too');
    $again = ask('save', ['id' => 'holiday-launch', 'base' => 0, 'template' => template('holiday-launch', 'Back again')]);
    check($again['revision'] === 4 && ask('list')['removed'] === ['course-opening'], 'saving a deleted starter brings it back');
    ask('restore', ['ids' => ['holiday-launch', 'course-opening', 'student-onboarding']]);
    $listed = ask('list');
    check($listed['removed'] === [] && count($listed['templates']) === 1 && str_contains($listed['templates'][0]['template'], 'Back again'), 'restoring starters clears the deleted markers and leaves saved templates alone');

    // ---- pictures ----
    check(ask('pictures') === [], 'no pictures to begin with');
    $picture = ask('addpicture', ['name' => 'Sol waving (final).PNG', 'content' => $png]);
    check($picture['name'] === 'Sol-waving-final.png' && $picture['type'] === 'image/png' && $picture['width'] === 2 && $picture['height'] === 1 && $picture['bytes'] === strlen(base64_decode($png)),
        'an uploaded picture is kept with a web-safe name and its real type and size');
    check(preg_match('#^https://learn\.example\.test/pluginfile\.php/1/local_ignite_emails/art/\d{9}/Sol-waving-final\.png$#', $picture['url']) === 1, 'and gets a web address on the Moodle site');
    check(ask('pictures') === [$picture], 'it is listed for everyone who opens Email Studio');
    refused(static fn() => ask('addpicture', ['name' => 'x.png', 'content' => base64_encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')]), 'badpicture', 'an SVG is refused, whatever it is called');
    refused(static fn() => ask('addpicture', ['name' => 'x.png', 'content' => base64_encode('<?php echo 1;')]), 'badpicture', 'so is a file that is not a picture at all');
    refused(static fn() => ask('addpicture', ['name' => 'x.png', 'content' => '!!not base64!!']), 'badpicture', 'and content that cannot be read');
    refused(static fn() => ask('addpicture', ['name' => 'x.png', 'content' => base64_encode(base64_decode($png) . str_repeat("\0", library::MAX_PICTURE_BYTES))]), 'picturetoolarge', 'a picture over the limit is refused with a reason');
    check(count(ask('pictures')) === 1, 'nothing refused was stored');

    // ---- serving a picture to an inbox, which has no Moodle sign-in ----
    require_once($plugin . '/lib.php');
    standin::session(['signedin' => false]);
    $system = context_system::instance();
    local_ignite_emails_pluginfile(null, null, $system, 'art', [$picture['id'], 'Sol-waving-final.png'], false);
    check(standin::$sent !== null && standin::$sent->get_filename() === 'Sol-waving-final.png', 'an uploaded picture is served without a sign-in, as an email needs');
    standin::$sent = null;
    check(local_ignite_emails_pluginfile(null, null, $system, 'art', [$picture['id'], 'other.png'], false) === false, 'a wrong file name gets nothing');
    check(local_ignite_emails_pluginfile(null, null, $system, 'private', [$picture['id'], 'Sol-waving-final.png'], false) === false, 'another file area gets nothing');
    check(local_ignite_emails_pluginfile(null, null, $system, 'art', [$picture['id'], 'x', 'Sol-waving-final.png'], false) === false, 'a longer path gets nothing');
    check(local_ignite_emails_pluginfile(null, null, (object)['id' => 5, 'contextlevel' => 50], 'art', [$picture['id'], 'Sol-waving-final.png'], false) === false && standin::$sent === null, 'a course context gets nothing');
    // Moodle's web service layer turns a signed-out caller away first. Even if it did not, the permission check would.
    refused(static fn() => ask('list'), 'nopermissions', 'but the library itself is refused to anyone who is not signed in');
    standin::session(['signedin' => true]);

    // ---- a picture in use is protected ----
    $using = ask('save', ['id' => 'welcome', 'base' => 0, 'template' => template('welcome', 'Welcome email', ['blocks' => [['id' => 'b1', 'type' => 'image', 'src' => $picture['url']]]])]);
    refused(static fn() => ask('removepicture', ['id' => $picture['id']]), 'pictureinuse', 'a picture that a saved template shows cannot be removed');
    try {
        ask('removepicture', ['id' => $picture['id']]);
    } catch (moodle_exception $problem) {
        check(str_contains($problem->getMessage(), '“Welcome email”'), 'and the message names the template that uses it');
    }
    ask('save', ['id' => 'welcome', 'base' => $using['revision'], 'template' => template('welcome', 'Welcome email')]);
    check(ask('removepicture', ['id' => $picture['id']]) === ['removed' => true] && ask('pictures') === [], 'once no template shows it, it can be removed');
    check(ask('removepicture', ['id' => '123']) === ['removed' => true], 'removing a picture that is already gone is not an error');

    // ---- the page's settings ----
    check(library::artwork_site() === 'https://ignitefindyourfire.org', 'Ignite’s artwork is loaded from the website by default');
    putenv('IGNITE_EMAILS_STANDIN_ARTWORK=http://127.0.0.1:9999/');
    check(library::artwork_site() === 'http://127.0.0.1:9999', 'and a forced setting can point a test site somewhere else');

    echo "\n$checks checks passed.\n";
} finally {
    standin::reset();
    @rmdir($data);
}
