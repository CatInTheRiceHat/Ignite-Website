<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * What looks unusual about a family's referrals, for staff to look at before a gift card goes out. None of it proves anything:
 * a school shares one internet address, and brothers and sisters share an inbox. So a gift card with one of these waits for a
 * person, and nothing is ever refused by itself. Which friends count at all is decided before this, in referral_proof.
 */
final class family_signals {
    /** Each has a text, giftflag_ and its name. "changed" is added by family_rewards when the address changed after the claim. */
    public const ALL = ['guest', 'staff', 'college', 'grade', 'same', 'household', 'inbox', 'burst', 'network', 'moved', 'many', 'changed'];
    /** This many friends who qualified within an hour. */
    private const BURST = 5;
    /** This many friends on the learner's own internet address, if they are at least half of them. For a guest, on any one address. */
    private const NETWORK = 3;
    /** A parent's address with this many learners. */
    private const MANY = 4;

    /** @return string[] what is unusual about the first $friends friends, or about all of them with 0 */
    public static function of(int $userid, int $friends, string $email): array {
        global $DB;
        $guest = family::guest($userid);
        $staff = $guest && family::staff($userid) !== null;
        $student = $guest ? null : $DB->get_record('user', ['id' => $userid], 'id, email, lastip', MUST_EXIST);
        // An account that was erased since is left out. It stays in the count.
        $list = $DB->get_records_sql("SELECT r.id, r.timequalified, u.email, u.lastip FROM {local_ignite_referral} r JOIN {user} u ON u.id = r.userid
            WHERE r.inviterid = ? AND r.state = 'qualified' ORDER BY r.timequalified, r.id", [$userid], 0, $friends);
        $parent = referral_proof::mailbox($email);
        $college = family::college($userid, $email) !== '';
        $own = $guest ? $parent : referral_proof::mailbox($student->email);
        $inboxes = array_map(static fn(\stdClass $friend): string => referral_proof::mailbox($friend->email), $list);
        $times = array_map('intval', array_column($list, 'timequalified'));
        $places = array_count_values(array_filter(array_column($list, 'lastip')));
        $near = $guest ? max([0, ...array_values($places)]) : ($places[$student->lastip] ?? 0);
        $burst = false;
        for ($i = self::BURST - 1; $i < count($times); $i++) {
            $burst = $burst || $times[$i] - $times[$i - self::BURST + 1] < HOURSECS;
        }
        $found = [
            // Anyone with an email address can be one, so a person always looks before money goes out.
            'guest' => $guest && !$staff,
            // Whoever approves gift cards should know when it is for one of the team.
            'staff' => $staff,
            // They chose the grade themselves, so a person always looks before money goes out.
            'college' => $college,
            // The sign-up page asks a college student for no parent, so the grade may have been another one then.
            'grade' => $college && $DB->record_exists_sql("SELECT 1 FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid
                WHERE d.userid = ? AND f.shortname IN ('parentname', 'parentrelationship', 'parentemail', 'parentphone') AND " . $DB->sql_isnotempty('user_info_data', 'd.data', true, true), [$userid]),
            // The student could have opened the claim email themselves.
            'same' => !$guest && !$college && $parent === $own,
            'household' => (bool)array_intersect($inboxes, [$parent, $own]),
            'inbox' => count($inboxes) > count(array_unique($inboxes)),
            'burst' => $burst,
            'network' => $near >= self::NETWORK && $near * 2 >= count($list),
            // Another address took part, or claimed, before this one.
            'moved' => $DB->record_exists_select('local_ignite_refparent', 'userid = ? AND email <> ? AND timejoined > 0', [$userid, $email]) ||
                $DB->record_exists_select('local_ignite_refreward', 'userid = ? AND email IS NOT NULL AND email <> ?', [$userid, $email]),
            'many' => $DB->count_records('local_ignite_refparent', ['email' => $email]) >= self::MANY,
        ];
        return array_keys(array_filter($found));
    }

    /** @return string[] in words */
    public static function words(array $flags): array {
        return array_map(static fn(string $flag): string => get_string('giftflag_' . $flag, 'local_ignite'), array_values(array_intersect(self::ALL, $flags)));
    }
}
