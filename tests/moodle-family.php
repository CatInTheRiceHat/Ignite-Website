<?php
// Ignite Family Referrals against a real Moodle: real accounts, friends, emails, pages, locks and gift card orders, with made-up
// people. Emails go to a pretend mail server that this file starts on this computer, and gift cards to a pretend provider.
// Never run it on the real Hub. Parts that run at the same time each need a database of their own.
// Usage: php tests/moodle-family.php PRIVATE_MOODLE_ROOT join|college|open|rewards|sending|race|desk|page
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
    exit("Usage: php moodle-family.php PRIVATE_MOODLE_ROOT join|college|open|rewards|sending|race|desk|page\n");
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
        'redeem' => (int)referrals::redeem((int)$argv[4], 5),
        'unlock' => family_rewards::unlock((int)$argv[4]),
        'guest' => (int)family::requested($argv[4], true),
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
    global $DB;
    while ($tasks = \core\task\manager::get_adhoc_tasks('\local_ignite\task\family_mail')) { // One can ask for another.
        foreach ($tasks as $task) {
            $task->execute();
            $DB->delete_records('task_adhoc', ['id' => $task->get_id()]);
        }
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
/** Have a parent emailed the welcome. Gives their row. */
function joined(stdClass $student): stdClass {
    global $DB;
    if (family::ask($student) !== 'sent') {
        throw new RuntimeException('The parent was not emailed');
    }
    post();
    return family::of((int)$student->id);
}
/** @return stdClass[] a learner's gift cards by milestone */
function cards(stdClass $student): array {
    global $DB;
    return array_column($DB->get_records('local_ignite_refreward', ['userid' => $student->id], 'friends'), null, 'friends');
}
/** Press Redeem for every milestone with Embers that was reached. Gives how many there were. */
function redeem(stdClass $student): int {
    return count(array_filter(array_keys(referrals::MILESTONES), static fn(int $friends): bool => referrals::redeem((int)$student->id, $friends)));
}
/** Staff approve what a learner has waiting. */
function approve(stdClass $student): void {
    foreach (cards($student) as $card) {
        if ($card->state === 'review' && !family_rewards::approve((int)$card->id)) {
            throw new RuntimeException('It was not approved');
        }
    }
}
/** Claim a gift card the whole way through the page. Gives the result. */
function claim(stdClass $parent, int $friends): string {
    $link = family_rewards::start($parent, $friends);
    return $link === null ? 'closed' : family_rewards::claim($link, true);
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
    $teacher = person();
    profile($teacher, 'parentemail', 'teacher@example.test');
    role_assign($DB->get_field('role', 'id', ['shortname' => 'manager']), $teacher->id, context_system::instance());
    check(family::ask($teacher) === 'off', 'Staff have no link, so there is nothing to ask');
    check(!$DB->record_exists('local_ignite_member', ['userid' => $outside->id]) && family::ask($outside) === 'sent' && count(post()) === 1, 'A learner needs no Campfire team for it');
    $theirs = $DB->get_record('local_ignite_refparent', ['userid' => $outside->id], '*', MUST_EXIST);
    family::join($theirs);
    friends($outside, 1);
    check(referrals::numbers((int)$outside->id) === [1, 0] && family_page::data(family::of((int)$outside->id))['qualified'] === '1', 'and friends who come through their link count');
    post();
    $DB->delete_records('local_ignite_reftoken');
    $DB->delete_records('local_ignite_refparent');
    profile($outside, 'parentemail', null);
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
    set_config('giftcards', 1, 'local_ignite');
    friends($student, 5);
    check(!cards($student), 'Until the parent takes part there are no gift cards, whatever the count');
    check(family::ask($student) === 'sent' && family::of((int)$student->id)->state === family::JOINED && family::ask($student) === 'joined', 'The learner has them emailed once, and they take part');
    check(!$DB->count_records('local_ignite_reftoken'), 'No link exists before the email goes out');
    $mails = post();
    check(count($mails) === 1, 'One email, with nothing to confirm');
    [$mail] = $mails;
    check($mail->to === 'parent.one@example.test' && str_contains($mail->text, $student->firstname) && !str_contains($mail->text, $student->lastname), 'The parent gets it, with the learner’s first name and no last name');
    $token = token($mail, 'key');
    $stop = token($mail, 'stop');
    check(strlen($token) === 64 && strlen($stop) === 64 && $token !== $stop, 'It has a private link and an unsubscribe link');
    check(preg_match('/^List-Unsubscribe: <http[^>]+stop=' . $stop . '>\r?$/m', $mail->head) === 1 && str_contains($mail->head, 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'), 'and the headers for a mail program’s own unsubscribe button');
    $rows = $DB->get_records('local_ignite_reftoken');
    check(count($rows) === 2 && !array_filter($rows, static fn($row) => str_contains(json_encode($row), $token)) && in_array(hash('sha256', $token), array_column($rows, 'tokenhash'), true), 'Only a fingerprint of a link is kept');
    check(!preg_match('/[?&](id|user|userid|student|email)=/', html_entity_decode($mail->html)), 'No link has an account number or an address in it');
    check(family_links::read($token, 'claim') === null && family_links::read($token, 'stop') === null && family_links::read($stop, 'view') === null, 'A link does only what it is for');
    check(array_keys(cards($student)) === [5], 'Friends from before count: the $5 gift card is there');
    check($mail->subject === 'Welcome to Ignite Family Referrals', 'It is the welcome');
    $welcome = $mail;
    approve($student);
    check(count(post()) === 1, 'and one email about the gift card once staff approve it');
    as_user($student);
    $public = referrals::card()['link'];
    as_user(get_admin());
    check(str_contains($welcome->text, $public), 'The welcome has the very link the learner shares');
    check(str_contains($welcome->text, 'Pat') && str_contains($welcome->text, 'from $5 at 5 referrals all the way up to $500 at 5,000 referrals'), 'the parent’s name and the gift cards');
    check(str_contains($welcome->text, 'Check Referral Progress') && token($welcome, 'key') !== '' && token($welcome, 'stop') !== '', 'the button to their page and a way out');
    family::join(family::of((int)$student->id));
    check(!post(), 'Joining twice sends nothing twice');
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
    // Someone who was never asked types their address: that is their yes.
    $typed = student('typed@example.test');
    \local_ignite\family_mail::request('typed@example.test');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === 'typed@example.test' && $mails[0]->subject === 'Welcome to Ignite Family Referrals', 'A parent who types their address gets the welcome, with no question first');
    check(family_links::read(token($mails[0], 'key'), 'view')?->parent->state === family::JOINED && family::of((int)$typed->id)->state === family::JOINED, 'and its link opens their page');
    \local_ignite\family_mail::request('typed@example.test');
    check(count($mails = post()) === 1 && $mails[0]->subject === 'Your link to Ignite Family Referrals', 'Typing it again brings a new link and no second welcome');
    $no = student('saidno@example.test');
    family::ask($no);
    post();
    family::stop('saidno@example.test');
    \local_ignite\family_mail::request('saidno@example.test');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'Your link to Ignite Family Referrals' && !(int)family::of((int)$no->id)->mail, 'One who wants no emails gets the link they ask for, and stays without emails');
    // An address without a page of its own yet, because the one it had was for a child who has another address by now.
    [$left, $next] = [student('leaves@example.test'), student('leaves@example.test')];
    family::ask($left);
    post();
    family::stop('leaves@example.test');
    profile($left, 'parentemail', 'other.home@example.test');
    \local_ignite\family_mail::request('leaves@example.test');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'Your link to Ignite Family Referrals' && family_links::read(token($mails[0], 'key'), 'view') !== null, 'Also for the next child they get one link that opens, and no welcome');
    check(family::of((int)$next->id)->state === family::JOINED && !(int)family::of((int)$next->id)->mail, 'and no emails after it');
    profile($next, 'parentemail', '');
    profile($left, 'parentemail', '');
    for ($i = 0; $i < 10; $i++) {
        family::requested('parent.one@example.test');
    }
    check(count(post()) < 6 && $DB->count_records('local_ignite_reftoken', ['purpose' => 'view', 'parentid' => family::of((int)$student->id)->id]) === 6, 'At most six an hour are made for one parent');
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
    check(family_rewards::start($DB->get_record('local_ignite_refparent', ['email' => 'parent.one@example.test']), 5) === null, 'and the old address can claim nothing');
    family::requested('parent.one@example.test');
    check(!post(), 'or get a new link');
    $second = joined($student);
    check($second->email === 'second@example.test' && array_keys(cards($student)) === [5, 10] && $DB->count_records('local_ignite_refreward', ['userid' => $student->id]) === 2, 'The new address has to say yes itself, and finds the same gift cards, not new ones');
    profile($student, 'parentemail', 'parent.one@example.test');
    check(family::of((int)$student->id)->state === family::JOINED && family_links::read($view, 'view') !== null, 'Changed back, the first parent is in again without being asked');
    $DB->set_field('user', 'suspended', 1, ['id' => $student->id]);
    check(family_links::read($view, 'view') === null, 'A suspended account closes the page');
    $DB->set_field('user', 'suspended', 0, ['id' => $student->id]);
    // Brothers and sisters: one parent is one account, with one link, one count and one set of gift cards.
    [$one, $two, $three] = [student('both@example.test'), student('BOTH@example.test'), student('both@example.test')];
    $DB->delete_records('local_ignite_member', ['userid' => $one->id]);
    check(family::ask($two) === 'sent' && family::ask($one) === 'joined' && count(post()) === 1, 'Two children who ask on the same day send their parent one email');
    $parent = family::join(family::of((int)$two->id));
    check((int)$parent->userid === (int)$two->id && $DB->count_records('local_ignite_refparent', ['email' => 'both@example.test']) === 1, 'The parent has one account, with the child it began with');
    $other = student('other@example.test');
    friends($two, 4);
    check(!referrals::embers((int)$two->id) && !referrals::embers((int)$one->id) && referrals::numbers((int)$two->id)[0] === 4, 'The Embers wait until the parent presses Redeem');
    check(!referrals::redeem((int)$two->id, 5) && !referrals::redeem((int)$two->id, 2) && !referrals::redeem((int)$two->id, 0) && !referrals::redeem((int)$one->id, 1) && !referrals::embers((int)$two->id), 'Nobody can redeem a milestone that was not reached or is none, or by a child the account did not begin with');
    check(referrals::redeem((int)$two->id, 1) && referrals::embers((int)$two->id) === 10 && referrals::embers((int)$one->id) === 10 && !referrals::redeem((int)$two->id, 1) && referrals::embers((int)$two->id) === 10, 'Each gives its own Embers, once');
    check(redeem($two) === 1 && !post(), 'No email goes out about it');
    check(referrals::embers((int)$two->id) === 40 && referrals::embers((int)$one->id) === 40 && referrals::embers((int)$three->id) === 40 && !referrals::embers((int)$other->id), 'Brothers and sisters get the same Embers, and nobody else does');
    $late = student('both@example.test');
    profile($three, 'parentemail', 'elsewhere@example.test');
    friends($two, 1);
    redeem($two);
    check(referrals::embers((int)$one->id) === 90 && referrals::embers((int)$late->id) === 50, 'One who signs up later gets those that are redeemed from then on');
    check(referrals::embers((int)$three->id) === 40, 'and one with another parent by now keeps theirs and gets no more');
    profile($three, 'parentemail', 'both@example.test');
    $page = family_page::data($parent);
    check($page['emberstitle'] === 'Your Students’ Embers' && $page['emberstext'] === 'Press Redeem to add them to each student’s account, up to 1,940 in total, to save up for prizes.' && family_page::data(family::of((int)$student->id))['emberstitle'] === 'Your Student’s Embers', 'The page says that each of them gets the Embers');
    friends($one, 1);
    check(!redeem($two) && referrals::embers((int)$one->id) === 90 && referrals::embers((int)$two->id) === 90, 'A friend of the other one gives no milestone twice, and nothing to the first');
    check($page['qualified'] === '5' && $page['link'] === referrals::link(referrals::code((int)$two->id)) && count(cards($two)) === 1 && !cards($one), 'and one link, one count and one set of gift cards');
    check(!isset($page['children']) && !str_contains(json_encode($page), $two->firstname), 'No child is named and there is none to choose');
    post();
    check(family::ask($one) === 'joined' && family::ask($three) === 'joined' && !post(), 'No other child can have them asked again');
    set_config('familyauto', 1, 'local_ignite');
    while (family::invite()) {
        continue; // It asks a few at a time.
    }
    check(!array_filter(post(), static fn($mail): bool => $mail->to === 'both@example.test'), 'nor does the task');
    set_config('familyauto', 0, 'local_ignite');
    family::requested('both@example.test');
    check(count(post()) === 1 && family::account('both@example.test')->id === $parent->id && $DB->count_records('local_ignite_refparent', ['email' => 'both@example.test']) === 1, 'A new link leads to the same account');
    profile($two, 'parentemail', 'moved@example.test');
    check(family::account('both@example.test') === null && family::account('moved@example.test') === null, 'When that child gets another address, neither address is let in by itself');
    family::requested('both@example.test');
    $next = family::join(family::of((int)$one->id));
    check(count(post()) >= 1 && (int)$next->userid === (int)$one->id && family_page::data($next)['qualified'] === '1', 'The parent can begin again with the next child');
    profile($two, 'parentemail', 'both@example.test');
    check(family::account('both@example.test')->id === $parent->id && count(cards($two)) === 1, 'and if the address comes back, the first account counts again');
    post();
    // Anyone can type any address, so a few share at most.
    $crowd = array_map(static fn(): stdClass => student('many@example.test'), range(1, 7));
    joined($crowd[0]);
    friends($crowd[0], 1);
    redeem($crowd[0]);
    check(array_map(static fn(stdClass $one): int => referrals::embers((int)$one->id), $crowd) === [10, 10, 10, 10, 10, 0, 0], 'Five accounts of one address get the Embers, the oldest first');
    [$apart, $brother] = [student('notyet@example.test'), student('notyet@example.test')];
    friends($apart, 1);
    check(referrals::embers((int)$apart->id) === 10 && !referrals::embers((int)$brother->id), 'Before the parent takes part the Embers come by themselves, and nothing is shared');
    foreach ([$other, $apart, $brother] as $done) {
        profile($done, 'parentemail', ''); // Their parents are not to be asked further down.
    }
    // No.
    $fourth = student('no@example.test');
    $fifth = student('no@example.test');
    family::ask($fourth);
    $stop = token(post()[0], 'stop');
    family::stop(family_links::read($stop, 'stop')->parent->email);
    check(family::ask($fourth) === 'declined' && !(int)family::of((int)$fourth->id)->mail && family::ask($fifth) === 'declined', 'No more emails means none, also for a brother or sister');
    // By itself, a few at a time.
    check(family::invite() === 0, 'Parents are not emailed by themselves unless staff want that');
    $new = array_map(static fn(int $i) => student("auto$i@example.test"), range(1, 3));
    set_config('familyauto', 1, 'local_ignite');
    check(family::invite() === 2 && family::invite() === 1 && family::invite() === 0, 'Then two in a run, each once');
    $to = array_column(post(), 'to');
    sort($to);
    check($to === ['auto1@example.test', 'auto2@example.test', 'auto3@example.test'], 'and nobody who takes part already, wants no emails, or has no address');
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
    // The learners' own card is switched off, as on the real Hub.
    set_config('referrals', 0, 'local_ignite');
    check(family::on() && !referrals::on() && referrals::running(), 'Parents take part without Bring a Friend');
    as_user($student);
    check(referrals::card() === null && referrals::nudge() === null, 'The learner then has no card and no way to one');
    as_user(get_admin());
    $before = referrals::numbers((int)$student->id)[0];
    $came = newcomer($student);
    referrals::tick(time() + DAYSECS);
    $counted = $DB->get_record('local_ignite_referral', ['userid' => $came->id]);
    check($counted && (int)$counted->inviterid === (int)$student->id && in_array($counted->state, ['pending', 'qualified'], true) && array_sum(referrals::numbers((int)$student->id)) === $before + 1, 'and a new student who comes with the code is noted all the same');
    set_config('familyreferrals', 0, 'local_ignite');
    check(!family::on() && !referrals::running() && !referrals::attribute((int)person()->id, referrals::code((int)$student->id)), 'With both switched off nobody is noted');
}

