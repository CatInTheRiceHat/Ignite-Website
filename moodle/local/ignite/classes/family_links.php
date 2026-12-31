<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The private links a parent or guardian gets by email. Each is 256 random bits that say nothing about anybody, only its
 * fingerprint is kept, and it runs out. These have nothing to do with the public invite link, which is referrals::link().
 *
 * What a link is for is part of it: the one to the page of the family's referrals cannot claim a gift card. The one that can is
 * made when they press Redeem there, and is never in an email.
 */
final class family_links {
    public const PAGE = '/local/ignite/family.php';
    /** How long each kind lasts. "stop" is the unsubscribe link, which has to go on working in an old email. */
    private const LAST = ['view' => 30 * DAYSECS, 'claim' => HOURSECS, 'stop' => 400 * DAYSECS];
    /** At most this many links to the page for one parent in an hour, whoever asks. */
    private const HOURLY = 6;
    /** From one internet address this many can be asked for in an hour. A school or a library shares one. */
    public const TRIES = 20;
    /** The first ones can also be for somebody who isn't on Ignite. That is fewer, because those emails go to strangers. */
    public const GUESTS = 10;
    private const COOKIE = 'IgniteFamily';

    /** Make a link. This is the only moment the link itself is known. */
    public static function issue(\stdClass $parent, string $purpose, int $rewardid = 0): string {
        global $DB;
        $token = bin2hex(random_bytes(32));
        $DB->insert_record('local_ignite_reftoken', (object)['parentid' => $parent->id, 'purpose' => $purpose, 'rewardid' => $rewardid,
            'tokenhash' => self::hash($token), 'timeexpires' => time() + self::LAST[$purpose], 'timecreated' => time()]);
        return $token;
    }

    private static function hash(string $token): string {
        return hash('sha256', $token);
    }

    /** Whether this parent has had as many links to the page as they can have in an hour. */
    public static function busy(int $parentid): bool {
        global $DB;
        return $DB->count_records_select('local_ignite_reftoken', 'parentid = ? AND purpose = ? AND timecreated > ?',
            [$parentid, 'view', time() - HOURSECS]) >= self::HOURLY;
    }

    /** How many links this internet address asked for in the last hour, before this one. It is never told. */
    public static function tries(): int {
        $cache = \cache::make('local_ignite', 'familytries');
        $address = (string)getremoteaddr();
        $packed = (string)@inet_pton($address);
        // The newer, long addresses: one home has billions of them, which all begin the same.
        $key = sha1(get_site_identifier() . (strlen($packed) === 16 ? bin2hex(substr($packed, 0, 8)) : $address));
        [$from, $tries] = $cache->get($key) ?: [time(), 0];
        if ($from < time() - HOURSECS) {
            [$from, $tries] = [time(), 0];
        }
        $cache->set($key, [$from, $tries + 1]);
        return $tries;
    }

    /**
     * The row and the parent a link is for, or null when it is unknown, ended or run out, or when the address it was sent to is
     * not on the learner's account any more. The unsubscribe link does not mind that last one.
     */
    public static function read(string $token, string $purpose): ?\stdClass {
        global $DB;
        if (!preg_match('/^[0-9a-f]{64}$/', $token) || !family::installed()) {
            return null;
        }
        $row = $DB->get_record_select('local_ignite_reftoken', 'tokenhash = ? AND purpose = ? AND timeexpires > ?', [self::hash($token), $purpose, time()]);
        $parent = $row ? $DB->get_record('local_ignite_refparent', ['id' => $row->parentid]) : false;
        if (!$parent || ($purpose !== 'stop' && !family::current($parent)) || ($purpose === 'view' && $parent->state !== family::JOINED)) {
            return null;
        }
        $row->parent = $parent;
        return $row;
    }

    /** End links: one, all of a kind, or everything that opens something. The unsubscribe links stay, because old emails have them. */
    public static function end(int $parentid, string $purpose = '', int $rewardid = 0): void {
        global $DB;
        $DB->delete_records_select('local_ignite_reftoken', 'parentid = :parent AND ' . ($purpose === '' ? "purpose <> 'stop'" : 'purpose = :purpose') .
            ($rewardid ? ' AND rewardid = :reward' : ''), ['parent' => $parentid, 'purpose' => $purpose, 'reward' => $rewardid]);
    }

    public static function forget(string $token): void {
        global $DB;
        $DB->delete_records('local_ignite_reftoken', ['tokenhash' => self::hash($token)]);
    }

    /** The task: clear away what has run out. */
    public static function clean(int $now): void {
        global $DB;
        $DB->delete_records_select('local_ignite_reftoken', 'timeexpires <= ?', [$now]);
    }

    /** The address in an email. $name is key, claim or stop. */
    public static function url(string $name = '', string $token = ''): string {
        return (new \moodle_url(self::PAGE, $name === '' ? null : [$name => $token]))->out(false);
    }

    /**
     * The link moves from the address bar into a cookie, so that somebody who copies the address of the page shares nothing. It
     * has nothing to do with Moodle's own session: a child may be signed in on the same computer.
     */
    public static function remember(string $token): void {
        setcookie(self::COOKIE, $token, ['expires' => $token === '' ? 1 : 0, 'path' => parse_url(self::url(), PHP_URL_PATH), 'secure' => is_moodle_cookie_secure(),
            'httponly' => true, 'samesite' => 'Lax']);
        $_COOKIE[self::COOKIE] = $token;
    }

    public static function remembered(): string {
        return clean_param((string)($_COOKIE[self::COOKIE] ?? ''), PARAM_ALPHANUM);
    }

    /** What a form on the page has to send along, so that no other website can send it. */
    public static function form(): string {
        return hash_hmac('sha256', 'local_ignite family form', self::remembered());
    }

    public static function genuine(string $sent): bool {
        return self::remembered() !== '' && hash_equals(self::form(), $sent);
    }
}
