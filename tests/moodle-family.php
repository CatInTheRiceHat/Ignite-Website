<?php
// Ignite Family Referrals against a real Moodle: real accounts, friends, emails, pages, locks and gift card orders, with made-up
// people. Emails go to a pretend mail server that this file starts on this computer, and gift cards to a pretend provider.
// Never run it on the real Hub. Parts that run at the same time each need a database of their own.
// Usage: php tests/moodle-family.php PRIVATE_MOODLE_ROOT join|rewards|sending|race|desk|page
if (PHP_SAPI === 'cli-server') {
    // The sending part starts this file as a pretend Giftogram. It answers as its public reference says, or as the test asks.
    $file = getenv('IGNITE_GIFTOGRAM');
    $kept = json_decode((string)@file_get_contents($file), true) ?: ['orders' => [], 'asked' => [], 'say' => ''];
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $kept['asked'][] = ['method' => $_SERVER['REQUEST_METHOD'], 'path' => $path, 'key' => $_SERVER['HTTP_AUTHORIZATION'] ?? '', 'body' => $body];
    $say = $kept['say'];
    $status = 200;
    $answer = null;
    if (is_numeric($say)) {
        $status = (int)$say;
        $answer = ['type' => 'SOME_ERROR', 'message' => 'About somebody@example.test', 'errors' => ['denomination' => ['no']]];
    } else if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $status = isset($kept['orders'][$body['external_id']]) ? 200 : 201;
        $kept['orders'][$body['external_id']] ??= ['order_id' => 'b8ce3012-145d-4f79-8bc2-' . substr(sha1($body['external_id']), 0, 12), 'external_id' => $body['external_id'],
            'status' => 'pending', 'denomination' => $body['denomination']];
        $answer = ['data' => $kept['orders'][$body['external_id']]];
    } else {
        $found = array_values(array_filter($kept['orders'], static fn(array $order): bool => str_ends_with($path, $order['order_id'])));
        $status = $found ? 200 : 404;
        $answer = $found ? ['data' => $found[0]] : ['type' => 'NOT_FOUND_ERROR', 'message' => ''];
    }
    file_put_contents($file, json_encode($kept));
    http_response_code($status);
    header('Content-Type: application/json');
    echo $say === 'garbage' ? '<html>Bad gateway</html>' : json_encode($answer);
    return;
}
if (PHP_SAPI !== 'cli' || $argc < 3) {
    exit("Usage: php moodle-family.php PRIVATE_MOODLE_ROOT join|rewards|sending|race|desk|page\n");
}
if ($argv[2] === '--mailbox') {
    // The pretend mail server. Every message is a line in a file. While FILE.refuse is there, it turns people away.
    $server = stream_socket_server('tcp://127.0.0.1:' . $argv[3]);
    $talks = [];
    while (true) {
        $read = [$server, ...array_column($talks, 'to')];
        $write = $except = null;
        stream_select($read, $write, $except, null);
        foreach ($read as $socket) {
            if ($socket === $server) {
                $new = stream_socket_accept($server);
                fwrite($new, "220 pretend\r\n");
                $talks[(int)$new] = ['to' => $new, 'body' => null, 'for' => []];
                continue;
            }
            $talk = &$talks[(int)$socket];
            $line = fgets($socket);
            if ($line === false) {
                fclose($socket);
                unset($talk, $talks[(int)$socket]);
                continue;
            }
            if ($talk['body'] !== null) {
                if (rtrim($line, "\r\n") === '.') {
                    file_put_contents($argv[4], json_encode(['for' => $talk['for'], 'message' => $talk['body']]) . "\n", FILE_APPEND);
                    fwrite($socket, "250 kept\r\n");
                    $talk['body'] = null;
                    $talk['for'] = [];
                } else {
                    $talk['body'] .= str_starts_with($line, '..') ? substr($line, 1) : $line;
                }
            } else if (stripos($line, 'DATA') === 0) {
                fwrite($socket, "354 go on\r\n");
                $talk['body'] = '';
            } else if (stripos($line, 'RCPT') === 0) {
                clearstatcache();
                if (file_exists($argv[4] . '.refuse')) {
                    fwrite($socket, "451 not now\r\n");
                } else {
                    $talk['for'][] = trim(substr($line, 8), "<> \r\n");
                    fwrite($socket, "250 ok\r\n");
                }
            } else {
                fwrite($socket, stripos($line, 'QUIT') === 0 ? "221 bye\r\n" : "250 ok\r\n");
            }
            unset($talk);
        }
    }
}
define('CLI_SCRIPT', true);
require $argv[1] . '/config.php';
if (!str_contains($CFG->dbname, 'ignite_lms_test_') || empty($CFG->noemailever) || !str_starts_with($CFG->wwwroot, 'http://127.0.0.1:')) {
    throw new RuntimeException('Requires a private Ignite test DB, loopback wwwroot, and disabled email.');
}
foreach (['/user/lib.php', '/user/profile/lib.php', '/lib/adminlib.php'] as $file) {
    require_once $CFG->dirroot . $file;
}
// The pretend provider only works with this. The real one is never chosen here, and has no key.
$CFG->ignite_giftcard_testing = true;

use local_ignite\family;
use local_ignite\family_desk;
use local_ignite\family_links;
use local_ignite\family_page;
use local_ignite\family_rewards;
use local_ignite\giftcards\giftogram;
use local_ignite\giftcards\mock;
use local_ignite\giftcards\routes;
use local_ignite\referrals;

// One of several processes that do something at the same moment.
if ($argv[2] === '--worker') {
    \core\session\manager::set_user(get_admin());
    usleep(max(0, (int)(((float)$argv[5] - microtime(true)) * 1e6)));
    echo match ($argv[3]) {
        'recheck' => (int)referrals::recheck((int)$argv[4]),
        'claim' => family_rewards::claim($argv[4], true),
        'tick' => family_rewards::tick(time()),
        'unlock' => family_rewards::unlock((int)$argv[4]),
        'join' => (static function() use ($argv, $DB): string {
            family::join($DB->get_record('local_ignite_refparent', ['id' => $argv[4]], '*', MUST_EXIST));
            return 'joined';
        })(),
    };
    exit(0);
}