if ($argv[2] === 'college') {
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    set_config('giftroute', 'mock', 'local_ignite');
    set_config('giftlimits', json_encode(['USD' => 1000]), 'local_ignite');
    /** What typing an address on the page does. Gives the emails. */
    $type = static function(string $email): array {
        \local_ignite\family_mail::request(family::normal($email));
        return post();
    };
    /** Who the private link in the welcome is for. */
    $in = static fn(stdClass $mail): stdClass => family_links::read(token($mail, 'key'), 'view')->parent;
    $college = static function(array $change = [], ?string $parent = null, string $grade = 'College Freshman'): stdClass {
        $user = person($change);
        profile($user, 'grade', $grade);
        profile($user, 'parentemail', $parent);
        return $user;
    };
    $family = '/famil(y|ies)\\b|parent|guardian|your student/i';
    // Without the footer they share with everyone, and the addresses of links.
    $plain = static fn(string $text): string => preg_replace(['/because someone entered this address/', '~https?://\\S+~'], '', $text);

    // Joining with their own address.
    $sam = $college(['email' => 'Sam@example.test', 'firstname' => 'Sam']);
    $mails = $type(' SAM@example.test');
    check(count($mails) === 1 && $mails[0]->to === 'sam@example.test' && $mails[0]->subject === 'Welcome to Ignite Referrals', 'A college student who types their own address gets the welcome, with no question first');
    [$welcome] = $mails;
    $row = $in($welcome);
    check((int)$row->userid === (int)$sam->id && $row->state === family::JOINED, 'They take part for themselves');
    check(str_contains($welcome->text, 'Welcome, Sam!') && str_contains($welcome->text, referrals::code((int)$sam->id)) && !preg_match($family, $plain($welcome->subject . $welcome->text)), 'The welcome is for them, with their own link');
    check($type('sam@example.test')[0]->subject === 'Your link to Ignite Referrals', 'and typing it again brings a new link');
    check(family::card((int)$sam->id) === null, 'Their own card says nothing about a parent');
    $page = family_page::data($row);
    check($page['words']['title'] === 'Ignite Referrals' && str_contains($page['legend'], 'You get the Embers, too.') && !preg_match($family, json_encode([$page['words'], $page['message'], $page['legend'], $page['gifts']], JSON_UNESCAPED_UNICODE)), 'The page speaks to them');
    check($page['emberstitle'] === 'Your Embers' && $page['emberstext'] === 'Press Redeem to add them to your account, up to 1,940 in total, to save up for prizes.', 'and the box has their own Embers');
    foreach (['Masters Student', 'PhD Student', 'College Senior'] as $i => $grade) {
        $one = $college(['email' => "grown$i@example.test"], null, $grade);
        check(count($type("grown$i@example.test")) === 1, "So can someone with the grade $grade");
    }

    // Who cannot.
    foreach (['12th Grade', '8th Grade', '', 'Not in College'] as $i => $grade) {
        $one = $college(['email' => "young$i@example.test"], null, $grade);
        check(!$type("young$i@example.test") && family::ask($one) === 'address', 'Not with their own address: ' . ($grade ?: 'no grade'));
    }
    $one = $college(['email' => 'unconfirmed@example.test', 'confirmed' => 0]);
    check(!$type('unconfirmed@example.test'), 'nor before the account is confirmed');
    $closed = $college(['email' => 'closed@example.test', 'suspended' => 1]);
    check(!$type('closed@example.test'), 'nor with an account that is closed');

    // Gift cards.
    set_config('giftreview', 0, 'local_ignite');
    friends($sam, 4);
    crowd($sam, 1);
    family_rewards::unlock((int)$sam->id);
    check(cards($sam)[5]->state === 'review' && in_array('college', explode(',', cards($sam)[5]->flags), true) && !post(), 'Theirs always wait for staff, also when nothing else does');
    check(!in_array('same', explode(',', cards($sam)[5]->flags), true) && !in_array('grade', explode(',', cards($sam)[5]->flags), true), 'Their own address is not held against them');
    set_config('giftreview', 1, 'local_ignite');
    $OUTPUT = $PAGE->get_renderer('core');
    $desk = $OUTPUT->render_from_template('local_ignite/family_desk', family_desk::data('', ''));
    check(substr_count($desk, 'College student: College Freshman') >= 2, 'Staff see that it is a college student, and the grade');
    approve($sam);
    $mails = post();
    check(count($mails) === 1 && str_contains($mails[0]->text, 'You now have 5 qualified referrals') && !preg_match($family, $plain($mails[0]->text)), 'They hear of it once staff approve');
    $link = family_rewards::start($row, 5);
    check($link !== null && !post(), 'They press Redeem, and no email comes in between');
    $claim = family_page::claim(cards($sam)[5], $row, $link);
    check($claim['words']['adult'] === 'I’m 18 or older.', 'and the box is only about their age');
    check(family_rewards::claim($link, false) === 'adult' && cards($sam)[5]->state === 'available', 'Without the box nothing is redeemed');
    check(family_rewards::claim($link, true) === 'claimed' && cards($sam)[5]->state === 'approved' && cards($sam)[5]->email === 'sam@example.test', 'With it, it is');
    family_rewards::tick(time());
    family_rewards::tick(time() + 120);
    $sent = post();
    check(cards($sam)[5]->state === 'sent' && count($sent) === 1 && $sent[0]->to === 'sam@example.test' && !preg_match($family, $plain($sent[0]->text)), 'It goes out once, to their own address');

    // The grade or the address changes.
    profile($sam, 'grade', '11th Grade');
    check(!family::current($row) && family_rewards::start($row, 5) === null && !$type('sam@example.test'), 'Out of college their own address no longer opens anything');
    check(count(cards($sam)) === 1 && referrals::numbers((int)$sam->id)[0] === 5, 'but the count and the gift cards stay with them');
    profile($sam, 'grade', 'College Junior');
    check(family::current($row) && count(cards($sam)) === 1, 'and back in college it goes on where it was');
    $DB->set_field('user', 'email', 'sam.new@example.test', ['id' => $sam->id]);
    check(!family::current($row), 'With another address on the account the old one is out');
    $new = $in($type('sam.new@example.test')[0]);
    check((int)$new->userid === (int)$sam->id && count(cards($sam)) === 1 && family_page::data($new)['qualified'] === '5', 'The new one goes on with the same count, and nothing is unlocked twice');
    crowd($sam, 5);
    family_rewards::unlock((int)$sam->id);
    check(array_keys(cards($sam)) === [5, 10] && in_array('moved', explode(',', cards($sam)[10]->flags), true), 'The next gift card tells staff that another address took part before');

    // A parent on the account as well: whoever asks first.
    $alex = $college(['email' => 'alex@example.test'], 'alexs.parent@example.test');
    check(count($type('alex@example.test')) === 1 && !$type('alexs.parent@example.test') && family::ask($alex) === 'joined', 'With a parent on the account too, the one who comes first is in, here the student');
    crowd($alex, 5);
    family_rewards::unlock((int)$alex->id);
    check(count(cards($alex)) === 1 && in_array('grade', explode(',', cards($alex)[5]->flags), true), 'One gift card for the same friends, and staff read that a parent is on the account');
    $robin = $college(['email' => 'robin@example.test'], 'robins.parent@example.test');
    $parent = $in($type('robins.parent@example.test')[0]);
    check(!$type('robin@example.test') && family_page::data($parent)['words']['title'] === 'Ignite Family Referrals', 'Once the parent is in, the student’s own address opens nothing');
    // Both at the very same moment.
    $both = $college(['email' => 'both.own@example.test'], 'both.parent@example.test');
    foreach (['both.own@example.test', 'both.parent@example.test'] as $address) {
        $DB->insert_record('local_ignite_refparent', (object)['userid' => $both->id, 'email' => $address, 'state' => family::ASKED, 'mail' => 1,
            'asks' => 0, 'timeasked' => 0, 'timejoined' => 0, 'timewelcomed' => 0, 'timecreated' => time(), 'timemodified' => time()]);
    }
    $rows = $DB->get_records('local_ignite_refparent', ['userid' => $both->id]);
    check(together(array_map(static fn(stdClass $one): array => ['join', $one->id], array_values($rows))) === ['joined', 'joined'] &&
        count(array_filter($DB->get_records('local_ignite_refparent', ['userid' => $both->id]), [family::class, 'current'])) === 1, 'Two who come in the same moment: one is in');
    crowd($both, 5);
    family_rewards::unlock((int)$both->id);
    check(count(cards($both)) === 1, 'and there is one gift card');
    $DB->delete_records('task_adhoc');

    // One address that is a college student's own and the parent's on a younger child's account.
    $child = student('casey@example.test', ['email' => 'child@example.test']);
    $casey = $college(['email' => 'casey@example.test', 'firstname' => 'Casey']);
    check(count($mails = $type('casey@example.test')) === 1 && $mails[0]->subject === 'Welcome to Ignite Referrals', 'One address that is both gets one email, as the student');
    $row = $in($mails[0]);
    check((int)$row->userid === (int)$casey->id && $DB->count_records('local_ignite_refparent', ['email' => 'casey@example.test']) === 1 && family::account('casey@example.test')->id === $row->id, 'and has one account');
    crowd($casey, 5);
    crowd($child, 5);
    family_rewards::unlock((int)$casey->id);
    family_rewards::unlock((int)$child->id);
    check(count(cards($casey)) === 1 && !cards($child), 'with one set of gift cards');

    // Asked by themselves.
    $DB->delete_records('local_ignite_refparent');
    $DB->delete_records('user_info_data', ['fieldid' => $DB->get_field('user_info_field', 'id', ['shortname' => 'parentemail'])]);
    set_config('familyauto', 1, 'local_ignite');
    check(family::invite() === 0 && !post(), 'The automatic email never goes to college students');
    // Staff ask again: the address of the row, not another one on the account.
    $last = $college(['email' => 'last@example.test'], 'lasts.parent@example.test');
    $type('last@example.test');
    $DB->set_field('local_ignite_refparent', 'timeasked', 0, ['userid' => $last->id]);
    as_user(get_admin());
    $row = $DB->get_record('local_ignite_refparent', ['userid' => $last->id, 'email' => 'last@example.test'], '*', MUST_EXIST);
    check(family_desk::resend((int)$row->id) === 'sent' && ($to = post()) && $to[0]->to === 'last@example.test', 'Staff who ask again reach the address they see');
}

if ($argv[2] === 'open') {
    foreach (['familyreferrals', 'giftcards'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    set_config('giftroute', 'mock', 'local_ignite');
    set_config('giftlimits', json_encode(['USD' => 1000]), 'local_ignite');
    $OUTPUT = $PAGE->get_renderer('core');
    /** What typing an address on the page does. Gives the emails. */
    $type = static function(string $email, bool $guests = true): array {
        \local_ignite\family_mail::request(family::normal($email), $guests);
        return post();
    };
    $row = static fn(string $email): ?stdClass => $DB->get_record('local_ignite_refparent', ['email' => $email]) ?: null;
    $plain = static fn(string $text): string => preg_replace('~https?://\S+~', '', $text);
    $about = '/famil(y|ies)\b|parent|guardian|your student|Embers/i';
    // What a page says, without the names of the parts it leaves empty.
    $said = static fn(array $parts): string => preg_replace('/"\w+":(""|null),?/', '', json_encode($parts, JSON_UNESCAPED_UNICODE));

    // Switched off, it is as before.
    check(!family::open() && !$type('new@example.test') && !$row('new@example.test'), 'Switched off, an address that is not on Ignite gets nothing');
    set_config('familyopen', 1, 'local_ignite');
    set_config('familyreferrals', 0, 'local_ignite');
    check(!family::open() && !$type('new@example.test'), 'nor while the whole program is off');
    set_config('familyreferrals', 1, 'local_ignite');

    // Starting without an account.
    check(!$type('new@example.test', false), 'nor when this internet address has asked for too many');
    $users = $DB->count_records('user');
    $mails = $type(' New@example.test ');
    $new = $row('new@example.test');
    check(count($mails) === 1 && $mails[0]->to === 'new@example.test' && $mails[0]->subject === 'Welcome to Ignite Referrals', 'Switched on, they get the welcome');
    check((int)$new->userid === 1000000000 + (int)$new->id && $new->state === family::JOINED && family::guest((int)$new->userid) && family::current($new), 'They take part under a number that is no account’s');
    check($DB->count_records('user') === $users && !family::guest((int)$DB->get_field_sql('SELECT MAX(id) FROM {user}')), 'and no account was made');
    $code = referrals::code((int)$new->userid);
    check(str_contains($mails[0]->text, 'Welcome, friend!') && str_contains($mails[0]->text, "ref=$code") && str_contains($mails[0]->text, 'You can redeem gift cards, from $5 at 5 referrals') &&
        str_contains($mails[0]->text, 'You can ignore it.') && !preg_match($about, $plain($mails[0]->subject . $mails[0]->text . strip_tags($mails[0]->html))), 'It has their own link and the gift cards, and no word of a family or of Embers');
    check(family_links::read(token($mails[0], 'key'), 'view')->parent->id === $new->id, 'Its button opens their page');
    $mails = $type('new@example.test');
    check(count($mails) === 1 && $mails[0]->subject === 'Your link to Ignite Referrals' && $DB->count_records('local_ignite_refparent') === 1, 'Typing it again brings a new link and no second row');
    $type('other@example.test');
    check($row('other@example.test')->userid !== $new->userid && referrals::code((int)$row('other@example.test')->userid) !== $code, 'The next one has a link of their own');
    $together = together(array_fill(0, 4, ['guest', 'atonce@example.test']));
    check(array_unique($together) === ['1'] && $DB->count_records('local_ignite_refparent', ['email' => 'atonce@example.test']) === 1, 'Four at the same moment make one row');
    post();

    // Whoever has an account goes the usual way.
    $kid = student('mum@example.test', ['email' => 'kid@example.test']);
    check(!$type('kid@example.test') && !$row('kid@example.test'), 'A student below college still cannot take part alone');
    person(['email' => 'shut@example.test', 'suspended' => 1]);
    check(!$type('shut@example.test') && !$row('shut@example.test'), 'nor somebody whose account was closed');

    // Staff.
    $staff = static function(string $email, string $role = '', array $change = []) use ($DB): stdClass {
        $user = person(['email' => $email, 'firstname' => 'Robin', 'lastname' => 'Staff'] + $change);
        $role === '' || role_assign($DB->get_field('role', 'id', ['shortname' => $role], MUST_EXIST), $user->id, context_system::instance()->id);
        return $user;
    };
    $robin = $staff('robin@example.test', 'manager');
    $mails = $type('Robin@example.test');
    $works = $row('robin@example.test');
    check(count($mails) === 1 && $mails[0]->to === 'robin@example.test' && $mails[0]->subject === 'Welcome to Ignite Referrals', 'Staff get the welcome like everyone else');
    check(family::guest((int)$works->userid) && $works->state === family::JOINED && (int)family::staff((int)$works->userid)->id === (int)$robin->id && family::staff((int)$new->userid) === null,
        'They take part like somebody without an account, and are known as staff');
    check(family_links::read(token($mails[0], 'key'), 'view')->parent->id === $works->id && !preg_match($about, $plain($mails[0]->text)), 'Their button opens their page, and there is no word of a family or of Embers');
    check(count($type('robin@example.test')) === 1 && $DB->count_records('local_ignite_refparent', ['email' => 'robin@example.test']) === 1, 'Typing it again brings a new link and no second row');
    $admin = get_admin();
    $was = $admin->email;
    $DB->set_field('user', 'email', 'boss@example.test', ['id' => $admin->id]);
    check(count($type('boss@example.test')) === 1 && (int)family::staff((int)$row('boss@example.test')->userid)->id === (int)$admin->id, 'So do administrators');
    $DB->set_field('user', 'email', $was, ['id' => $admin->id]);
    $look = person(['email' => 'look@example.test']);
    $old = get_config('local_ignite', 'previewers');
    set_config('previewers', (string)$look->id, 'local_ignite');
    check(count($type('look@example.test')) === 1, 'and whoever looks at courses without joining them');
    set_config('previewers', (string)$old, 'local_ignite');
    $staff('gone@example.test', 'manager', ['suspended' => 1]);
    check(!$type('gone@example.test') && !$row('gone@example.test'), 'but not once their account is closed');
    set_config('allowaccountssameemail', 1);
    $staff('shared@example.test', 'manager');
    student('aunt@example.test', ['email' => 'shared@example.test']);
    check(!$type('shared@example.test') && !$row('shared@example.test'), 'nor with an address that a student below college signs in with too');
    student('sam@example.test');
    $sam = $staff('sam@example.test', 'manager');
    check($type('sam@example.test')[0]->subject === 'Welcome to Ignite Family Referrals' && !family::guest((int)$row('sam@example.test')->userid), 'Staff with a child on Ignite take part for the child');
    set_config('familyopen', 0, 'local_ignite');
    $staff('later@example.test', 'manager');
    check(!$type('later@example.test') && count($type('robin@example.test')) === 1, 'With the switch off no new staff can start, and those who have go on');
    set_config('familyopen', 1, 'local_ignite');
    $mails = $type('mum@example.test');
    check($mails[0]->subject === 'Welcome to Ignite Family Referrals' && (int)$row('mum@example.test')->userid === (int)$kid->id, 'A parent on Ignite takes part for their child, as before');
    person(['email' => 'half@example.test', 'confirmed' => 0]);
    check(count($type('half@example.test')) === 1, 'A sign-up that was never confirmed does not stand in the way');

    // Friends.
    set_config('giftreview', 0, 'local_ignite');
    $them = (object)['id' => (int)$new->userid];
    check(referrals::inviter($code) === $them->id && referrals::inviter('000000') === 0, 'Their code is known');
    friends($them, 4);
    $page = family_page::data($new);
    check(referrals::numbers($them->id) === [4, 0] && $page['count'] === '4' && $page['message'] === 'Just 1 more referral to unlock your $5 gift card!' && !cards($them), 'Four friends count, and unlock nothing yet');
    check($DB->count_records('local_ignite_refgrant', ['friends' => 0]) === 4 && !$DB->record_exists_select('local_ignite_refgrant', 'friends > 0'), 'The friends have their Embers, and nobody has any for inviting them');
    check($page['words']['title'] === 'Ignite Referrals' && $page['hasrewards'] && $page['gifts'][0]['friends'] === 5 && $page['words']['a_once'] === 'No. Each milestone gives one gift card, once.' &&
        !preg_match($about, $said([$page['words'], $page['message'], $page['legend'], $page['gifts'], $page['embers'], $page['emberstitle'], $page['emberstext']])) && !$page['hasembers'] && !$page['embersteps'], 'The page has no word of a family or of Embers');
    $DB->set_field_select('user', 'lastip', '203.0.113.9', "id IN (SELECT userid FROM {local_ignite_referral} WHERE inviterid = ?)", [$them->id]);
    $DB->set_field_select('local_ignite_referral', 'timequalified', time() - WEEKSECS, 'inviterid = ?', [$them->id]);
    $self = newcomer($them, ['email' => 'n.e.w+me@example.test']);
    check(referrals::recheck((int)$self->id), 'The fifth counts');
    $card = cards($them)[5];
    $flags = explode(',', $card->flags);
    check($card->state === 'review' && !post(), 'Their gift card waits for staff, also when nobody else’s does');
    check(array_diff(['guest', 'network'], $flags) === [] && array_intersect(['college', 'same', 'burst', 'moved'], $flags) === [], 'Staff are told that they are not on Ignite, and that the friends share an internet address');
    $DB->set_field('user', 'email', 'new+me@example.test', ['id' => $self->id]);
    check(in_array('household', \local_ignite\family_signals::of($them->id, 0, 'new@example.test'), true), 'and when a friend has their own inbox');
    $DB->set_field('user', 'email', 'somebody.else@example.test', ['id' => $self->id]);
    set_config('giftreview', 1, 'local_ignite');

    // Staff.
    $desk = $OUTPUT->render_from_template('local_ignite/family_desk', family_desk::data('', ''));
    check(substr_count($desk, 'Not on Ignite') >= 4 && str_contains($desk, 'new@example.test') && str_contains($desk, 'name="familyopen" value="1" checked') && !str_contains($desk, '[['), 'Staff see them in both lists, and the switch');
    check(array_column(family_desk::data('', 'other@')['families'], 'email') === ['other@example.test'] && array_column(family_desk::data('', 'mum@')['families'], 'email') === ['mum@example.test'], 'and can search for them');
    check(family_desk::resend((int)$new->id) === 'sent' && post()[0]->to === 'new@example.test', 'and send them their link');

    $them2 = (object)['id' => (int)$works->userid];
    check(referrals::inviter(referrals::code($them2->id)) === $them2->id, 'A staff member’s code is known');
    set_config('giftreview', 0, 'local_ignite');
    friends($them2, 5);
    $card2 = cards($them2)[5];
    $flags = explode(',', $card2->flags);
    check($card2->state === 'review' && in_array('staff', $flags, true) && !in_array('guest', $flags, true) && !post(), 'Their gift card waits for approval too, also when nobody else’s does');
    set_config('giftreview', 1, 'local_ignite');
    check(!$DB->record_exists_select('local_ignite_refgrant', 'friends > 0 AND userid = ?', [$robin->id]), 'and their own account gets no Embers');
    $desk = $OUTPUT->render_from_template('local_ignite/family_desk', family_desk::data('', 'robin@'));
    check(substr_count($desk, 'Robin Staff (staff)') === 2 && str_contains($desk, 'user/profile.php?id=' . $robin->id) && str_contains($desk, 'This person is on the Ignite staff') && !str_contains($desk, '[['),
        'The approval page says who it is and that they are staff');

    // The gift card.
    approve($them);
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === 'new@example.test' && str_contains($mails[0]->text, 'You now have 5 qualified referrals') && !preg_match($about, $plain($mails[0]->text)), 'Once staff approve they are told, in words for them');
    $link = family_rewards::start($new, 5);
    check(family_rewards::claim($link, false) === 'adult' && family_page::claim(family_rewards::claimable(family_links::read($link, 'claim')), $new, $link)['words']['adult'] === 'I’m 18 or older.', 'They have to say that they are 18 or older');
    check(family_rewards::claim($link, true) === 'claimed' && cards($them)[5]->state === 'approved' && cards($them)[5]->email === 'new@example.test', 'Then it is claimed for their address');
    set_config('giftroute', '', 'local_ignite');
    check(family_rewards::bought((int)$card->id) && cards($them)[5]->state === 'sent', 'Staff buy it by hand');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'Your $5 gift card is on its way' && !preg_match($about, $plain($mails[0]->text)), 'and they get the last email');
    check(family_rewards::unlock($them->id) === 0 && family_rewards::start($new, 5) === null, 'It is given once');

    // Gift cards switched off.
    set_config('giftcards', 0, 'local_ignite');
    $page = family_page::data($row('other@example.test'));
    check(str_starts_with($page['legend'], 'Gift cards are paused right now. Your referrals still count.') && $page['message'] === '' && !preg_match($about, $said([$page['words'], $page['legend'], $page['labels'], $page['totals']])), 'With gift cards off the page says so, and promises nothing');
    set_config('giftcards', 1, 'local_ignite');

    // No more emails.
    family::stop('other@example.test');
    $mails = $type('other@example.test');
    check(count($mails) === 1 && $mails[0]->subject === 'Your link to Ignite Referrals' && !(int)$row('other@example.test')->mail, 'Who wants no emails gets the link they ask for and nothing else');

    // An account later on.
    $late = person(['email' => 'late@example.test']);
    $DB->set_field('user', 'email', 'elsewhere@example.test', ['id' => $late->id]);
    $type('late@example.test');
    $before = $row('late@example.test');
    $child = student('late@example.test', ['email' => 'latechild@example.test']);
    $mails = $type('late@example.test');
    check(count($mails) === 1 && $mails[0]->subject === 'Your link to Ignite Referrals' && $row('late@example.test')->id === $before->id, 'When their child joins Ignite later they keep their link and their count');
    friends((object)['id' => (int)$before->userid], 1);
    check(referrals::embers((int)$child->id) === 10, 'and the child gets the Embers of the next milestone by themselves, because this page has none to redeem');
    \local_ignite\family::erase((int)$child->id);
    check($row('late@example.test') !== null, 'When the child’s account is erased they still have it');

    // Too many new ones.
    $now = time();
    $DB->insert_records('local_ignite_refparent', array_map(static fn(int $i): object => (object)['userid' => 1500000000 + $i, 'email' => "many$i@example.test", 'state' => 'joined', 'mail' => 1, 'asks' => 0,
        'timeasked' => 0, 'timejoined' => $now, 'timewelcomed' => $now, 'timecreated' => $now, 'timemodified' => $now], range(1, 300)));
    check(family::requested('wait@example.test', true) === false && !$row('wait@example.test'), 'After 300 new ones in a day the next has to wait');
    \local_ignite\family_mail::run((object)['kind' => 'request', 'email' => 'wait@example.test', 'guests' => true]);
    $tasks = \core\task\manager::get_adhoc_tasks('\local_ignite\task\family_mail');
    $task = reset($tasks);
    check(count($tasks) === 1 && abs($task->get_next_run_time() - $now - HOURSECS) < 60 && (int)$task->get_custom_data()->waits === 1, 'and is tried again in an hour');
    $DB->delete_records('task_adhoc', ['id' => $task->get_id()]);
    \local_ignite\family_mail::run((object)['kind' => 'request', 'email' => 'wait@example.test', 'guests' => true, 'waits' => 72]);
    check(!\core\task\manager::get_adhoc_tasks('\local_ignite\task\family_mail'), 'but not for ever');
    student('known@example.test');
    check(count($type('known@example.test')) === 1 && count($type('new@example.test')) === 1, 'Parents on Ignite, and whoever has started, do not wait');
    $DB->set_field_select('local_ignite_refparent', 'timecreated', $now - DAYSECS - 5, 'userid > 1500000000');
    check(count($type('wait@example.test')) === 1, 'A day later it is their turn');

    // From one internet address.
    cache_helper::purge_by_definition('local_ignite', 'familytries');
    $from = static function(string $address): int {
        $_SERVER['REMOTE_ADDR'] = $address;
        return family_links::tries();
    };
    check([$from('203.0.113.5'), $from('203.0.113.5'), $from('203.0.113.6')] === [0, 1, 0], 'Tries are counted for each internet address');
    check([$from('2001:db8:1:2::1'), $from('2001:db8:1:2:ffff::9'), $from('2001:db8:1:3::1')] === [0, 1, 0], 'and one home’s long addresses count as one');
    unset($_SERVER['REMOTE_ADDR']);

    // Switched off again.
    set_config('familyopen', 0, 'local_ignite');
    check(!$type('toolate@example.test') && count($type('late@example.test')) === 1 && referrals::inviter($code) === $them->id, 'Switched off, nobody new can start, and those who have go on');
    $DB->delete_records('local_ignite_refparent', ['id' => $new->id]);
    check(referrals::inviter($code) === 0 && !referrals::attribute((int)person()->id, $code), 'Once their row is gone, the code is nobody’s');
}