$checks = 0;
$made = 0;
$tag = bin2hex(random_bytes(3));
$started = [];
$box = sys_get_temp_dir() . "/ignite-family-mail-$tag";
register_shutdown_function(static function() use (&$started, $box): void {
    foreach ($started as $process) {
        proc_terminate($process);
        proc_close($process);
    }
    array_map('unlink', glob("$box*"));
});
function check(bool $ok, string $message): void {
    global $checks;
    if (!$ok) {
        throw new RuntimeException("FAIL $message");
    }
    $checks++;
    echo "PASS $message\n";
}
function refused(callable $do, string $message): void {
    try {
        $do();
    } catch (moodle_exception $problem) {
        check(true, $message);
        return;
    }
    check(false, "$message (nothing was refused)");
}
/** A free port on this computer. */
function port(): int {
    $try = stream_socket_server('tcp://127.0.0.1:0');
    $port = (int)substr(strrchr(stream_socket_get_name($try, false), ':'), 1);
    fclose($try);
    return $port;
}
/** Start a program that stops with this one, and wait until it listens. */
function start(array $command, int $port, array $env = []): void {
    global $started;
    $started[] = proc_open($command, [0 => ['file', '/dev/null', 'r'], 1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, null, $env + getenv());
    for ($i = 0; $i < 100; $i++) {
        if ($talk = @fsockopen('127.0.0.1', $port, $no, $why, 0.2)) {
            fclose($talk);
            return;
        }
        usleep(50000);
    }
    throw new RuntimeException('A helper did not start');
}
function as_user(stdClass $user): void {
    \core\session\manager::set_user($user);
    $_POST = ['sesskey' => sesskey()];
}
/** Fill in a profile field, as the sign-up page or staff do. */
function profile(stdClass $user, string $field, ?string $value): void {
    global $DB;
    $id = $DB->get_field('user_info_field', 'id', ['shortname' => $field], MUST_EXIST);
    $DB->delete_records('user_info_data', ['userid' => $user->id, 'fieldid' => $id]);
    if ($value !== null) {
        $DB->insert_record('user_info_data', (object)['userid' => $user->id, 'fieldid' => $id, 'data' => $value, 'dataformat' => 0]);
    }
}
function person(array $change = []): stdClass {
    global $DB, $CFG, $made, $tag;
    $made++;
    $id = user_create_user((object)($change + ['username' => "$tag-$made", 'firstname' => 'Test' . chr(64 + $made % 26 + 1), 'lastname' => ucfirst($tag), 'email' => "$tag-$made@example.test",
        'password' => 'FixtureOnly!4829aZ', 'auth' => 'email', 'confirmed' => 1, 'policyagreed' => 1, 'country' => 'US', 'mnethostid' => $CFG->mnet_localhost_id]), true, false);
    return $DB->get_record('user', ['id' => $id], '*', MUST_EXIST);
}
/** A learner in a Campfire team, with a parent's address on the account. */
function student(?string $parent = null, array $change = []): stdClass {
    $user = person($change);
    as_user($user);
    \local_ignite\houses::set_current((int)array_keys(\local_ignite\houses::available())[0]);
    if ($parent !== null) {
        profile($user, 'parentemail', $parent);
        profile($user, 'parentname', 'Pat Example');
    }
    as_user(get_admin());
    return $user;
}
/** A new friend who has proven their address and signed in, but is not counted yet. */
function newcomer(stdClass $inviter, array $change = []): stdClass {
    global $DB;
    $friend = person($change);
    referrals::attribute((int)$friend->id, referrals::code((int)$inviter->id));
    $DB->set_field('local_ignite_referral', 'timeverified', time(), ['userid' => $friend->id]);
    $DB->set_field('user', 'currentlogin', time(), ['id' => $friend->id]);
    return $friend;
}
/** Friends who qualify the real way, one after the other. */
function friends(stdClass $inviter, int $count): void {
    for ($i = 0; $i < $count; $i++) {
        if (!referrals::recheck((int)newcomer($inviter)->id)) {
            throw new RuntimeException('A made-up friend did not qualify');
        }
    }
}
/** Friends from other days, straight into the table, for the big milestones. */
function crowd(stdClass $inviter, int $count): void {
    global $DB;
    for ($i = 0; $i < $count; $i++) {
        $friend = person();
        $then = time() - DAYSECS * ($i + 1);
        $DB->insert_record('local_ignite_referral', (object)['userid' => $friend->id, 'inviterid' => $inviter->id, 'state' => 'qualified', 'timeverified' => $then,
            'timequalified' => $then, 'timenext' => 0, 'timecreated' => $then]);
    }
}
/** What Moodle's cron does with the waiting emails. Gives the messages that arrived. */
function post(): array {
    foreach (\core\task\manager::get_adhoc_tasks('\local_ignite\task\family_mail') as $task) {
        global $DB;
        $task->execute();
        $DB->delete_records('task_adhoc', ['id' => $task->get_id()]);
    }
    return arrived();
}
/** The messages in the pretend mail server since the last look, taken apart. */
function arrived(): array {
    global $box;
    static $seen = 0;
    $lines = is_file($box) ? file($box) : [];
    $new = array_slice($lines, $seen);
    $seen = count($lines);
    return array_map(static function(string $line): stdClass {
        $raw = json_decode($line, true);
        [$head, $body] = preg_split('/\r?\n\r?\n/', $raw['message'], 2);
        $head = preg_replace('/\r?\n[ \t]+/', ' ', $head);
        $mail = (object)['to' => $raw['for'][0], 'head' => $head, 'subject' => preg_match('/^Subject: (.*)$/mi', $head, $found) ? mb_decode_mimeheader(trim($found[1])) : '', 'text' => '', 'html' => ''];
        preg_match('/boundary="?([^";\r\n]+)/i', $head, $mark);
        foreach ($mark ? explode('--' . $mark[1], $body) : [] as $part) {
            $halves = preg_split('/\r?\n\r?\n/', ltrim($part), 2);
            if (count($halves) < 2) {
                continue;
            }
            $words = preg_match('/quoted-printable/i', $halves[0]) ? quoted_printable_decode($halves[1]) : (preg_match('/base64/i', $halves[0]) ? base64_decode($halves[1]) : $halves[1]);
            $mail->{preg_match('~text/html~i', $halves[0]) ? 'html' : 'text'} .= $words;
        }
        $mail->text = preg_replace('/\s+/', ' ', $mail->text); // Its lines are broken to fit.
        return $mail;
    }, $new);
}
/** The private link in an email: key, claim or stop. */
function token(stdClass $mail, string $name): string {
    return preg_match('~/local/ignite/family\.php\?' . $name . '=([0-9a-f]{64})~', html_entity_decode($mail->html), $found) ? $found[1] : '';
}
/** Ask a parent, let them open the email and say yes. Gives their row. */
function joined(stdClass $student): stdClass {
    global $DB;
    if (family::ask($student) !== 'sent') {
        throw new RuntimeException('The parent was not asked');
    }
    $mail = array_values(array_filter(post(), static fn(stdClass $mail): bool => str_starts_with($mail->subject, 'Would you like')));
    family::join(family_links::read(token($mail[0], 'key'), 'verify')->parent);
    post();
    return family::of((int)$student->id);
}
/** @return stdClass[] a learner's gift cards by milestone */
function cards(stdClass $student): array {
    global $DB;
    return array_column($DB->get_records('local_ignite_refreward', ['userid' => $student->id], 'friends'), null, 'friends');
}
/** Staff approve what a learner has waiting. */
function approve(stdClass $student): void {
    foreach (cards($student) as $card) {
        if ($card->state === 'review' && !family_rewards::approve((int)$card->id)) {
            throw new RuntimeException('It was not approved');
        }
    }
}
/** Claim a gift card the whole way through the email. Gives the result. */
function claim(stdClass $parent, int $friends): string {
    if (family_rewards::start($parent, $friends) !== 'sent') {
        return 'closed';
    }
    $mail = array_values(array_filter(post(), static fn(stdClass $mail): bool => str_starts_with($mail->subject, 'Confirm')));
    return family_rewards::claim(token($mail[0], 'claim'), true);
}
/** Several processes at the same moment. Gives what each printed. */
function together(array $jobs): array {
    global $argv;
    $at = sprintf('%.3f', microtime(true) + 1.5);
    $running = array_map(static function(array $job) use ($argv, $at) {
        $process = proc_open([PHP_BINARY, '-d', 'error_reporting=0', '-d', 'display_errors=0', '-r', 'putenv("IGTESTGIFTS=1"); $argv = ' . var_export([__FILE__, $argv[1], '--worker', $job[0], (string)$job[1], $at], true) .
            '; $argc = 6; $_SERVER["argv"] = $argv; $_SERVER["argc"] = 6; require ' . var_export(__FILE__, true) . ';'], [1 => ['pipe', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
        return [$process, $pipes[1]];
    }, $jobs);
    return array_map(static function(array $child): string {
        $said = stream_get_contents($child[1]);
        proc_close($child[0]);
        return trim($said);
    }, $running);
}

$mailport = port();
start([PHP_BINARY, __FILE__, $argv[1], '--mailbox', (string)$mailport, $box], $mailport);
$CFG->noemailever = false;
$CFG->smtphosts = "127.0.0.1:$mailport";

as_user(get_admin());
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/passport.php');
foreach (['enabled', 'houses', 'passport', 'referrals'] as $name) {
    set_config($name, 1, 'local_ignite');
}
// The sign-up page's own questions, which are set up by hand on the real Hub.
$group = $DB->insert_record('user_info_category', (object)['name' => 'Parent or guardian', 'sortorder' => 99]);
foreach (['grade', 'parentname', 'parentemail'] as $name) {
    if (!$DB->record_exists('user_info_field', ['shortname' => $name])) {
        $DB->insert_record('user_info_field', (object)['shortname' => $name, 'name' => $name, 'datatype' => 'text', 'categoryid' => $group, 'locked' => 1, 'visible' => 1, 'signup' => 1,
            'defaultdata' => '', 'param1' => 30, 'param2' => 255]);
    }
}
check(!family::on() && !family_rewards::on() && routes::current() === '' && !family_rewards::limits(), 'It starts switched off, without a provider and without a limit');

if ($argv[2] === 'join') {
    $student = student('Parent.One@example.test ');
    check(family::ask($student) === 'off' && family::card((int)$student->id) === null && !$DB->count_records('local_ignite_refparent'), 'Switched off, nobody is asked and the learner’s card says nothing about it');
    set_config('familyreferrals', 1, 'local_ignite');
    $outside = person();
    profile($outside, 'parentemail', 'outside@example.test');
    check(family::ask($outside) === 'team', 'Without a Campfire team there is no link, so there is nothing to ask');
    foreach ([null, '', 'not an address', 'a@b'] as $i => $bad) {
        $none = student();
        profile($none, 'parentemail', $bad);
        check(family::ask($none) === 'address' && family::card((int)$none->id)['ask'] === null, 'No usable parent’s address, no email, no button (' . json_encode($bad) . ')');
    }
    profile($none, 'parentemail', null);
    profile($none, 'grade', 'College Sophomore');
    check(family::card((int)$none->id) === null, 'A college student without a parent on the account is told nothing about one');
    // Asking.
    $card = family::card((int)$student->id);
    check($card['ask'] && str_contains($card['text'], 'p•••@example.test') && !str_contains($card['text'], 'parent.one'), 'The learner sees only enough of the address to know it by');
    check(family::ask($student) === 'sent' && family::ask($student) === 'wait', 'Asked once, and not twice in a day');
    check(!$DB->count_records('local_ignite_reftoken'), 'No link exists before the email goes out');
    [$mail] = post();
    check($mail->to === 'parent.one@example.test' && str_contains($mail->text, $student->firstname) && !str_contains($mail->text, $student->lastname), 'The parent gets it, with the learner’s first name and no last name');
    $token = token($mail, 'key');
    $stop = token($mail, 'stop');
    check(strlen($token) === 64 && strlen($stop) === 64 && $token !== $stop, 'It has a private link and an unsubscribe link');
    check(preg_match('/^List-Unsubscribe: <http[^>]+stop=' . $stop . '>\r?$/m', $mail->head) === 1 && str_contains($mail->head, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'), 'and the headers for a mail program’s own unsubscribe button');
    $rows = $DB->get_records('local_ignite_reftoken');
    check(count($rows) === 2 && !array_filter($rows, static fn($row) => str_contains(json_encode($row), $token)) && in_array(hash('sha256', $token), array_column($rows, 'tokenhash'), true), 'Only a fingerprint of a link is kept');
    check(!str_contains($mail->html . $mail->text, 'refer.php') && !preg_match('/[?&](id|user|userid|student|email)=/', html_entity_decode($mail->html)), 'No link has an account number or an address in it');
    // An address is not proof of anything.
    set_config('giftcards', 1, 'local_ignite');
    friends($student, 5);
    check(!cards($student) && family::of((int)$student->id)->state === family::ASKED, 'Until the parent says yes there are no gift cards, whatever the count');
    check(family_links::read($token, 'view') === null && family_links::read($token, 'claim') === null && family_links::read($stop, 'view') === null, 'A link does only what it is for');
    check((int)family_links::read($token, 'verify')->parent->userid === (int)$student->id && family::of((int)$student->id)->state === family::ASKED, 'Looking at the link does not say yes');
    // Yes.
    family::join(family_links::read($token, 'verify')->parent);
    check(family::of((int)$student->id)->state === family::JOINED && family_links::read($token, 'verify') === null, 'Saying yes takes part, and the link is used up');
    check(array_keys(cards($student)) === [5], 'Friends from before count: the $5 gift card is there');
    $mails = post();
    check(count($mails) === 1 && str_starts_with($mails[0]->subject, 'Welcome'), 'They get the welcome');
    approve($student);
    check(count(post()) === 1, 'and one email about the gift card once staff approve it');
    [$welcome] = array_values(array_filter($mails, static fn($mail) => str_starts_with($mail->subject, 'Welcome')));
    as_user($student);
    $public = referrals::card()['link'];
    as_user(get_admin());
    check(str_contains($welcome->text, $public), 'The welcome has the very link the learner shares');
    check(str_contains($welcome->text, 'Pat') && str_contains($welcome->text, '$5 at 5 referrals, $10 at 10 referrals') && str_contains($welcome->text, '$100 at 100 referrals'), 'the parent’s name and the gift cards');
    check(str_contains($welcome->text, 'Check Referral Progress') && token($welcome, 'key') !== '' && token($welcome, 'stop') !== '', 'the button to their page and a way out');
    family::join(family::of((int)$student->id));
    check(!post(), 'Saying yes twice sends nothing twice');
    check(family::card((int)$student->id)['ask'] === null && family::ask($student) === 'joined', 'The learner’s card says they take part');
    // The private link.
    $view = token($welcome, 'key');
    check(family_links::read($view, 'view') !== null, 'The link in the welcome opens their page');
    $DB->set_field('local_ignite_reftoken', 'timeexpires', time() - 1, ['tokenhash' => hash('sha256', $view)]);
    check(family_links::read($view, 'view') === null, 'It stops when its time is up');
    family_links::clean(time());
    check(!$DB->record_exists('local_ignite_reftoken', ['tokenhash' => hash('sha256', $view)]), 'and is cleared away');
    check(family_links::read('', 'view') === null && family_links::read(str_repeat('0', 64), 'view') === null && family_links::read("' OR 1=1", 'view') === null, 'A made-up link opens nothing');
    // A new link by email.
    family::requested('PARENT.one@example.test');
    [$mail] = post();
    $view = token($mail, 'key');
    check($mail->to === 'parent.one@example.test' && family_links::read($view, 'view') !== null, 'They can have a new one sent, however they type their address');
    family::requested('stranger@example.test');
    family::requested($student->email);
    check(!post(), 'An address that is nobody’s parent gets nothing, and nor does the learner’s own');
    for ($i = 0; $i < 10; $i++) {
        family::requested('parent.one@example.test');
    }
    check(count(post()) < 6 && $DB->count_records('local_ignite_reftoken', ['purpose' => 'view']) === 6, 'At most six an hour are made for one parent');
    // Unsubscribing.
    family::stop('parent.one@example.test');
    friends($student, 5);
    approve($student);
    check(array_keys(cards($student)) === [5, 10] && cards($student)[10]->state === 'available' && !post(), 'Without emails a new gift card is still there, and nothing is sent about it');
    $DB->delete_records_select('local_ignite_reftoken', "purpose = 'view'");
    family::requested('parent.one@example.test');
    check(count(post()) === 1, 'A link they ask for themselves still comes');
    family::resume('parent.one@example.test');
    check((int)family::of((int)$student->id)->mail === 1, 'Emails can be switched on again');
    // The address changes.
    $view = family_links::issue(family::of((int)$student->id), 'view');
    profile($student, 'parentemail', 'second@example.test');
    check(family_links::read($view, 'view') === null && family::of((int)$student->id) === null, 'With another address on the account the old link opens nothing at once');
    check(family_rewards::start($DB->get_record('local_ignite_refparent', ['email' => 'parent.one@example.test']), 5) === 'closed', 'and the old address can claim nothing');
    family::requested('parent.one@example.test');
    check(!post(), 'or get a new link');
    $second = joined($student);
    check($second->email === 'second@example.test' && array_keys(cards($student)) === [5, 10] && $DB->count_records('local_ignite_refreward', ['userid' => $student->id]) === 2, 'The new address has to say yes itself, and finds the same gift cards, not new ones');
    profile($student, 'parentemail', 'parent.one@example.test');
    check(family::of((int)$student->id)->state === family::JOINED && family_links::read($view, 'view') !== null, 'Changed back, the first parent is in again without being asked');
    $DB->set_field('user', 'suspended', 1, ['id' => $student->id]);
    check(family_links::read($view, 'view') === null, 'A suspended account closes the page');
    $DB->set_field('user', 'suspended', 0, ['id' => $student->id]);
    // Brothers and sisters.
    [$one, $two, $three] = [student('both@example.test'), student('BOTH@example.test'), student('both@example.test')];
    $DB->delete_records('local_ignite_member', ['userid' => $three->id]);
    $parent = joined($one);
    check(count(family::children('both@example.test')) === 2 && family::of((int)$two->id)->state === family::JOINED && family::of((int)$three->id) === null, 'One yes counts for every child with that address who has a link');
    friends($one, 5);
    check(count(cards($one)) === 1 && !cards($two), 'Each child has a count and gift cards of their own');
    $page = family_page::data($parent, 2);
    check(count($page['children']) === 2 && $page['children'][1]['current'] && $page['qualified'] === '0' && $page['link'] === referrals::link(referrals::code((int)$two->id)), 'The page has both, and shows the one chosen');
    check(family_page::data($parent, 99)['child'] === 1 && family_page::data($parent, -1)['child'] === 1, 'A number that is not there shows the first');
    check(!isset(family_page::data(family::of((int)$student->id), 1)['children']), 'With one child no name is shown at all');
    post();
    as_user($three);
    \local_ignite\houses::set_current((int)array_keys(\local_ignite\houses::available())[0]);
    as_user(get_admin());
    check(family::ask($three) === 'sent' && count(post()) === 1, 'A child who gets a link later can ask as well');
    // No.
    $fourth = student('no@example.test');
    $fifth = student('no@example.test');
    family::ask($fourth);
    $stop = token(post()[0], 'stop');
    family::stop(family_links::read($stop, 'stop')->parent->email);
    check(family::of((int)$fourth->id)->state === family::DECLINED && family::ask($fourth) === 'declined' && family::ask($fourth, true) === 'declined' && family::ask($fifth) === 'declined', 'No means no, also for staff and for a brother or sister');
    $often = student('often@example.test');
    foreach (['sent', 'sent', 'sent', 'enough'] as $i => $result) {
        check(family::ask($often) === $result, "Time $i: $result");
        $DB->set_field('local_ignite_refparent', 'timeasked', time() - 2 * DAYSECS, ['userid' => $often->id]);
    }
    post();
    // By itself, a few at a time.
    check(family::invite() === 0, 'Parents are not asked by themselves unless staff want that');
    $new = array_map(static fn(int $i) => student("auto$i@example.test"), range(1, 3));
    set_config('familyauto', 1, 'local_ignite');
    check(family::invite() === 2 && family::invite() === 1 && family::invite() === 0, 'Then two in a run, each once');
    $to = array_column(post(), 'to');
    sort($to);
    check($to === ['auto1@example.test', 'auto2@example.test', 'auto3@example.test'], 'and nobody who was asked before, said no, or has no address');
    // The mail server is down.
    $late = student('late@example.test');
    family::ask($late);
    touch("$box.refuse");
    try {
        post();
        check(false, 'A refused email is an error');
    } catch (RuntimeException $problem) {
        check(str_contains($problem->getMessage(), 'mail server'), 'When the mail server refuses, the task fails, so Moodle tries again');
    }
    check(!$DB->record_exists('local_ignite_reftoken', ['parentid' => family::of((int)$late->id)->id]), 'and the link that did not go out is gone');
    unlink("$box.refuse");
    check(count(post()) === 1, 'The next time it arrives');
    set_config('referrals', 0, 'local_ignite');
    check(!family::on() && family::ask($often) === 'off', 'Without Bring a Friend there is no family program either');
}

if ($argv[2] === 'rewards') {
    set_config('familyreferrals', 1, 'local_ignite');
    check(array_map(static fn($one) => $one['amount'] . $one['currency'], family_rewards::milestones()) === [5 => '5USD', 10 => '10USD', 25 => '25USD', 50 => '50USD', 100 => '100USD'], 'The milestones to start with');
    // Gift cards off: everything about the learner is as before.
    $student = student('p1@example.test');
    $parent = joined($student);
    friends($student, 5);
    check(referrals::embers((int)$student->id) === 90 && !cards($student) && !post(), 'Switched off, five friends still give 90 Embers, and there is no gift card');
    $page = family_page::data($parent, 1);
    check($page['message'] === '5 more referrals and your student earns 100 Embers.' && !$page['gifts'] && !$page['offers'], 'The page then counts to the next Embers');
    check($page['labels'] === '10|30|50|100|250|500|1,000' && (float)$page['burnt'] === 3.0 && str_contains($page['legend'], 'Embers for your student'), 'and its bombs are the learner’s, with Embers');
    set_config('giftcards', 1, 'local_ignite');
    family_rewards::tick(time());
    check(array_keys(cards($student)) === [5] && cards($student)[5]->state === 'review' && !post(), 'Switched on later, the task makes the one that was reached');
    // The usual way, friend by friend.
    $student = student('p2@example.test');
    $parent = joined($student);
    friends($student, 4);
    newcomer($student);
    $page = family_page::data($parent, 1);
    check([$page['count'], $page['goal'], $page['message'], $page['pending']] === ['4', '5', 'Just 1 more referral to unlock your $5 gift card!', '1'], 'Four of five: just 1 more referral to unlock the $5 gift card');
    check($page['labels'] === '$5|$10|$25|$50|$100' && $page['marks'] === '1,2,3,4,5' && $page['bombs'] === 5 && $page['burnt'] === .8, 'The bombs have the gift cards on them, and the fuse is four fifths of the way to the first');
    check(str_contains($page['legend'], 'at 5, 10, 25, 50 and 100 qualified referrals') && $page['key'] === 'family-' . substr(hash('sha256', referrals::code((int)$student->id)), 0, 12), 'It says when they go off, and what the browser remembers names nobody');
    check(!post(), 'No email for single friends');
    as_user($student);
    $card = referrals::card();
    as_user(get_admin());
    check($card['friends'] === '4 friends' && $card['waiting'] === '1 pending' && $card['link'] === $page['link'], 'The learner’s card has the same count and the same link');
    $before = $DB->get_field('local_ignite_refgrant', 'SUM(embers)', ['userid' => $student->id]);
    friends($student, 1);
    check(cards($student)[5]->state === 'review' && cards($student)[5]->flags === 'burst' && !post(), 'The fifth puts it in review by itself, with what is unusual, and sends no email yet');
    check((int)$before === 40 && referrals::embers((int)$student->id) === 90, 'and the learner has the 50 Embers for it as always');
    $have = cards($student);
    check(count($have) === 1 && (int)$have[5]->amount === 5 && $have[5]->currency === 'USD' && !$have[5]->email && !(int)$have[5]->timeclaimed, 'One gift card of $5, not claimed');
    check(family_rewards::unlock((int)$student->id) === 0 && count(cards($student)) === 1, 'Asking again makes no second one');
    $page = family_page::data($parent, 1);
    check(array_column($page['gifts'], 'state') === ['In Review', 'Pending', 'Pending', 'Pending', 'Pending'] && array_column($page['gifts'], 'look') === ['yellow', 'orange', 'orange', 'orange', 'orange'] && !$page['hasready'] && $page['goal'] === '10' && $page['burnt'] === 1.0, 'The page has it in review, in yellow, the others pending, and counts to the next');
    $DB->set_field('local_ignite_refreward', 'timecreated', make_timestamp(2026, 9, 3, 12), ['id' => $have[5]->id]);
    check(family_page::data($parent, 1)['gifts'][0]['note'] === '9/3/26', 'The date on it is short: month, day, year');
    check(family_rewards::start($parent, 5) === 'closed' && !post(), 'In review it cannot be claimed');
    check(family_rewards::reject((int)$have[5]->id) && family_page::data($parent, 1)['gifts'][0]['state'] === 'Not Approved' && family_rewards::start($parent, 5) === 'closed' && !post(), 'nor when staff turn it down');
    check(family_rewards::approve((int)$have[5]->id) && cards($student)[5]->state === 'available' && !(int)cards($student)[5]->timenext, 'Staff can change their mind and approve it, and then the parent can claim it');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'You unlocked your $5 gift card! 🎉' && str_contains($mails[0]->text, '5 qualified referrals') && str_contains($mails[0]->text, 'ready to redeem'), 'That is when they get the one email');
    $page = family_page::data($parent, 1);
    check($page['hasready'] && $page['gifts'][0]['ready'] && $page['gifts'][0]['look'] === 'green', 'and the button, in green');
    // Claiming. Whoever opens links by themselves claims nothing.
    check(family_rewards::start($parent, 5) === 'sent' && cards($student)[5]->state === 'available', 'Pressing Claim only sends an email');
    [$mail] = post();
    $token = token($mail, 'claim');
    check($mail->to === 'p2@example.test' && $token !== '' && token($mail, 'key') === '', 'with a link for that and nothing else');
    check(family_rewards::claimable(family_links::read($token, 'claim')) !== null && cards($student)[5]->state === 'available', 'Opening it claims nothing');
    check(family_rewards::claim($token, false) === 'adult' && cards($student)[5]->state === 'available', 'Without the box about being an adult and the parent it is not claimed');
    $view = family_links::issue($parent, 'view');
    check(family_rewards::claim($view, true) === 'gone' && cards($student)[5]->state === 'available', 'The link to the page cannot claim');
    check(family_rewards::claim($token, true) === 'claimed', 'With it, it is');
    $card = cards($student)[5];
    check($card->state === 'approved' && $card->email === 'p2@example.test' && $card->timeclaimed > 0 && str_starts_with($card->requestkey, 'ignite-'), 'It is about to be sent and staff are not asked again. It has the address and an order number of its own');
    check(!$DB->record_exists('local_ignite_reftoken', ['purpose' => 'claim']), 'The claim link is used up');
    check(family_rewards::claim($token, true) === 'gone' && family_rewards::start($parent, 5) === 'closed' && cards($student)[5]->requestkey === $card->requestkey, 'A second claim is not possible, by link or by button');
    check(referrals::embers((int)$student->id) === 90 && referrals::numbers((int)$student->id) === [5, 1], 'Claiming takes no Embers and starts no count over');
    $page = family_page::data($parent, 1);
    check($page['gifts'][0]['state'] === 'Processing' && $page['gifts'][0]['look'] === 'yellow' && !$page['hasready'], 'The page says that it is processing');
    // Not every link is as good as another.
    friends($student, 5);
    approve($student);
    post();
    family_rewards::start($parent, 10);
    $token = token(post()[0], 'claim');
    $DB->set_field('local_ignite_reftoken', 'timeexpires', time() - 1, ['tokenhash' => hash('sha256', $token)]);
    check(family_rewards::claim($token, true) === 'gone' && cards($student)[10]->state === 'available', 'After an hour the claim link has run out');
    family_rewards::start($parent, 10);
    $token = token(post()[0], 'claim');
    profile($student, 'parentemail', 'p2new@example.test');
    check(family_rewards::claim($token, true) === 'gone', 'It also stops when the address on the account changes');
    $new = joined($student);
    check(family_rewards::unlock((int)$student->id) === 0 && array_keys(cards($student)) === [5, 10] && family_rewards::start($new, 5) === 'closed', 'A new address resets nothing: what was claimed stays claimed');
    check(claim($new, 10) === 'claimed' && cards($student)[10]->email === 'p2new@example.test', 'and can claim what was not');
    check(cards($student)[10]->state === 'review' && in_array('moved', explode(',', cards($student)[10]->flags), true), 'Staff see that one again, because another address was there when they approved it');
    check(family_rewards::approve((int)cards($student)[10]->id) && cards($student)[10]->state === 'approved' && !post(), 'After that it goes out, and need not be claimed twice');
    $other = student('p3@example.test');
    $others = joined($other);
    check(family_rewards::start($others, 5) === 'closed' && family_rewards::start($others, 10) === 'closed', 'Nobody can claim another family’s milestone');
    for ($i = 0; $i < 3; $i++) {
        $busy = family_links::issue($others, 'claim', 77);
    }
    check(family_links::busy((int)$others->id, 'claim', 77), 'Three claim emails an hour are enough');
    // The address changes between the claim and the sending.
    set_config('giftreview', 0, 'local_ignite');
    set_config('giftroute', 'mock', 'local_ignite');
    set_config('giftlimits', json_encode(['USD' => 1000]), 'local_ignite');
    $student = student('p4@example.test');
    $parent = joined($student);
    crowd($student, 5);
    family_rewards::tick(time());
    post();
    check(claim($parent, 5) === 'claimed' && cards($student)[5]->state === 'approved', 'Without staff in between, a claim with nothing unusual is approved');
    profile($student, 'parentemail', 'p5@example.test');
    family_rewards::tick(time());
    check(cards($student)[5]->state === 'review' && str_contains(cards($student)[5]->flags, 'changed') && !isset(mock::orders()[cards($student)[5]->requestkey]), 'A changed address stops it before it is ordered, and staff decide');
    // Several at once, and other amounts.
    $student = student('p6@example.test');
    crowd($student, 26);
    $parent = joined($student);
    check(array_keys(cards($student)) === [5, 10, 25], 'Joining late, all that were reached are there');
    [$first, $last] = [family_desk::save(['familyreferrals' => 1, 'giftcards' => 1], [['friends' => '5', 'amount' => '7', 'currency' => 'CAD', 'on' => 1], ['friends' => '30', 'amount' => '40', 'currency' => 'EUR', 'on' => 1],
        ['friends' => '40', 'amount' => '60', 'currency' => 'EUR']], []), family_rewards::milestones()];
    check($first === '' && array_keys($last) === [5, 30], 'Staff change the milestones, and leave one out');
    check((int)cards($student)[5]->amount === 5 && cards($student)[5]->currency === 'USD', 'What is unlocked keeps its worth');
    $page = family_page::data($parent, 1);
    check($page['message'] === '4 more referrals to unlock your €40 gift card.' && array_column($page['gifts'], 'ready', 'gift') === ['$5' => true, '$10' => true, '$25' => true, '€40' => false] &&
        array_column($page['gifts'], 'look') === ['green', 'green', 'green', 'orange'], 'The page shows both the old and the new, green when there is one to redeem');
    check($page['labels'] === '$5|$10|$25|€40' && $page['burnt'] === 3.2, 'and so do the bombs, with the three that went off');
    $kept = get_config('local_ignite', 'giftmilestones');
    set_config('giftmilestones', json_encode([['friends' => 50, 'amount' => 20, 'currency' => 'USD', 'on' => true]]), 'local_ignite');
    $alone = joined(student('p6b@example.test'));
    $page2 = family_page::data($alone, 1);
    check([$page2['labels'], $page2['bombs'], (float)$page2['burnt']] === ['$20', 1, 0.0] && str_contains($page2['legend'], 'The bomb is a gift card'), 'With a single gift card there is one bomb');
    set_config('giftmilestones', $kept, 'local_ignite');
    post();
    crowd($student, 4);
    family_rewards::tick(time());
    check(cards($student)[30]->currency === 'EUR' && !isset(cards($student)[40]), 'New ones have the new amount, and one that is not offered is not made');
    // Unusual things go to staff even without the setting.
    $twin = student('same@example.test', ['email' => 'Same+child@example.test']);
    $parent = joined($twin);
    crowd($twin, 5);
    family_rewards::tick(time());
    check(cards($twin)[5]->state === 'review' && cards($twin)[5]->flags === 'same' && !post(), 'A parent’s address that is the learner’s own waits for staff');
    approve($twin);
    post();
    check(claim($parent, 5) === 'claimed' && cards($twin)[5]->state === 'approved', 'Once they have seen it, it goes on');
    $fast = student('fast@example.test');
    $parent = joined($fast);
    friends($fast, 3);
    foreach (['fast@example.test', 'fast+b@example.test'] as $i => $email) {
        referrals::recheck((int)newcomer($fast, ['email' => $i ? $email : 'kid.' . $email])->id);
    }
    check(cards($fast)[5]->state === 'review' && !array_diff(['household', 'burst'], explode(',', cards($fast)[5]->flags)), 'So do friends in the parent’s inbox and five within an hour');
    // Trouble with gift cards never reaches the learner.
    $safe = student('safe@example.test');
    joined($safe);
    friends($safe, 4);
    $DB->execute('ALTER TABLE {local_ignite_refreward} RENAME TO {local_ignite_refreward_away}');
    try {
        $friend = newcomer($safe);
        ini_set('error_log', '/dev/null');
        $counted = referrals::recheck((int)$friend->id);
    } finally {
        $DB->execute('ALTER TABLE {local_ignite_refreward_away} RENAME TO {local_ignite_refreward}');
    }
    check($counted && referrals::embers((int)$safe->id) === 90 && referrals::embers((int)$friend->id) === 10, 'With the gift card table broken, learners still get every Ember');
    family_rewards::tick(time());
    check(array_keys(cards($safe)) === [5], 'and the task makes up for the gift card');
    // Before the upgrade has run, nothing touches the tables.
    unset_config('familytables', 'local_ignite');
    check(!family::on() && family::of((int)$safe->id) === null && family_rewards::tick(time()) === 0 && family_links::read(str_repeat('a', 64), 'view') === null && !family::has((int)$safe->id), 'Without the tables everything keeps still');
    family::erase((int)$safe->id);
    set_config('familytables', 1, 'local_ignite');
}

if ($argv[2] === 'sending') {
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    set_config('giftreview', 0, 'local_ignite');
    /** A family with a gift card of $5 that is claimed and approved. */
    $family = static function(int $crowd = 5): stdClass {
        static $n = 0;
        $student = student('s' . ++$n . '@example.test');
        crowd($student, $crowd);
        $parent = joined($student);
        foreach (cards($student) as $friends => $card) {
            claim($parent, (int)$friends);
        }
        return $student;
    };
    $state = static fn(stdClass $student, int $friends = 5): string => cards($student)[$friends]->state;
    $due = static fn(stdClass $student) => $DB->set_field('local_ignite_refreward', 'timenext', 1, ['userid' => $student->id]);
    // What has to be there before anything goes out.
    $student = $family();
    check(family_rewards::tick(time()) === 0 && $state($student) === 'approved' && cards($student)[5]->problem === 'route', 'Without a provider it waits');
    $CFG->ignite_giftcard_testing = false;
    set_config('giftroute', 'mock', 'local_ignite');
    check(routes::current() === '' && routes::choices() === [], 'The practice provider cannot be used without the line in config.php, nor a real one without its own switch');
    $CFG->ignite_giftcard_testing = true;
    check(routes::choices() === ['mock', 'giftogram-sandbox'], 'On a test site only practice providers are offered');
    set_config('giftreal', 1, 'local_ignite');
    check(in_array('giftogram-production', routes::choices(), true), 'The real one appears once staff allow real gift cards');
    set_config('giftreal', 0, 'local_ignite');
    $due($student);
    check(family_rewards::tick(time()) === 0 && cards($student)[5]->problem === 'limit' && !mock::orders(), 'With a provider but no monthly limit it still waits');
    set_config('giftlimits', json_encode(['USD' => 5]), 'local_ignite');
    $due($student);
    post();
    check(family_rewards::tick(time()) === 1 && $state($student) === 'sent' && count(mock::orders()) === 1, 'With both, it goes out');
    $card = cards($student)[5];
    check(str_starts_with($card->txn, 'mock-') && $card->route === 'mock' && $card->timesent > 0 && $card->timespent > 0, 'The provider and its number are kept');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'Your $5 gift card is on its way' && $mails[0]->to === $card->email, 'The parent is told');
    $due($student);
    check(family_rewards::tick(time()) === 0 && count(mock::orders()) === 1 && !post(), 'Running again sends nothing again');
    // The limit is for a month.
    $second = $family();
    check(family_rewards::tick(time()) === 0 && cards($second)[5]->problem === 'limit', 'The next one is above the limit of $5 and waits');
    check(family_rewards::spent(family_rewards::month(time())) === ['USD' => 5] && family_rewards::sums(family_rewards::OWED) === ['USD' => 5], '$5 is spent, and $5 is still owed');
    check(family_rewards::tick(family_rewards::month(time()) + 32 * DAYSECS) === 1 && $state($second) === 'sent', 'Next month it goes out');
    set_config('giftlimits', json_encode(['USD' => 1000]), 'local_ignite');
    post();
    $count = count(mock::orders());
    // Refused.
    set_config('giftmock', 'refused', 'local_ignite');
    $student = $family();
    family_rewards::tick(time());
    $key = cards($student)[5]->requestkey;
    check($state($student) === 'failed' && count(mock::orders()) === $count && !post(), 'Refused, it has failed, and the parent is not told that it was sent');
    check(family_page::data(family::of((int)$student->id), 1)['gifts'][0]['state'] === 'Delayed', 'Their page says that it is delayed');
    set_config('giftmock', 'sent', 'local_ignite');
    family_rewards::tick(time() + DAYSECS);
    check($state($student) === 'failed', 'It is not tried again by itself');
    check(family_rewards::retry((int)cards($student)[5]->id) && family_rewards::tick(time()) === 1 && cards($student)[5]->requestkey === $key && count(mock::orders()) === $count + 1, 'Staff can send it again, with the same number because no order was made');
    // The answer is lost, and the gift card is out there.
    set_config('giftmock', 'lost', 'local_ignite');
    $student = $family();
    post();
    family_rewards::tick(time());
    check($state($student) === 'unsure' && count(mock::orders()) === $count + 2 && (family_rewards::sums(['unsure'])['USD'] ?? 0) === 5, 'No answer: uncertain, and it counts as spent');
    check(!family_rewards::retry((int)cards($student)[5]->id) && !family_rewards::approve((int)cards($student)[5]->id), 'An uncertain one cannot be sent again');
    set_config('giftmock', 'sent', 'local_ignite');
    $due($student);
    check(family_rewards::tick(time()) === 1 && $state($student) === 'sent' && count(mock::orders()) === $count + 2 && count(post()) === 1, 'Asked again, the one order is found, and no second is made');
    // The order never arrived.
    set_config('giftmock', 'dropped', 'local_ignite');
    $student = $family();
    family_rewards::tick(time());
    check($state($student) === 'unsure' && count(mock::orders()) === $count + 2, 'An order that never arrived looks the same');
    for ($i = 0; $i < 12; $i++) {
        $due($student);
        family_rewards::tick(time());
    }
    check($state($student) === 'unsure' && (int)cards($student)[5]->timenext === 0, 'After a while it stops asking and waits for staff');
    set_config('giftmock', 'sent', 'local_ignite');
    check(family_rewards::look((int)cards($student)[5]->id) && family_rewards::tick(time()) === 1 && count(mock::orders()) === $count + 3, 'Staff can have it asked again, and it goes out once');
    // Too busy, slow, and stopped halfway.
    set_config('giftmock', 'later', 'local_ignite');
    $student = $family();
    $spent = family_rewards::sums(family_rewards::SPENT);
    family_rewards::tick(time());
    check($state($student) === 'approved' && (int)cards($student)[5]->timespent === 0 && family_rewards::sums(family_rewards::SPENT) === $spent, 'Too busy: it stays approved and is not spent');
    set_config('giftmock', 'pending', 'local_ignite');
    $due($student);
    family_rewards::tick(time());
    check($state($student) === 'pending' && cards($student)[5]->txn, 'Taken but not sent yet: processing');
    set_config('giftmock', 'sent', 'local_ignite');
    $due($student);
    check(family_rewards::tick(time()) === 1 && $state($student) === 'sent', 'and then sent');
    $student = $family();
    $DB->update_record('local_ignite_refreward', (object)['id' => cards($student)[5]->id, 'state' => 'sending', 'route' => 'mock', 'timespent' => time() - 700, 'timenext' => 0]);
    $count = count(mock::orders());
    family_rewards::tick(time());
    check($state($student) === 'sent' && count(mock::orders()) === $count + 1, 'One whose process died is asked about, and goes out once');
    // Staff.
    set_config('giftmock', 'dropped', 'local_ignite');
    [$a, $b] = [$family(), $family()];
    family_rewards::tick(time());
    check(!family_rewards::found((int)cards($a)[5]->id, 'no spaces!') && family_rewards::found((int)cards($a)[5]->id, 'order-77') && cards($a)[5]->txn === 'order-77' && $state($a) === 'sent', 'Staff can say that it went out, with the order’s number');
    check(family_rewards::lost((int)cards($b)[5]->id) && $state($b) === 'failed' && family_rewards::reject((int)cards($b)[5]->id) && $state($b) === 'rejected', 'or that it never did, and turn it down');
    check(family_rewards::approve((int)cards($b)[5]->id) && $state($b) === 'approved' && (int)cards($b)[5]->approvedby === (int)get_admin()->id, 'and change their mind');
    // Switched off in between.
    set_config('giftmock', 'sent', 'local_ignite');
    set_config('giftcards', 0, 'local_ignite');
    $embers = referrals::embers((int)$b->id);
    check(family_rewards::tick(time()) === 0 && $state($b) === 'approved', 'Switched off, nothing goes out');
    check(family_rewards::start(family::of((int)$b->id), 5) === 'closed' && referrals::embers((int)$b->id) === $embers, 'and nothing can be claimed, while the learner keeps every Ember');
    set_config('giftcards', 1, 'local_ignite');
    check(family_rewards::tick(time()) === 1, 'Switched on, it goes on');
    $as = person();
    as_user($as);
    foreach (['approve', 'reject', 'retry', 'lost'] as $do) {
        refused(static fn() => family_rewards::$do((int)cards($b)[5]->id), "A learner cannot $do a gift card");
    }
    as_user(get_admin());
    $_POST = [];
    refused(static fn() => family_rewards::approve((int)cards($b)[5]->id), 'Staff need the key of their own session');
    as_user(get_admin());

    // Giftogram, against a stand-in that answers as its reference says.
    $file = "$box.giftogram";
    $port = port();
    start([PHP_BINARY, '-S', "127.0.0.1:$port", __FILE__], $port, ['IGNITE_GIFTOGRAM' => $file]);
    $CFG->ignite_giftogram_sandbox = "http://127.0.0.1:$port";
    set_config('curlsecurityblockedhosts', '');
    set_config('curlsecurityallowedport', '');
    $kept = static fn(): array => json_decode((string)file_get_contents($file), true);
    $say = static function(string $what, array $order = []) use ($file, $kept): void {
        $now = is_file($file) ? $kept() : ['orders' => [], 'asked' => []];
        $now['say'] = $what;
        foreach ($now['orders'] as $key => $one) {
            $now['orders'][$key] = $order + $one;
        }
        file_put_contents($file, json_encode($now));
    };
    set_config('giftroute', 'giftogram-sandbox', 'local_ignite');
    $student = $family();
    family_rewards::tick(time());
    check($state($student) === 'approved' && cards($student)[5]->problem === 'route' && !is_file($file), 'Without a key and a campaign Giftogram is not asked');
    set_config('giftogramsandboxkey', \core\encryption::encrypt('sandbox-key-1'), 'local_ignite');
    set_config('giftogramsandboxcampaigns', "usd F3F940C3-0281-448d-886d-4969b3596826\nEUR=11111111-2222-3333-4444-555555555555\nnonsense", 'local_ignite');
    check(giftogram::campaigns(get_config('local_ignite', 'giftogramsandboxcampaigns')) === ['USD' => 'f3f940c3-0281-448d-886d-4969b3596826', 'EUR' => '11111111-2222-3333-4444-555555555555'], 'Each currency has its campaign');
    check(!(new giftogram('production'))->ready('USD') && !str_contains(get_config('local_ignite', 'giftogramsandboxkey'), 'sandbox-key-1'), 'The keys of the sandbox and of production are separate, and encrypted');
    $say('');
    $due($student);
    family_rewards::tick(time());
    $card = cards($student)[5];
    $asked = $kept()['asked'][0];
    check($card->state === 'pending' && $card->txn === array_values($kept()['orders'])[0]['order_id'], 'A new order is processing, with Giftogram’s number');
    check($asked['method'] === 'POST' && $asked['path'] === '/orders' && $asked['key'] === 'sandbox-key-1', 'The key goes along as Giftogram wants it');
    check($asked['body']['external_id'] === $card->requestkey && $asked['body']['denomination'] === 5 && $asked['body']['campaign_id'] === 'f3f940c3-0281-448d-886d-4969b3596826' && $asked['body']['recipients'] === [['email' => $card->email, 'name' => 'Ignite Parent']], 'and the order has our number, the amount and the parent’s address');
    check(!str_contains(json_encode($asked['body']), $student->firstname) && !str_contains(json_encode($asked['body']), $student->email), 'and nothing about the learner');
    $say('', ['status' => 'sent']);
    $due($student);
    check(family_rewards::tick(time()) === 1 && $state($student) === 'sent' && cards($student)[5]->timenext > 0, 'Sent: fulfilled, and it keeps an eye on the delivery');
    $say('500');
    $due($student);
    family_rewards::tick(time());
    check($state($student) === 'sent', 'Trouble at Giftogram does not undo that');
    $say('', ['status' => 'bounced']);
    $due($student);
    family_rewards::tick(time());
    check($state($student) === 'failed' && str_contains(cards($student)[5]->problem, 'bounced'), 'A bounced one has failed, because Giftogram takes the money back');
    $old = cards($student)[5]->requestkey;
    $say('');
    family_rewards::retry((int)cards($student)[5]->id);
    family_rewards::tick(time());
    check(cards($student)[5]->requestkey !== $old && count($kept()['orders']) === 2 && $state($student) === 'pending', 'Sending it again is a new order with a new number');
    foreach (['401' => 'failed', '402' => 'failed', '403' => 'failed', '404' => 'failed', '429' => 'approved', '500' => 'unsure', '502' => 'unsure', 'garbage' => 'unsure'] as $what => $want) {
        $student = $family();
        $say((string)$what);
        $orders = count($kept()['orders']);
        family_rewards::tick(time());
        check($state($student) === $want, "Giftogram says $what: $want");
        check(!str_contains((string)cards($student)[5]->problem, 'somebody'), 'and its message, which can have an address in it, is not kept');
        if ($want === 'unsure') {
            foreach (['402', '429'] as $no) {
                $say($no);
                $due($student);
                family_rewards::tick(time());
                check($state($student) === 'unsure' && (int)cards($student)[5]->timespent > 0, "A second try that is turned down ($no) proves nothing about the first: still uncertain");
            }
            $say('');
            $due($student);
            family_rewards::tick(time());
            check($state($student) === 'pending' && count($kept()['orders']) === $orders + 1, 'Asked again with the same number, there is one order');
        }
    }
    $CFG->ignite_giftogram_sandbox = 'http://127.0.0.1:' . port();
    $student = $family();
    family_rewards::tick(time());
    check($state($student) === 'unsure', 'Nobody there at all: uncertain, not failed');
    $address = (new ReflectionClass(giftogram::class))->getMethod('address');
    check($address->invoke(new giftogram('production')) === 'https://api.giftogram.com/api/v1', 'Production cannot be pointed anywhere else');
    $CFG->ignite_giftogram_sandbox = null;
    check($address->invoke(new giftogram('sandbox')) === 'https://sandbox-api.giftogram.com/api/v1', 'The sandbox has its own address');
}

if ($argv[2] === 'race') {
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    set_config('giftreview', 0, 'local_ignite');
    set_config('giftroute', 'mock', 'local_ignite');
    set_config('giftlimits', json_encode(['USD' => 5]), 'local_ignite');
    foreach (range(1, 4) as $round) {
        $student = student("race$round@example.test");
        family::ask($student);
        $token = token(post()[0], 'key');
        $id = family_links::read($token, 'verify')->parent->id;
        check(together([['join', $id], ['join', $id]]) === ['joined', 'joined'] && $DB->count_records('local_ignite_refparent', ['userid' => $student->id]) === 1 && count(post()) === 1, 'Two yeses at the same moment are one, with one welcome');
        $parent = family::of((int)$student->id);
        friends($student, 4);
        $said = together([['recheck', newcomer($student)->id], ['recheck', newcomer($student)->id]]);
        check($said === ['1', '1'] && referrals::numbers((int)$student->id)[0] === 6 && referrals::embers((int)$student->id) === 90, 'Two friends at the same moment make six, with the Embers for five once');
        check(count(cards($student)) === 1 && cards($student)[5]->state === 'review' && !post(), 'and one gift card, in review');
        approve($student);
        check(count(post()) === 1, 'Approved, there is one email');
        // Two claim emails, both pressed at the same moment, and one of them twice.
        family_rewards::start($parent, 5);
        $one = token(post()[0], 'claim');
        family_rewards::start($parent, 5);
        $two = token(post()[0], 'claim');
        $said = together([['claim', $one], ['claim', $two], ['claim', $one]]);
        sort($said);
        check($said === ['claimed', 'gone', 'gone'], 'Three claims at the same moment: one goes through');
        $DB->set_field('local_ignite_refreward', 'state', 'approved', ['userid' => $student->id]);
        $DB->set_field('local_ignite_refreward', 'timenext', 1, ['userid' => $student->id]);
        set_config('giftlimits', json_encode(['USD' => 5 * $round]), 'local_ignite');
        $orders = count(mock::orders());
        $said = array_sum(together([['tick', 0], ['tick', 0], ['tick', 0]]));
        check($said === 1 && count(mock::orders()) === $orders + 1 && cards($student)[5]->state === 'sent', 'Three runs of the task at the same moment: one gift card');
        check(count(post()) === 1, 'and one email about it');
    }
    // Two families, and money for one.
    set_config('giftlimits', json_encode(['USD' => 25]), 'local_ignite');
    $orders = count(mock::orders());
    foreach (['left@example.test', 'right@example.test'] as $email) {
        $student = student($email);
        crowd($student, 5);
        claim(joined($student), 5);
    }
    $DB->set_field('local_ignite_refreward', 'timenext', 1, ['state' => 'review']);
    $DB->set_field('local_ignite_refreward', 'state', 'approved', ['state' => 'review']);
    $said = array_sum(together([['tick', 0], ['tick', 0]]));
    check($said === 1 && count(mock::orders()) === $orders + 1 && family_rewards::spent(family_rewards::month(time())) === ['USD' => 25], 'With money for one, only one of two goes out');
}

if ($argv[2] === 'desk') {
    $OUTPUT = $PAGE->get_renderer('core');
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    $ok = static fn(array $rows, array $limits = []): string => family_desk::save(['familyreferrals' => 1, 'giftcards' => 1, 'giftreview' => 1], $rows, $limits);
    $row = static fn($friends, $amount, string $currency = 'USD', int $on = 1): array => compact('friends', 'amount', 'currency', 'on');
    foreach (['friends' => [$row('0', '5')], 'amount' => [$row('5', '501')], 'currency' => [$row('5', '5', 'XYZ')], 'twice' => [$row('5', '5'), $row('5', '6')]] as $problem => $rows) {
        check($ok($rows) === $problem && count(family_rewards::milestones()) === 5, "A mistake in the form saves nothing: $problem");
    }
    foreach ([['5', '2.50'], ['5', '-5'], ['five', '5'], ['5', '']] as [$friends, $amount]) {
        check($ok([$row($friends, $amount)]) !== '', "Not a milestone: $friends and " . json_encode($amount));
    }
    check($ok([$row('5', '5')], ['USD' => '-1']) === 'limit' && $ok([$row('5', '5')], ['USD' => '9999999']) === 'limit', 'nor is every limit one');
    check($ok([$row('10', '20', 'CAD'), $row('5', '5'), $row('', ''), $row('25', '30', 'USD', 0)], ['USD' => '100', 'CAD' => '0', 'EUR' => '']) === '', 'A good form is saved');
    check(array_keys(family_rewards::milestones()) === [5, 10] && array_keys(family_rewards::milestones(true)) === [5, 10, 25] && family_rewards::limits() === ['USD' => 100], 'in order, with the one that is not offered, and only real limits');
    check($DB->record_exists('config_log', ['plugin' => 'local_ignite', 'name' => 'giftmilestones']), 'Moodle’s list of setting changes has it');
    family_desk::save(['familyreferrals' => 1], [$row('5', '5')], ['USD' => '100']);
    check(family::on() && !family_rewards::on() && family_rewards::reviewed() === false, 'The switches work on their own');
    check($ok([$row('5', '5')], ['USD' => '100']) === '' && family_rewards::on() && family_rewards::reviewed(), 'and go back on');
    set_config('giftroute', 'mock', 'local_ignite');

    $student = student('desk@example.test');
    $DB->update_record('user', (object)['id' => $student->id, 'firstname' => '=cmd()', 'lastname' => '<b>Bold</b>']);
    $student = $DB->get_record('user', ['id' => $student->id]);
    $parent = joined($student);
    friends($student, 5);
    post();
    $quiet = student('quiet@example.test');
    family::ask($quiet);
    post();
    $data = family_desk::data('', '');
    $numbers = array_column($data['numbers'], 'value', 'label');
    check($numbers['Qualified referrals'] === '5' && $numbers['Parents taking part'] === '1' && $numbers['Parents asked, no answer yet'] === '1' && $numbers['Processing'] === '1' && $numbers['Outstanding: unlocked or claimed, not yet paid'] === '$5', 'The numbers are there');
    check($data['rewards'][0]['actions'][0]['do'] === 'approve' && $data['rewards'][0]['flags'] === ['Five or more friends qualified within an hour.'], 'A gift card to decide on as soon as it is reached, with what is unusual');
    check($data['rewards'][0]['email'] === 'desk@example.test' && $data['rewards'][0]['claimed'] === '', 'with the parent’s address, though nothing is claimed yet');
    check(count(family_desk::data('review', '')['rewards']) === 1 && !family_desk::data('fulfilled', '')['rewards'] && count(family_desk::data('nonsense', '')['rewards']) === 1, 'Staff can look at one kind');
    check(count(family_desk::data('', 'QUIET@')['families']) === 1 && !family_desk::data('', '%')['families'], 'and look for a family');
    $page = $OUTPUT->render_from_template('local_ignite/family_desk', $data);
    check(str_contains($page, '&lt;b&gt;Bold') && !str_contains($page, '<b>Bold') && !str_contains($page, '[['), 'The page is drawn, and a name is only a name');
    check((bool)preg_grep('/practice setup/', $data['warnings']), 'It says that this is practice');
    family_rewards::approve((int)cards($student)[5]->id);
    check(family_desk::data('available', '')['rewards'][0]['state'] === 'Approved, not claimed yet' && family_rewards::tick(time()) === 0, 'Approving sends nothing until the parent claims it');
    post();
    claim($parent, 5);
    family_rewards::tick(time());
    $data = array_column(family_desk::data('', '')['numbers'], 'value', 'label');
    check($data['Fulfilled'] === '1' && $data['Spent this month'] === '$5' && $data['Spent in total'] === '$5' && $data['Outstanding: unlocked or claimed, not yet paid'] === '$0', 'After sending, it is spent and no longer owed');
    $DB->set_field('local_ignite_refreward', 'timeclaimed', make_timestamp(2026, 12, 30, 14, 5), ['id' => cards($student)[5]->id]);
    check(family_desk::data('', '')['rewards'][0]['claimed'] === '12/30/26, 14:05', 'Dates are month, day, year');
    check(family_desk::cell('=1+1') === "'=1+1" && family_desk::cell(' @x') === "' @x" && family_desk::cell('-5') === "'-5" && family_desk::cell('Ana') === 'Ana' && family_desk::cell(null) === '', 'A name cannot be a formula in the spreadsheet');
    // The file itself, from another process because it ends the page.
    $csv = shell_exec(escapeshellarg(PHP_BINARY) . ' -d error_reporting=0 -d display_errors=0 -r ' . escapeshellarg('define("CLI_SCRIPT", true); require ' . var_export($argv[1] . '/config.php', true) .
        '; \core\session\manager::set_user(get_admin()); $_POST = ["sesskey" => sesskey()]; \local_ignite\family_desk::export();') . ' 2>/dev/null');
    $lines = array_map(static fn(string $line): array => str_getcsv($line, ',', '"', ''), array_filter(explode("\n", trim(preg_replace('/^\xEF\xBB\xBF/', '', (string)$csv)))));
    check(count($lines) === 2 && count($lines[0]) === 19 && count($lines[1]) === 19 && str_starts_with($lines[1][2], "'=cmd()") && $lines[1][6] === 'sent' && str_starts_with($lines[1][15], 'mock-'), 'The spreadsheet has every gift card');
    // Links from staff.
    $view = family_links::issue($parent, 'view');
    $stop = family_links::issue($parent, 'stop');
    check(family_desk::resend((int)$parent->id) === 'sent' && count(array_filter(post(), static fn($mail) => str_contains($mail->subject, 'Your link'))) === 1, 'Staff can email a parent their link');
    check(family_desk::resend((int)family::of((int)$quiet->id)->id) === 'wait', 'but not twice in a minute');
    family_desk::revoke((int)$parent->id);
    check(family_links::read($view, 'view') === null && family_links::read($stop, 'stop') !== null, 'and end every link, except the one to unsubscribe');
    $learner = person();
    as_user($learner);
    foreach ([static fn() => family_desk::resend((int)$parent->id), static fn() => family_desk::revoke((int)$parent->id), static fn() => $ok([]), static fn() => family_desk::export()] as $i => $try) {
        refused($try, 'A learner can do nothing here (' . $i . ')');
    }
    as_user(get_admin());

    // A learner's data: shown to them, and forgotten.
    crowd($student, 5);
    set_config('giftmilestones', json_encode(family_rewards::USUAL), 'local_ignite');
    family_rewards::tick(time());
    check(array_keys(cards($student)) === [5, 10], 'One gift card sent, one not claimed');
    $provider = \local_ignite\privacy\provider::class;
    check(in_array(context_user::instance($student->id)->id, $provider::get_contexts_for_userid((int)$student->id)->get_contextids()), 'The privacy tool knows that there is something');
    $export = json_encode(family::export((int)$student->id));
    check(str_contains($export, '"state":"joined"') && str_contains($export, '"amount":"5"') && !str_contains($export, 'desk@'), 'A learner’s copy has the gift cards and not the parent’s address again');
    $owed = family_rewards::sums(family_rewards::SPENT);
    $provider::erase_user((int)$student->id);
    check(!family::has((int)$student->id) && !$DB->record_exists('local_ignite_refparent', ['email' => 'desk@example.test']) && !$DB->record_exists('local_ignite_reftoken', ['parentid' => $parent->id]), 'Erased, the parent, the links and the gift cards are gone');
    $left = $DB->get_records_select('local_ignite_refreward', 'userid < 0');
    check(count($left) === 1 && reset($left)->email === null && family_rewards::sums(family_rewards::SPENT) === $owed, 'What was paid stays in the sums without a name or an address');
    check(str_contains($OUTPUT->render_from_template('local_ignite/family_desk', family_desk::data('', '')), 'Deleted account'), 'and staff see it as that');
}

if ($argv[2] === 'page') {
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    set_config('giftroute', 'mock', 'local_ignite');
    set_config('giftlimits', json_encode(['USD' => 100]), 'local_ignite');
    $port = (int)parse_url($CFG->wwwroot, PHP_URL_PORT);
    start([PHP_BINARY, '-d', 'error_reporting=0', '-d', 'display_errors=0', '-d', 'max_input_vars=5000', '-S', "127.0.0.1:$port", '-t', $CFG->dirroot], $port, ['IGTESTGIFTS' => '1', 'PHP_CLI_SERVER_WORKERS' => '4']);
    /** A browser with cookies of its own. It follows no redirect by itself. */
    $browser = static function() use ($CFG): callable {
        $jar = [];
        return static function(string $address, ?array $send = null, bool $follow = true) use (&$jar, $CFG): stdClass {
            for ($hop = 0; $hop < 5; $hop++) {
                $address = str_starts_with($address, 'http') ? $address : $CFG->wwwroot . $address;
                $curl = curl_init($address);
                curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIE => implode('; ', array_map(static fn($name, $value) => "$name=$value", array_keys($jar), $jar))]);
                if ($send !== null) {
                    curl_setopt($curl, CURLOPT_POSTFIELDS, http_build_query($send));
                }
                [$head, $body] = explode("\r\n\r\n", (string)curl_exec($curl), 2);
                preg_match_all('/^Set-Cookie: ([^=]+)=([^;]*)(.*)$/mi', $head, $found, PREG_SET_ORDER);
                foreach ($found as [, $name, $value]) {
                    $jar[$name] = $value;
                }
                $page = (object)['status' => curl_getinfo($curl, CURLINFO_RESPONSE_CODE), 'head' => $head, 'body' => $body, 'words' => html_entity_decode($body, ENT_QUOTES), 'at' => $address, 'cookies' => $jar,
                    'to' => preg_match('/^Location: (.*)$/mi', $head, $location) ? trim($location[1]) : ''];
                if (!$follow || $page->to === '') {
                    return $page;
                }
                $address = $page->to;
                $send = null;
            }
            throw new RuntimeException('Too many redirects');
        };
    };
    $field = static fn(stdClass $page, string $name): string => preg_match('/name="' . $name . '" value="([^"]*)"/', $page->body, $found) ? $found[1] : '';
    $base = '/local/ignite/family.php';
    $public = referrals::link(referrals::code((int)($student = student('page@example.test', ['firstname' => 'Zebulon', 'lastname' => 'Quillfeather']))->id));

    // Nobody in particular.
    $visit = $browser();
    $page = $visit($base);
    check($page->status === 200 && str_contains($page->words, 'Email Me a Link') && !str_contains($page->words, 'qualified referrals'), 'Without a link there is only a way to ask for one');
    check(!isset($page->cookies['MoodleSession']) && !str_contains($page->head, 'MoodleSession'), 'The page never starts a Moodle session');
    foreach (['Cache-Control: no-store', 'Referrer-Policy: no-referrer', 'X-Robots-Tag: noindex', "frame-ancestors 'none'"] as $line) {
        check(stripos($page->head, $line) !== false, "It says $line");
    }
    $known = $visit($base, ['do' => 'request', 'email' => 'page@example.test'], false);
    $unknown = $visit($base, ['do' => 'request', 'email' => 'nobody@example.test'], false);
    $nonsense = $visit($base, ['do' => 'request', 'email' => '<script>'], false);
    check($known->to === $unknown->to && $known->to === $nonsense->to && $known->to !== '', 'The answer is the same for a parent, a stranger and nonsense');
    check(str_contains($visit($known->to)->words, 'Check Your Email'), 'and says to look in the inbox');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === 'page@example.test', 'Only the parent gets an email');

    // The parent opens it and says yes.
    $key = token($mails[0], 'key');
    $page = $visit("$base?key=$key");
    check(str_contains($page->words, 'Yes, I’d Like to Join') && family::of((int)$student->id)->state === family::ASKED, 'Opening the link shows a button and joins nobody');
    check($field($page, 'key') === $key && !str_contains($page->words, 'Zebulon'), 'The page does not say whose parent it is for');
    $visit($base, ['do' => 'join', 'key' => str_repeat('b', 64)]);
    check(family::of((int)$student->id)->state === family::ASKED, 'A made-up key joins nobody');
    $page = $visit($base, ['do' => 'join', 'key' => $key]);
    check(family::of((int)$student->id)->state === family::JOINED && str_contains($page->words, 'You’re in!') && str_contains($page->words, '0 / 5'), 'The button does, and the page opens');
    check(!str_contains($page->at, 'key=') && preg_match('/IgniteFamily=[0-9a-f]{64}/', implode(';', array_map(static fn($n, $v) => "$n=$v", array_keys($page->cookies), $page->cookies))) === 1, 'The private link is in a cookie and not in the address bar');
    check(str_contains($page->body, 'value="' . $public . '"') && substr_count($page->body, 'refer.php') === 1, 'The box to copy has the public link');
    check(str_contains($page->body, 'fuse-home.js') && str_contains($page->body, 'fuse-home.css') && !preg_match('/<style| style=|<script(?! src)/i', $page->body), 'The fuse comes with its script and styles, and the page has none written into it, which it would refuse');
    check(!str_contains($page->body, $page->cookies['IgniteFamily']), 'The private link is nowhere on the page');
    $said = $browser()("$base?key=$key", null, false);
    check(str_contains($said->words, 'no longer works'), 'The first link is used up');
    $mails = post();
    check(count($mails) === 1 && str_starts_with($mails[0]->subject, 'Welcome'), 'The welcome email is on its way');
    // Another browser, with the link from the welcome email.
    $other = $browser();
    $first = $other("$base?key=" . token($mails[0], 'key'), null, false);
    check($first->status === 303 && !str_contains($first->to, 'key=') && preg_match('~Set-Cookie: IgniteFamily=[^;]+;.*path=/local/ignite/family.php;.*HttpOnly.*SameSite=Lax~i', $first->head) === 1, 'The link in it goes into a cookie for this page only, which no script can read');
    check(str_contains($other($base)->words, '0 / 5'), 'and opens the same page');

    // Friends come.
    friends($student, 4);
    newcomer($student);
    $live = $visit("$base?live=1&child=1");
    check($live->status === 200 && str_contains($live->words, '4 / 5') && str_contains($live->words, 'Just 1 more referral to unlock your $5 gift card!') && !str_contains($live->body, '<html'), 'The page finds four of five by itself');
    check(str_contains($live->words, 'data-labels="$5|$10|$25|$50|$100"') && str_contains($live->words, 'data-xp="0.8"'), 'with the gift cards on the bombs');
    check($browser()("$base?live=1")->status === 403, 'Nobody else can ask for the numbers');
    $page = $visit($base);
    foreach ($DB->get_records_sql('SELECT u.* FROM {user} u JOIN {local_ignite_referral} r ON r.userid = u.id WHERE r.inviterid = ?', [$student->id]) as $friend) {
        check(!str_contains($page->words, $friend->firstname . ' ') && !str_contains($page->words, $friend->email) && !str_contains($page->words, $friend->lastname), "Nothing about {$friend->username}");
    }
    check(!str_contains($page->words, 'Zebulon') && !str_contains($page->words, 'Quillfeather') && !str_contains($page->words, $student->email) && !str_contains($page->words, 'page@example.test'), 'nor the learner’s name, nor any address');
    check(!preg_match('/\b(id|userid)=\d/', $page->body) && !str_contains($page->body, '[['), 'nor an account number, and no text is missing');
    friends($student, 1);
    $page = $visit($base);
    check(str_contains($page->words, 'In Review') && !str_contains($page->body, 'value="start"') && str_contains($page->words, '5 / 10'), 'The fifth: the gift card is in review by itself');
    approve($student);
    $page = $visit("$base?live=1&child=1");
    check(substr_count($page->body, 'value="start"') === 1 && preg_match('~name="friends" value="5">\s*<button[^>]*>Redeem<~', $page->body) === 1 && str_contains($page->words, '5 / 10'), 'Once staff approve it, the page has a button to redeem it');
    post();

    // Claiming.
    $form = $field($page, 'form');
    check(str_contains($visit($base, ['do' => 'start', 'friends' => 5, 'child' => 1, 'form' => 'wrong'])->words, 'Please try again') && !post(), 'Another website cannot press the button');
    check(str_contains($browser()($base, ['do' => 'start', 'friends' => 5, 'child' => 1, 'form' => $form])->words, 'no longer works') && !post(), 'nor someone without the cookie');
    check(str_contains($visit($base, ['do' => 'start', 'friends' => 10, 'child' => 1, 'form' => $form])->words, 'can’t be redeemed right now') && !post(), 'nor is there a gift card that was not reached');
    $page = $visit($base, ['do' => 'start', 'friends' => 5, 'child' => 1, 'form' => $form]);
    check(str_contains($page->words, 'Open the message we just sent you') && cards($student)[5]->state === 'available', 'The button sends an email and claims nothing');
    $claim = token(post()[0], 'claim');
    $page = $visit("$base?claim=$claim");
    check(str_contains($page->words, 'Redeem Your $5 Gift Card') && str_contains($page->words, 'page@example.test') && cards($student)[5]->state === 'available', 'Opening its link shows what is claimed and claims nothing');
    $page = $visit($base, ['do' => 'claim', 'claim' => $claim]);
    check(str_contains($page->words, 'Please tick the box') && cards($student)[5]->state === 'available', 'Without the box nothing is claimed');
    $page = $visit($base, ['do' => 'claim', 'claim' => $claim, 'adult' => 1]);
    check(str_contains($page->words, 'We have your request') && str_contains($page->words, 'Processing') && cards($student)[5]->state === 'approved', 'With it, it is, and the page shows it');
    check(str_contains($visit($base, ['do' => 'claim', 'claim' => $claim, 'adult' => 1])->words, 'This Link No Longer Works') && count(cards($student)) === 1, 'Pressing twice changes nothing');
    check(str_contains($browser()("$base?claim=$claim")->words, 'No Longer Works'), 'The link is used up');
    family_rewards::tick(time());
    check(str_contains($visit($base)->words, 'Sent on') && count(mock::orders()) === 1, 'It is sent, and the page says so');
    post();

    // Out.
    $stop = family_links::issue(family::of((int)$student->id), 'stop');
    $mailoff = static fn(): bool => !(int)family::of((int)$student->id)->mail;
    $page = $browser()("$base?stop=$stop");
    check(str_contains($page->words, 'Stop These Emails?') && !$mailoff(), 'Opening the unsubscribe link changes nothing');
    $page = $browser()($base, ['do' => 'stop', 'stop' => $stop]);
    check(str_contains($page->words, 'Emails Are Off') && $mailoff(), 'Its button does');
    $browser()($base, ['do' => 'resume', 'stop' => $stop]);
    check(!$mailoff(), 'and it can be undone');
    $page = $browser()("$base?stop=$stop", ['List-Unsubscribe' => 'One-Click']);
    check($page->status === 200 && $page->to === '' && $mailoff(), 'A mail program’s own button works with one press');
    $page = $visit($base);
    check(str_contains($page->words, 'Emails about your referrals are off') && str_contains($visit($base, ['do' => 'resume', 'form' => $field($page, 'form')])->words, 'back on') && !$mailoff(), 'The page itself has the switch too');
    set_config('familyreferrals', 0, 'local_ignite');
    check(str_contains($visit($base)->words, 'aren’t open right now') && !str_contains($visit($base)->words, 'qualified referrals'), 'Switched off, the page is closed');
    $browser()($base, ['do' => 'stop', 'stop' => $stop]);
    check($mailoff(), 'but unsubscribing still works');
    set_config('familyreferrals', 1, 'local_ignite');
    set_config('giftcards', 0, 'local_ignite');
    $page = $visit($base);
    check(!str_contains($page->body, 'value="start"') && !str_contains($page->words, '$10') && str_contains($page->words, 'Embers'), 'Without gift cards the page shows the learner’s Embers and what was sent');
    set_config('giftcards', 1, 'local_ignite');
    $token = $visit($base)->cookies['IgniteFamily'];
    $page = $visit($base, ['do' => 'leave', 'form' => $field($visit($base), 'form')]);
    check(str_contains($page->words, 'You’re Signed Out') && family_links::read($token, 'view') === null && str_contains($visit($base)->words, 'Email Me a Link'), 'Signing out ends the link in this browser');
    profile($student, 'parentemail', 'changed@example.test');
    check(str_contains($other($base)->words, 'no longer works'), 'With another address on the account, an open page closes');
    profile($student, 'parentemail', 'page@example.test');

    // Too many requests from one place.
    $visit = $browser();
    for ($i = 0; $i < 25; $i++) {
        $last = $visit($base, ['do' => 'request', 'email' => "guess$i@example.test"], false);
    }
    check($last->to === $known->to && $DB->count_records('task_adhoc', ['classname' => '\local_ignite\task\family_mail']) < 25, 'After twenty in an hour requests are dropped, without a word about it');
    $DB->delete_records('task_adhoc', ['classname' => '\local_ignite\task\family_mail']);

    // The learner's side, signed in for real.
    $kid = student('kid@example.test');
    $visit = $browser();
    $login = $visit('/login/index.php');
    preg_match('/name="logintoken" value="(\w+)"/', $login->body, $found);
    $visit('/login/index.php', ['username' => $kid->username, 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $found[1] ?? '']);
    $page = $visit('/local/ignite/passport.php');
    check(str_contains($page->words, 'Share It With Your Parent') && str_contains($page->words, 'k•••@example.test') && !str_contains($page->words, 'kid@example.test'), 'The learner’s Campfire page offers to email the parent');
    check(str_contains($page->words, 'Bring a Friend to Campfire') && str_contains($page->body, referrals::link(referrals::code((int)$kid->id))), 'below the same card and link as before');
    preg_match('~familyinvite\.php".*?name="sesskey" value="(\w+)"~s', $page->body, $found);
    $visit('/local/ignite/familyinvite.php', ['sesskey' => 'wrong']);
    check(!post(), 'It needs the key of the session');
    $page = $visit('/local/ignite/familyinvite.php', ['sesskey' => $found[1]]);
    check(count(post()) === 1 && str_contains($page->words, 'We emailed k•••@example.test'), 'One press, one email, and the card says so');
    check($visit('/local/ignite/familydesk.php')->status !== 200 || !str_contains($visit('/local/ignite/familydesk.php')->words, 'Monthly Spending Limits'), 'The staff page is closed to learners');
    $visit = $browser();
    $login = $visit('/login/index.php');
    preg_match('/name="logintoken" value="(\w+)"/', $login->body, $found);
    $visit('/login/index.php', ['username' => 'admin', 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $found[1] ?? '']);
    $page = $visit('/local/ignite/familydesk.php');
    check($page->status === 200 && str_contains($page->words, 'Monthly Spending Limits') && !str_contains($page->body, '[['), 'and open to staff');
}

echo "Family checks ({$argv[2]}): $checks passed\n";