if ($argv[2] === 'rewards') {
    set_config('familyreferrals', 1, 'local_ignite');
    check(array_map(static fn($one) => $one['amount'] . $one['currency'], family_rewards::milestones()) === [5 => '5USD', 10 => '10USD', 25 => '25USD', 50 => '50USD', 100 => '100USD', 250 => '110USD', 500 => '200USD', 1000 => '300USD', 2000 => '400USD', 3000 => '400USD', 4000 => '400USD', 5000 => '500USD'],
        'The milestones to start with');
    check(array_sum(array_column(family_rewards::milestones(), 'amount')) === 2500 && max(array_column(family_rewards::milestones(), 'amount')) <= family_rewards::MOST, 'They come to $2,500 in all, and none is worth more than one gift card can be');
    // Gift cards off: everything about the learner is as before.
    $student = student('p1@example.test');
    $parent = joined($student);
    friends($student, 5);
    check(redeem($student) === 3 && referrals::embers((int)$student->id) === 90 && !cards($student) && !post(), 'Switched off, five friends still give 90 Embers, and there is no gift card');
    $page = family_page::data($parent);
    check($page['message'] === '5 more referrals and your student earns 100 Embers.' && !$page['gifts'] && !$page['offers'], 'The page then counts to the next Embers');
    check($page['labels'] === '10|30|50|100|250|500|1,000' && (float)$page['burnt'] === 3.0 && $page['legend'] === 'Each bomb is Embers for your student, up to 1,940 in total. Scroll sideways to see them all.' && str_ends_with($page['totals'], '|1,940 total'), 'and its bombs are the learner’s, with Embers');
    set_config('giftcards', 1, 'local_ignite');
    family_rewards::tick(time());
    check(array_keys(cards($student)) === [5] && cards($student)[5]->state === 'review' && !post(), 'Switched on later, the task makes the one that was reached');
    // The usual way, friend by friend.
    $student = student('p2@example.test');
    $parent = joined($student);
    friends($student, 4);
    newcomer($student);
    $page = family_page::data($parent);
    check([$page['count'], $page['goal'], $page['message'], $page['pending']] === ['4', '5', 'Just 1 more referral to unlock your $5 gift card!', '1'], 'Four of five: just 1 more referral to unlock the $5 gift card');
    check($page['labels'] === '$5|$10|$25|$50|$100|$110|$200|$300|$400|$400|$400|$500' && $page['marks'] === '1,2,3,4,5,6,7,8,9,10,11,12' && $page['bombs'] === 12 && $page['burnt'] === .8, 'The bombs have the gift cards on them, and the fuse is four fifths of the way to the first');
    check($page['legend'] === 'Each bomb is a gift card for you, up to $2,500 in total. Your student gets the Embers. Scroll sideways to see them all.' && str_starts_with($page['steps'], '5 referrals|10 referrals|') && str_ends_with($page['steps'], '|5,000 referrals') &&
        $page['totals'] === '$5 total|$15 total|$40 total|$90 total|$190 total|$300 total|$500 total|$800 total|$1,200 total|$1,600 total|$2,000 total|$2,500 total' && $page['key'] === 'family-' . substr(hash('sha256', referrals::code((int)$student->id)), 0, 12), 'It says when they go off, and what the browser remembers names nobody');
    check($page['embers'] === '50 Embers|100 Embers|250 Embers|500 Embers|1,000 Embers|||||||', 'Under each gift card are the Embers that the learner gets with it');
    check($page['emberstitle'] === 'Your Student’s Embers' && array_column($page['embersteps'], 'amount') === ['10', '30', '50', '100', '250', '500', '1,000'] &&
        array_column($page['embersteps'], 'state') === array_fill(0, 7, 'Pending') && array_column($page['embersteps'], 'ready') === [true, true, false, false, false, false, false], 'The box below has all seven, with Redeem on the two they reached');
    check(redeem($student) === 2 && array_column(family_page::data($parent)['embersteps'], 'state') === ['Redeemed', 'Redeemed', 'Pending', 'Pending', 'Pending', 'Pending', 'Pending'] && !in_array(true, array_column(family_page::data($parent)['embersteps'], 'ready'), true), 'Redeemed, they say so and have no button');
    check($page['giftsall'] === 'You can earn all of these, not just one! Each milestone you reach adds another gift card, up to $2,500 in total.', 'The gift cards say that they are not a choice of one');
    check(implode('|', array_column($page['gifts'], 'needs')) === $page['steps'], 'Every gift card says how many referrals it takes, as the bombs do');
    check(!post(), 'No email for single friends');
    as_user($student);
    $card = referrals::card();
    as_user(get_admin());
    check($card['friends'] === '4 friends' && $card['waiting'] === '1 pending' && $card['link'] === $page['link'], 'The learner’s card has the same count and the same link');
    $before = $DB->get_field('local_ignite_refgrant', 'SUM(embers)', ['userid' => $student->id]);
    friends($student, 1);
    check(cards($student)[5]->state === 'review' && cards($student)[5]->flags === 'burst' && !post(), 'The fifth puts it in review by itself, with what is unusual, and sends no email yet');
    check((int)$before === 40 && referrals::embers((int)$student->id) === 40 && redeem($student) === 1 && referrals::embers((int)$student->id) === 90, 'and the 50 Embers for it can be redeemed at once, without staff');
    $have = cards($student);
    check(count($have) === 1 && (int)$have[5]->amount === 5 && $have[5]->currency === 'USD' && !$have[5]->email && !(int)$have[5]->timeclaimed, 'One gift card of $5, not claimed');
    check(family_rewards::unlock((int)$student->id) === 0 && count(cards($student)) === 1, 'Asking again makes no second one');
    $page = family_page::data($parent);
    check(array_column($page['gifts'], 'state') === ['In Review', ...array_fill(0, 11, 'Pending')] && array_column($page['gifts'], 'look') === ['yellow', ...array_fill(0, 11, 'orange')] && !$page['hasready'] && $page['goal'] === '10' && $page['burnt'] === 1.0, 'The page has it in review, in yellow, the others pending, and counts to the next');
    $DB->set_field('local_ignite_refreward', 'timecreated', make_timestamp(2026, 9, 3, 12), ['id' => $have[5]->id]);
    check(family_page::data($parent)['gifts'][0]['note'] === '9/3/26', 'The date on it is short: month, day, year');
    check(family_rewards::start($parent, 5) === null && !post(), 'In review it cannot be claimed');
    check(family_rewards::reject((int)$have[5]->id) && family_page::data($parent)['gifts'][0]['state'] === 'Not Approved' && family_rewards::start($parent, 5) === null && !post(), 'nor when staff turn it down');
    check(family_page::data($parent)['giftsall'] === '', 'The page does not promise all of them once one was turned down');
    check(family_rewards::approve((int)$have[5]->id) && cards($student)[5]->state === 'available' && !(int)cards($student)[5]->timenext, 'Staff can change their mind and approve it, and then the parent can claim it');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->subject === 'You unlocked your $5 gift card! 🎉' && str_contains($mails[0]->text, '5 qualified referrals') && str_contains($mails[0]->text, 'ready to redeem') && str_contains($mails[0]->text, '’s Embers on your page, too.'), 'That is when they get the one email');
    $page = family_page::data($parent);
    check($page['hasready'] && $page['gifts'][0]['ready'] && $page['gifts'][0]['look'] === 'green', 'and the button, in green');
    // Claiming. Whoever opens links by themselves claims nothing.
    $token = family_rewards::start($parent, 5);
    check(strlen((string)$token) === 64 && cards($student)[5]->state === 'available' && !post(), 'Pressing Redeem claims nothing and sends nothing: it leads to the page that asks them to confirm');
    $again = family_rewards::start($parent, 5);
    check(family_links::read($token, 'claim') === null && $DB->count_records('local_ignite_reftoken', ['purpose' => 'claim']) === 1, 'Pressing it again, only the last page counts');
    $token = $again;
    check(family_rewards::claimable(family_links::read($token, 'claim')) !== null && cards($student)[5]->state === 'available', 'Opening it claims nothing');
    check(family_rewards::claim($token, false) === 'adult' && cards($student)[5]->state === 'available', 'Without the box about being an adult and the parent it is not claimed');
    $view = family_links::issue($parent, 'view');
    check(family_rewards::claim($view, true) === 'gone' && cards($student)[5]->state === 'available', 'The link to the page cannot claim');
    check(family_rewards::claim($token, true) === 'claimed', 'With it, it is');
    $card = cards($student)[5];
    check($card->state === 'approved' && $card->email === 'p2@example.test' && $card->timeclaimed > 0 && str_starts_with($card->requestkey, 'ignite-'), 'It is about to be sent and staff are not asked again. It has the address and an order number of its own');
    check(!$DB->record_exists('local_ignite_reftoken', ['purpose' => 'claim']), 'The claim link is used up');
    check(family_rewards::claim($token, true) === 'gone' && family_rewards::start($parent, 5) === null && cards($student)[5]->requestkey === $card->requestkey, 'A second claim is not possible, by link or by button');
    check(referrals::embers((int)$student->id) === 90 && referrals::numbers((int)$student->id) === [5, 1], 'Claiming takes no Embers and starts no count over');
    $page = family_page::data($parent);
    check($page['gifts'][0]['state'] === 'Processing' && $page['gifts'][0]['look'] === 'yellow' && !$page['hasready'], 'The page says that it is processing');
    // Not every link is as good as another.
    friends($student, 5);
    approve($student);
    post();
    $token = family_rewards::start($parent, 10);
    $DB->set_field('local_ignite_reftoken', 'timeexpires', time() - 1, ['tokenhash' => hash('sha256', $token)]);
    check(family_rewards::claim($token, true) === 'gone' && cards($student)[10]->state === 'available', 'After an hour the claim link has run out');
    $token = family_rewards::start($parent, 10);
    profile($student, 'parentemail', 'p2new@example.test');
    check(family_rewards::claim($token, true) === 'gone', 'It also stops when the address on the account changes');
    $new = joined($student);
    check(family_rewards::unlock((int)$student->id) === 0 && array_keys(cards($student)) === [5, 10] && family_rewards::start($new, 5) === null, 'A new address resets nothing: what was claimed stays claimed');
    check(claim($new, 10) === 'claimed' && cards($student)[10]->email === 'p2new@example.test', 'and can claim what was not');
    check(cards($student)[10]->state === 'review' && in_array('moved', explode(',', cards($student)[10]->flags), true), 'Staff see that one again, because another address was there when they approved it');
    check(family_rewards::approve((int)cards($student)[10]->id) && cards($student)[10]->state === 'approved' && !post(), 'After that it goes out, and need not be claimed twice');
    $other = student('p3@example.test');
    $others = joined($other);
    check(family_rewards::start($others, 5) === null && family_rewards::start($others, 10) === null, 'Nobody can claim another family’s milestone');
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
    $page = family_page::data($parent);
    check($page['message'] === '4 more referrals to unlock your €40 gift card.' && array_column($page['gifts'], 'ready', 'gift') === ['$5' => true, '$10' => true, '$25' => true, '€40' => false] &&
        array_column($page['gifts'], 'look') === ['green', 'green', 'green', 'orange'], 'The page shows both the old and the new, green when there is one to redeem');
    check($page['labels'] === '$5|$10|$25|€40' && $page['totals'] === '' && $page['legend'] === 'Each bomb is a gift card for you. Your student gets the Embers.' && $page['embers'] === '50 Embers|100 Embers|250 Embers|' && $page['burnt'] === 3.2, 'and so do the bombs, with the three that went off');
    check($page['giftsall'] === 'You can earn all of these, not just one! Each milestone you reach adds another gift card.', 'Dollars and euros have no total');
    $kept = get_config('local_ignite', 'giftmilestones');
    set_config('giftmilestones', json_encode([['friends' => 50, 'amount' => 20, 'currency' => 'USD', 'on' => true]]), 'local_ignite');
    $alone = joined(student('p6b@example.test'));
    $page2 = family_page::data($alone);
    check([$page2['labels'], $page2['bombs'], (float)$page2['burnt']] === ['$20', 1, 0.0] && str_contains($page2['legend'], 'The bomb is a gift card'), 'With a single gift card there is one bomb');
    check($page2['giftsall'] === '', 'and no word about all of them');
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
    check($counted && redeem($safe) === 3 && referrals::embers((int)$safe->id) === 90 && referrals::embers((int)$friend->id) === 10, 'With the gift card table broken, learners still get every Ember');
    $also = student('also@example.test');
    joined($also);
    $friend = newcomer($also);
    $DB->execute('ALTER TABLE {local_ignite_refparent} RENAME TO {local_ignite_refparent_away}');
    try {
        $counted = referrals::recheck((int)$friend->id);
    } finally {
        $DB->execute('ALTER TABLE {local_ignite_refparent_away} RENAME TO {local_ignite_refparent}');
    }
    check($counted && referrals::embers((int)$also->id) === 10, 'nor does it take the parents’ table for that');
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
    check(family_page::data(family::of((int)$student->id))['gifts'][0]['state'] === 'Delayed', 'Their page says that it is delayed');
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
    redeem($b);
    $embers = referrals::embers((int)$b->id);
    check(family_rewards::tick(time()) === 0 && $state($b) === 'approved', 'Switched off, nothing goes out');
    check(family_rewards::start(family::of((int)$b->id), 5) === null && referrals::embers((int)$b->id) === $embers, 'and nothing can be claimed, while the learner keeps every Ember');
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

    // Without a provider staff buy the gift cards themselves.
    $student = $family();
    check(!family_rewards::bought((int)cards($student)[5]->id) && $state($student) === 'approved', 'While a provider sends them, staff cannot say that they did');
    set_config('giftroute', '', 'local_ignite');
    [$other, $moved] = [$family(), $family()];
    post();
    $rows = array_column(family_desk::data('review', '')['rewards'], null, 'id');
    $row = $rows[cards($student)[5]->id];
    check($row['actions'][0]['do'] === 'bought' && $row['attention'] && $row['problem'] === '' && str_contains($row['state'], 'Buy it') &&
        str_contains($row['actions'][0]['confirm'], '$5') && str_contains($row['actions'][0]['confirm'], cards($student)[5]->email), 'A redeemed one waits for staff, with what to buy and for whom');
    check(count(family_desk::data('', '')['warnings']) === 1 && str_contains(family_desk::data('', '')['warnings'][0], 'by hand'), 'The page says that they are bought by hand, and nothing about limits');
    check(family_page::data(family::of((int)$student->id))['gifts'][0]['state'] === 'Processing', 'The parent reads that it is processing');
    $spent = family_rewards::spent(family_rewards::month(time()))['USD'];
    check(family_rewards::bought((int)cards($student)[5]->id) && $state($student) === 'sent' && cards($student)[5]->route === 'hand' && !family_rewards::bought((int)cards($student)[5]->id), 'Staff bought it: it is sent, once');
    check(family_rewards::spent(family_rewards::month(time()))['USD'] === $spent + 5, 'and it counts as spent');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === cards($student)[5]->email && $mails[0]->subject === 'Your $5 gift card is on its way' && str_contains($mails[0]->text, 'from our gift card') && !str_contains($mails[0]->text, '{{'), 'The parent gets the email, once');
    check(family_page::data(family::of((int)$student->id))['gifts'][0]['state'] === 'Redeemed' && family_desk::data('fulfilled', '')['rewards'][0]['route'] === 'Bought by hand', 'Their page and the staff page say so');
    $orders = count(mock::orders());
    profile($moved, 'parentemail', 'elsewhere@example.test');
    $due($moved);
    $due($other);
    check(family_rewards::tick(time()) === 0 && $state($moved) === 'review' && str_contains(cards($moved)[5]->flags, 'changed') && !family_rewards::bought((int)cards($moved)[5]->id), 'With a changed address staff look at it again before they buy it');
    check($state($other) === 'approved' && family_rewards::reject((int)cards($other)[5]->id) && count(mock::orders()) === $orders && !post(), 'Nothing is ordered by itself, and staff can still turn one down');
    as_user($as);
    refused(static fn() => family_rewards::bought((int)cards($moved)[5]->id), 'A learner cannot say that a gift card was bought');
    as_user(get_admin());
    set_config('giftroute', 'mock', 'local_ignite');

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
        $id = $DB->insert_record('local_ignite_refparent', (object)['userid' => $student->id, 'email' => "race$round@example.test", 'state' => family::ASKED, 'mail' => 1,
            'asks' => 0, 'timeasked' => 0, 'timejoined' => 0, 'timewelcomed' => 0, 'timecreated' => time(), 'timemodified' => time()]);
        check(together([['join', $id], ['join', $id]]) === ['joined', 'joined'] && $DB->count_records('local_ignite_refparent', ['userid' => $student->id]) === 1 && count(post()) === 1, 'Two at the same moment are one, with one welcome');
        $parent = family::of((int)$student->id);
        friends($student, 4);
        $said = together([['recheck', newcomer($student)->id], ['recheck', newcomer($student)->id]]);
        check($said === ['1', '1'] && referrals::numbers((int)$student->id)[0] === 6 && !referrals::embers((int)$student->id), 'Two friends at the same moment make six');
        $said = together([['redeem', $student->id], ['redeem', $student->id], ['redeem', $student->id]]);
        check(array_sum($said) === 1 && referrals::embers((int)$student->id) === 50, 'Redeem pressed three times at the same moment gives the 50 Embers once');
        check(count(cards($student)) === 1 && cards($student)[5]->state === 'review' && !post(), 'and one gift card, in review');
        approve($student);
        check(count(post()) === 1, 'Approved, there is one email');
        // The button behind Redeem, pressed three times at the same moment.
        $link = family_rewards::start($parent, 5);
        $said = together([['claim', $link], ['claim', $link], ['claim', $link]]);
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
    // A brother with friends of his own reaches a milestone at the same moment as the family.
    foreach (range(1, 4) as $round) {
        [$one, $two] = [student("pair$round@example.test"), student("pair$round@example.test")];
        joined($one);
        $friends = [newcomer($one)->id, newcomer($two)->id];
        together([['recheck', $friends[0]], ['recheck', $friends[1]]]);
        array_map(static fn($id): bool => referrals::recheck((int)$id), $friends);
        redeem($one);
        check(referrals::embers((int)$one->id) === 10 && referrals::embers((int)$two->id) === 10 && referrals::numbers((int)$one->id) === [1, 0] && referrals::numbers((int)$two->id) === [1, 0], 'Both friends count, and both have the milestone once');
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
        check($ok($rows) === $problem && count(family_rewards::milestones()) === 12, "A mistake in the form saves nothing: $problem");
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
    check($numbers['Qualified referrals'] === '5' && $numbers['People taking part'] === '2' && $numbers['Processing'] === '1' && $numbers['Outstanding: unlocked or claimed, not yet paid'] === '$5', 'The numbers are there');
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
    $many = family::of((int)$quiet->id);
    while (!family_links::busy((int)$many->id)) {
        family_links::issue($many, 'view');
    }
    check(family_desk::resend((int)$many->id) === 'wait', 'but not without end');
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
    $typed = student('typed.page@example.test');
    $known = $visit($base, ['do' => 'request', 'email' => 'typed.page@example.test'], false);
    $unknown = $visit($base, ['do' => 'request', 'email' => 'nobody@example.test'], false);
    $nonsense = $visit($base, ['do' => 'request', 'email' => '<script>'], false);
    check($known->to === $unknown->to && $known->to === $nonsense->to && $known->to !== '', 'The answer is the same for a parent, a stranger and nonsense');
    check(str_contains($visit($known->to)->words, 'Check Your Email'), 'and says to look in the inbox');
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === 'typed.page@example.test' && str_starts_with($mails[0]->subject, 'Welcome'), 'Only the parent gets an email, the welcome');
    check(str_contains($browser()("$base?key=" . token($mails[0], 'key'))->words, '0 / 5') && family::of((int)$typed->id)->state === family::JOINED, 'Its link opens their page, with nothing to confirm');

    // A parent opens the link in the welcome.
    family::ask($student);
    $mails = post();
    check(str_contains($visit("$base?key=" . str_repeat('b', 64))->words, 'no longer works'), 'A made-up key opens nothing');
    $page = $visit("$base?key=" . token($mails[0], 'key'));
    check(count($mails) === 1 && str_starts_with($mails[0]->subject, 'Welcome') && str_contains($page->words, '0 / 5') && !str_contains($page->words, 'Zebulon'), 'The page opens at once, and does not say whose parent it is for');
    check(!str_contains($page->at, 'key=') && preg_match('/IgniteFamily=[0-9a-f]{64}/', implode(';', array_map(static fn($n, $v) => "$n=$v", array_keys($page->cookies), $page->cookies))) === 1, 'The private link is in a cookie and not in the address bar');
    check(str_contains($page->body, 'value="' . $public . '"') && preg_match_all('~refer\.php(?:\?|%3F)ref(?:=|%3D)' . substr($public, -6) . '(?!\d)~', $page->body) === substr_count($page->body, 'refer.php'), 'The box to copy has the public link, and so has every message');
    check(str_contains($page->body, 'fuse-home.js') && str_contains($page->body, 'fuse-home.css') && !preg_match('/<style| style=|<script(?! src)/i', $page->body), 'The fuse comes with its script and styles, and the page has none written into it, which it would refuse');
    check(!str_contains($page->body, $page->cookies['IgniteFamily']), 'The private link is nowhere on the page');
    // Another browser, with the link from the welcome email.
    $other = $browser();
    $first = $other("$base?key=" . token($mails[0], 'key'), null, false);
    check($first->status === 303 && !str_contains($first->to, 'key=') && preg_match('~Set-Cookie: IgniteFamily=[^;]+;.*path=/local/ignite/family.php;.*HttpOnly.*SameSite=Lax~i', $first->head) === 1, 'The link in it goes into a cookie for this page only, which no script can read');
    check(str_contains($other($base)->words, '0 / 5'), 'and opens the same page');

    // Friends come.
    friends($student, 4);
    newcomer($student);
    $live = $visit("$base?live=1");
    check($live->status === 200 && str_contains($live->words, '4 / 5') && str_contains($live->words, 'Just 1 more referral to unlock your $5 gift card!') && !str_contains($live->body, '<html'), 'The page finds four of five by itself');
    check(str_contains($live->words, 'data-labels="$5|$10|$25|$50|$100|$110|$200|$300|$400|$400|$400|$500"') && str_contains($live->words, 'data-xp="0.8"'), 'with the gift cards on the bombs');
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
    family_rewards::reject((int)cards($student)[5]->id);
    $page = $visit($base);
    check(str_contains($page->words, 'Not Approved') && str_contains($page->words, 'Ask Us About It') && !str_contains($page->words, 'Type your email address'), 'Turned down, the page says so and whom to ask');
    family_rewards::approve((int)cards($student)[5]->id);
    $page = $visit("$base?live=1");
    check(substr_count($page->body, 'value="start"') === 1 && preg_match('~name="friends" value="5">\s*<button[^>]*>Redeem<~', $page->body) === 1 && str_contains($page->words, '5 / 10'), 'Once staff approve it, the page has a button to redeem it');
    post();

    // Claiming.
    $form = $field($page, 'form');
    check(str_contains($visit($base, ['do' => 'start', 'friends' => 5, 'form' => 'wrong'])->words, 'Please try again') && !post(), 'Another website cannot press the button');
    check(str_contains($browser()($base, ['do' => 'start', 'friends' => 5, 'form' => $form])->words, 'no longer works') && !post(), 'nor someone without the cookie');
    check(str_contains($visit($base, ['do' => 'start', 'friends' => 10, 'form' => $form])->words, 'can’t be redeemed right now') && !post(), 'nor is there a gift card that was not reached');
    // Embers need no staff and no second page.
    $had = referrals::embers((int)$student->id);
    check(!$had && substr_count($visit($base)->body, 'value="embers"') === 3, 'The Embers of the three milestones they reached have a button, too');
    check(preg_match('~<div class="card">\s*<section aria-labelledby="gifts-title">(?:(?!class="card).)*id="embers-title"~s', $visit($base)->body) === 1 && !str_contains($visit($base)->body, 'Milestones</h'), 'They are in one box with the gift cards, and there is no row of milestones');
    check(str_contains($visit($base, ['do' => 'embers', 'friends' => 5, 'form' => 'wrong'])->words, 'Please try again') && str_contains($visit($base, ['do' => 'embers', 'friends' => 10, 'form' => $form])->words, 'Please try again') && !referrals::embers((int)$student->id), 'not for another website, and not for one that was not reached');
    $page = $visit($base, ['do' => 'embers', 'friends' => 5, 'form' => $form]);
    check(str_contains($page->words, 'Done! The Embers have been added.') && referrals::embers((int)$student->id) === 50 && substr_count($page->body, 'value="embers"') === 2 && !post(), 'One press adds them, the page says so, and no email goes out');
    check(str_contains($visit($base, ['do' => 'embers', 'friends' => 5, 'form' => $form])->words, 'Done!') && referrals::embers((int)$student->id) === 50, 'Pressing twice gives nothing twice');
    $page = $visit($base, ['do' => 'start', 'friends' => 5, 'form' => $form]);
    $claim = $field($page, 'claim');
    check(strlen($claim) === 64 && !post() && str_contains($page->words, 'Redeem Your $5 Gift Card') && str_contains($page->words, 'page@example.test') && cards($student)[5]->state === 'available', 'The button leads straight to the page that asks them to confirm, and claims nothing');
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
    check(count(post()) === 1 && str_contains($page->words, 'gets the email within a few minutes') && str_contains($page->words, 'is taking part'), 'One press, one email, and the card says so');
    check($visit('/local/ignite/familydesk.php')->status !== 200 || !str_contains($visit('/local/ignite/familydesk.php')->words, 'Monthly Spending Limits'), 'The staff page is closed to learners');
    $visit = $browser();
    $login = $visit('/login/index.php');
    preg_match('/name="logintoken" value="(\w+)"/', $login->body, $found);
    $visit('/login/index.php', ['username' => 'admin', 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $found[1] ?? '']);
    $page = $visit('/local/ignite/familydesk.php');
    check($page->status === 200 && str_contains($page->words, 'Monthly Spending Limits') && !str_contains($page->body, '[['), 'and open to staff');

    // A college student, through the page from the first box to the gift card.
    $words = static fn(stdClass $page): string => preg_replace(['~<(script|style|title)\b.*?</\1>~s', '~<[^>]+>~', '~https?://\S+~', '/\s+/'], ['', ' ', '', ' '], $page->words);
    $about = '/your famil|your student|parent|guardian/i';
    $casey = person(['email' => 'casey.page@example.test', 'firstname' => 'Casey']);
    profile($casey, 'grade', 'College Sophomore');
    $visit = $browser();
    check(str_contains($visit($base)->words, 'College students: use the email you sign in with.') && !str_contains($visit($base)->words, 'Anyone can'), 'The page says which address a college student uses');
    cache_helper::purge_by_definition('local_ignite', 'familytries'); // Further up this internet address used up its links for the hour.
    post();
    $visit($base, ['do' => 'request', 'email' => 'casey.page@example.test']);
    [$mail] = array_values(array_filter(post(), static fn($mail): bool => $mail->to === 'casey.page@example.test'));
    check($mail->subject === 'Welcome to Ignite Referrals', 'When they type their address the welcome comes at once');
    $page = $visit("$base?key=" . token($mail, 'key'));
    check(str_contains($page->words, 'Your Referral Link and Code') && str_contains($page->words, 'Does My Gift Card Take Away My Embers?') && !preg_match($about, $words($page)), 'and so does their page, all of it');
    post();
    crowd($casey, 5);
    family_rewards::unlock((int)$casey->id);
    approve($casey);
    post();
    $page = $visit($base);
    $page = $visit($base, ['do' => 'start', 'friends' => 5, 'form' => $field($page, 'form')]);
    $link = $field($page, 'claim');
    check(str_contains($page->words, 'I’m 18 or older.') && !preg_match($about, $words($page)), 'The box is only about their age');
    $page = $visit($base, ['do' => 'claim', 'claim' => $link]);
    check(str_contains($page->words, 'You need to be 18 or older to redeem a gift card.') && cards($casey)[5]->state === 'available', 'Without it nothing happens, and the page says why');
    $page = $visit($base, ['do' => 'claim', 'claim' => $link, 'adult' => 1]);
    check(str_contains($page->words, 'Thank you! We have your request') && cards($casey)[5]->state === 'approved', 'With it the gift card is claimed');

    // Somebody who isn't on Ignite, through the page.
    set_config('familyopen', 1, 'local_ignite');
    cache_helper::purge_by_definition('local_ignite', 'familytries');
    $visit = $browser();
    check(str_contains($visit($base)->words, 'Anyone can take part.') && str_contains($visit($base)->words, 'Ignite Referrals'), 'The first page is for everyone');
    $visit($base, ['do' => 'request', 'email' => 'guest.page@example.test']);
    $mails = post();
    check(count($mails) === 1 && $mails[0]->to === 'guest.page@example.test', 'They type their address and the welcome comes');
    check(str_contains($visit("$base?said=asked")->words, 'Your private link is on its way') && !str_contains($visit("$base?said=asked")->words, 'If that address belongs'), 'and the page says so to everyone');
    $page = $visit("$base?key=" . token($mails[0], 'key'));
    $guest = $DB->get_record('local_ignite_refparent', ['email' => 'guest.page@example.test'], '*', MUST_EXIST);
    check($page->status === 200 && str_contains($page->words, '0 / 5') && str_contains($page->words, referrals::code((int)$guest->userid)) && !preg_match('/your famil|your student|parent|guardian|Ember/i', $words($page)) && !str_contains($page->body, '[['), 'Their page has their link and code, and nothing about a student or Embers');
    $live = $visit("$base?live=1");
    check($live->status === 200 && !str_contains($live->words, 'Ember'), 'Nor has the part that is asked for again');

    // The ready-made messages, and what an app draws of a link.
    $sent = static function(stdClass $page): array {
        preg_match_all('~<a href="((?:https|sms|mailto):[^"]*)"~', substr($page->body, (int)strpos($page->body, 'id="family-send"')), $found);
        preg_match('/data-message="([^"]*)"/', $page->body, $message);
        return [html_entity_decode($message[1] ?? '', ENT_QUOTES), array_map(static fn(string $one): string => html_entity_decode($one, ENT_QUOTES), $found[1])];
    };
    $public = referrals::link(referrals::code((int)$guest->userid));
    [$message, $apps] = $sent($page);
    // The whole messages, word for word, as they were asked for. The number is always the one of the moment.
    $topics = ' managing money, time and stress, healthy relationships, leadership and more.';
    $more = ' managing money, managing your time, handling stress, healthy relationships, setting boundaries, leadership, staying safe online and more.';
    $gift = "Bonus: you can earn gifts by sharing your own link. I can earn them too when you join with mine!";
    $first = ['parent' => 'Hi! My child has been learning life skills on Ignite, and I thought your family might like it. It’s completely free, for any age.',
        'college' => 'Hey! I’ve been learning life skills on Ignite and thought you’d like it. It’s completely free, for any age.',
        'guest' => 'Hi! I wanted to share Ignite because I thought you’d like it. It teaches life skills, and it’s completely free, for any age.'];
    $now = static fn(): string => match ($open = \local_ignite\course_catalog::open()) {
        0 => '', 1 => '1 course is open now in 15 languages, and the rest are on the way.', default => "$open courses are open now in 15 languages, and the rest are on the way."};
    $whole = static fn(string $who, string $link, bool $gifts = true): string => $first[$who] . "\n\n"
        . rtrim('There are 18 courses planned on essential life skills ' . ($who === 'college' ? 'school never really taught me:' : 'schools don’t always teach:') . $topics . ' ' . $now())
        . ($gifts ? "\n\n$gift" : '') . "\n\n$link";
    $wall = static fn(string $who, string $link, bool $gifts = true): string => ['parent' => 'My child has been learning life skills on Ignite, and it’s', 'college' => 'I’ve been learning life skills on Ignite, and it’s',
        'guest' => 'Ignite teaches life skills online, and it’s'][$who] . " completely free. No fees, no trial, no catch.\n\nThere are 18 courses planned on essential life skills "
        . ($who === 'college' ? 'school never really taught me:' : 'schools don’t always teach:') . "$more\n\n"
        . ltrim($now() . ' Anyone of any age can join and go at their own pace, and there’s an AI mentor named Sol to help if you get stuck.') . ($gifts ? "\n\n$gift" : '') . "\n\n$link";
    $mailed = static fn(string $who, string $link, bool $gifts = true): string => "Hi,\n\n" . ['parent' => 'My child has been learning life skills on Ignite, and I thought your family, or a student you know, might like it. Everything',
        'college' => 'I’ve been learning life skills on Ignite and thought you, or a student you know, might like it. Everything',
        'guest' => 'I wanted to share Ignite because I thought you, or a student you know, might like it. It teaches life skills online. Everything'][$who]
        . " is completely free, and it’s open to any age.\n\nThere are 18 courses planned on essential life skills, including:\n\nManaging money\nTime management and handling stress\nHealthy relationships and boundaries\nLeadership and teamwork\nStaying safe online\n\n"
        . ltrim($now() . ' You go at your own pace, and an AI mentor named Sol can help if you get stuck.') . "\n\nHere’s my link:\n$link" . ($gifts ? "\n\n$gift" : '');
    $facebook = static function(stdClass $page): string {
        preg_match('~facebook\.com/sharer[^>]*data-message="([^"]*)"~', $page->body, $found);
        return html_entity_decode($found[1] ?? '', ENT_QUOTES);
    };
    check($message === $whole('guest', $public) && substr_count($message, 'http') === 1, 'Somebody who isn’t on Ignite says nothing about a child, and the message ends with their public link');
    check(array_map(static fn(string $one): string => strtok($one, '?'), array_slice($apps, 0, 6)) === ['https://wa.me/', 'https://www.facebook.com/sharer/sharer.php', 'https://www.instagram.com/direct/inbox/', 'https://x.com/intent/post', 'sms:', 'mailto:'], 'The apps are there');
    foreach ([0 => 'text', 4 => 'body', 5 => 'body'] as $at => $name) {
        parse_str(ltrim(strstr($apps[$at], '?'), '?&'), $given);
        // An email has words of its own, and its line breaks are two characters each.
        check(($given[$name] ?? '') === ($at === 5 ? str_replace("\n", "\r\n", $mailed('guest', $public)) : $message) && strlen($apps[$at]) < 2000, "The message arrives whole, with its paragraphs ($name $at)");
    }
    check(($given['subject'] ?? '') === 'Completely free life skills courses', 'The email has its subject');
    check($facebook($page) === $wall('guest', $public), 'Facebook has a message of its own to paste');
    // X has a message of its own, word for word too, because a post has room for 280 characters. A link counts as 23 of them, however long it is.
    $posted = static function(string $address): string {
        parse_str((string)parse_url($address, PHP_URL_QUERY), $given);
        return $given['text'] ?? '';
    };
    $onx = static fn(string $link, bool $gifts = true): string => '18 completely free courses on essential life skills for any age: money, time, stress, relationships, leadership and more. '
        . match ($open = \local_ignite\course_catalog::open()) { 0 => 'Coming to Ignite in 15 languages.', 1 => '1 is open on Ignite now, in 15 languages.', default => "$open are open on Ignite now, in 15 languages."}
        . ($gifts ? "\n\nBonus: you can earn gifts by sharing your own link. I can too when you join with mine!" : '') . "\n\n$link";
    check($posted($apps[3]) === $onx($public), 'X opens with the short message');
    parse_str((string)parse_url($apps[1], PHP_URL_QUERY), $given);
    check($given === ['u' => $public] && !str_contains(implode(' ', $apps), 'key='), 'Facebook gets the link, and no app the private one');
    // What is written on the two pictures. The QR code is checked against one made here from the public link.
    $picture = static function(stdClass $page): array {
        preg_match('~id="family-image" data-image="([^"]*)"~', $page->body, $found);
        return json_decode(html_entity_decode($found[1] ?? '', ENT_QUOTES), true) ?? [];
    };
    $drawn = $picture($page);
    require_once($CFG->libdir . '/tcpdf/tcpdf_barcodes_2d.php');
    $qr = (new TCPDF2DBarcode($public, 'QRCODE,M'))->getBarcodeArray()['bcode'];
    $code = referrals::code((int)$guest->userid);
    check($drawn['qr'] === array_map('implode', $qr) && count($qr) > 20 && $drawn['code'] === $code && str_contains($drawn['how'], " $code "), 'The pictures have the sharer’s own QR code and code');
    $counts = static fn(): array => array_map(static fn(array $one): string => implode(' ', $one), $picture($visit($base))['counts']);
    check(!str_contains(json_encode($drawn), 'key=') && !preg_match('~gift|Ember~i', json_encode($drawn)), 'and neither the private link nor a word about gifts');
    set_config('giftcards', 0, 'local_ignite');
    check($sent($visit($base))[0] === $whole('guest', $public, false), 'Without gift cards the message doesn’t mention gifts');
    check($facebook($visit($base)) === $wall('guest', $public, false), 'nor does the one for Facebook');
    check($posted($sent($visit($base))[1][3]) === $onx($public, false), 'nor does the one for X');
    set_config('giftcards', 1, 'local_ignite');
    $parent = student('says.mum@example.test');
    $college = student(null, ['email' => 'says.college@example.test']);
    profile($college, 'grade', 'College Freshman');
    $people = ['parent' => joined($parent), 'college' => joined($college), 'guest' => $guest];
    $right = static function() use ($people, $whole, $wall, $mailed): bool {
        foreach ($people as $who => $row) {
            $send = \local_ignite\family_page::data($row)['send'];
            $link = referrals::link(referrals::code((int)$row->userid));
            parse_str(substr($send['email'], strlen('mailto:?')), $given);
            if ($send['message'] !== $whole($who, $link) || !str_starts_with($send['message'], $send['text']) || $send['facebookmessage'] !== $wall($who, $link)
                    || str_replace("\r\n", "\n", $given['body']) !== $mailed($who, $link)) {
                return false;
            }
        }
        return true;
    };
    check($right(), 'A parent speaks of their child, a college student of themselves, anybody else of neither, each with their own link');
    foreach ($people as $who => $row) {
        $link = referrals::link(referrals::code((int)$row->userid));
        $post = $posted(\local_ignite\family_page::data($row)['send']['x']);
        check($post === $onx($link) && core_text::strlen(str_replace($link, str_repeat('x', 23), $post)) <= 280, "On X too, and it fits in a post ($who)");
    }
    // The courses that are open are counted, and only those that anyone new can join now.
    $course = static function(array $change = [], bool $visible = true) use ($DB): int {
        static $number = 0;
        $made = create_course((object)['fullname' => 'Open ' . ++$number, 'shortname' => "open$number", 'category' => 1, 'visible' => (int)$visible]);
        $self = enrol_get_plugin('self');
        $id = $DB->get_field('enrol', 'id', ['courseid' => $made->id, 'enrol' => 'self']) ?: $self->add_instance($made, $self->get_instance_defaults());
        $DB->update_record('enrol', (object)($change + ['id' => $id, 'status' => ENROL_INSTANCE_ENABLED, 'customint6' => 1, 'password' => '', 'enrolstartdate' => 0, 'enrolenddate' => 0]));
        return (int)$id;
    };
    require_once($CFG->dirroot . '/course/lib.php');
    // All of them closed, then one open, two, and one again: nothing but the courses themselves changes in between.
    $DB->set_field('enrol', 'customint6', 0, ['enrol' => 'self']);
    check(\local_ignite\course_catalog::open() === 0 && $right() && str_contains($sent($visit($base))[0], "leadership and more.\n\nBonus: "), 'Without an open course no message has a number');
    check($counts() === ['18 courses planned', '15 languages'], 'nor do the pictures');
    $course();
    check(\local_ignite\course_catalog::open() === 1 && $right() && str_contains($sent($visit($base))[0], " and more. 1 course is open now in 15 languages"), 'One course is one course, in all three messages');
    $second = $course();
    check(\local_ignite\course_catalog::open() === 2 && $right() && str_contains($sent($visit($base))[0], " and more. 2 courses are open now in 15 languages"), 'A course that opens is counted at once, in all three messages');
    $DB->set_field('enrol', 'customint6', 0, ['id' => $second]);
    check(\local_ignite\course_catalog::open() === 1 && $right() && str_contains($sent($visit($base))[0], ' 1 course is open now '), 'and one that closes is not');
    $before = \local_ignite\course_catalog::open();
    foreach ([[], ['enrolstartdate' => time() - 60], [], ['customint6' => 0], ['password' => 'key'], ['enrolstartdate' => time() + DAYSECS], ['enrolenddate' => time() - 60], ['status' => ENROL_INSTANCE_DISABLED]] as $change) {
        $course($change);
    }
    $course([], false);
    $open = $before + 3;
    check(\local_ignite\course_catalog::open() === $open && $right() && str_contains($sent($visit($base))[0], " $open courses are open now "), 'Only the courses that anyone new can join now are counted');
    check($counts() === ['18 courses planned', "$open open now", '15 languages'], 'and the pictures have the same number');
    $draw = static function(string $agent) use ($public): array {
        $curl = curl_init($public);
        curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_USERAGENT => $agent]);
        return [(string)curl_exec($curl), curl_getinfo($curl, CURLINFO_RESPONSE_CODE)];
    };
    foreach (['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'WhatsApp/2.23.20.0 A', 'Mozilla/5.0 (Macintosh) facebookexternalhit/1.1 Facebot Twitterbot/1.0'] as $agent) {
        [$drawn, $status] = $draw($agent);
        check($status === 200 && str_contains($drawn, '<meta property="og:title" content="You’re Invited to Ignite">') && str_contains($drawn, '<meta property="og:url" content="' . s($public) . '">') && !str_contains($drawn, 'IgniteInvite'), "An app sees the invite ($agent)");
    }
    preg_match('/property="og:image" content="([^"]*)"/', $drawn, $picture);
    check(getimagesizefromstring((string)file_get_contents(html_entity_decode($picture[1])))[0] === 1200, 'with its picture');
    set_config('registerauth', 'email');
    foreach (['Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/500.0]', 'Mozilla/5.0 (iPhone) MicroMessenger/8.0', 'Mozilla/5.0 (Linux; Android 15) Instagram 300.0'] as $agent) {
        [$drawn, $status] = $draw($agent);
        check($status === 303 && str_contains($drawn, '/login/signup.php') && preg_match('/^Set-Cookie: [^=]+=' . referrals::code((int)$guest->userid) . ';/mi', $drawn), "A person goes to sign up with the code kept ($agent)");
    }
    $friend = $browser();
    $friend('/local/ignite/refer.php?ref=' . referrals::code((int)$guest->userid));
    check(!str_contains($visit("$base")->words, 'Not on Ignite'), 'What staff read is not on it');
    for ($i = 0; $i < 12; $i++) {
        $visit($base, ['do' => 'request', 'email' => "bulk$i@example.test"], false);
    }
    check(count(post()) === 9, 'From one internet address ten in an hour can be new');
}

echo "Family checks ({$argv[2]}): $checks passed\n";
