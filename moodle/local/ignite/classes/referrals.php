<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Bring a Friend to Campfire: a learner's own invite link, the friends who came through it, and the Embers for them.
 *
 * They are Embers like any others: fuse::current() counts them, so the Shop takes them too. They change no XP, team score,
 * badge or grade.
 */
final class referrals {
    /**
     * The Embers an inviter gets, once in a lifetime, when this many friends have qualified. This is the only list of them.
     * What was given is kept with each grant, so a change here changes nothing already given.
     */
    public const MILESTONES = [1 => 10, 3 => 30, 5 => 50, 10 => 100, 25 => 250, 50 => 500, 100 => 1000];
    /** The Embers a new friend gets, once. Its grant is kept as milestone 0. */
    public const WELCOME = 10;
    /** The last milestone someone has been congratulated on. */
    public const SEEN = 'local_ignite_refseen';
    /** The task looks at a pending friend after this many seconds at the soonest and at the latest: less often as time goes by. */
    private const SOONEST = 300;
    private const LATEST = 86400;

    /** Whether the tables are there. The upgrade that adds them says so, and until then nothing reads or writes them. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'referraltables');
    }

    /** Whether learners have an invite card of their own. Parents can share the link without it. */
    public static function on(): bool {
        return access::enabled('referrals') && self::installed();
    }

    /** Whether new friends count, for learners or for parents. Off, nothing is noted or given; what was given before stays. */
    public static function running(): bool {
        return self::on() || (access::enabled('familyreferrals') && self::installed());
    }

    /** Who may be a new friend: a learner's own open account. */
    public static function eligible(\stdClass $user): bool {
        return onboarding_policy::learner($user) && !access::previewer((int)$user->id);
    }

    /**
     * Who has the card for inviting friends: such a learner who is in a Campfire team. Which team it is, and changing it, makes no
     * difference. The link itself needs no team, because a parent shares it too.
     */
    public static function invites(\stdClass $user): bool {
        global $DB;
        return self::eligible($user) && $DB->record_exists('local_ignite_member', ['userid' => $user->id]);
    }

    /**
     * A learner's own code, made the first time it is asked for: six digits, so that someone without the link can type it. It says
     * nothing about them, and whoever guesses one only names an inviter. The longer codes of the first days are replaced.
     */
    public static function code(int $userid): string {
        global $DB;
        for ($try = 0; $try < 10; $try++) {
            $row = $DB->get_record('local_ignite_refcode', ['userid' => $userid]);
            if ($row && self::six($row->code) !== '') {
                return $row->code;
            }
            $new = ['code' => (string)random_int(100000, 999999), 'timecreated' => time()];
            try {
                $row ? $DB->update_record('local_ignite_refcode', (object)(['id' => $row->id] + $new)) :
                    $DB->insert_record('local_ignite_refcode', (object)(['userid' => $userid] + $new));
            } catch (\dml_write_exception $taken) {
                continue; // Somebody has this number, or two pages opened at once and the other one has just made it.
            }
        }
        throw new \moodle_exception('lockfailed', 'local_ignite');
    }

    /** The six digits somebody typed, also with a space or a dash in them, or nothing if it is anything else. */
    public static function six(string $typed): string {
        $digits = preg_replace('/[\s-]+/', '', $typed) ?? '';
        return preg_match('/^[0-9]{6}$/', $digits) ? $digits : '';
    }

    /** The invite link, on whatever address this site has. */
    public static function link(string $code): string {
        return (new \moodle_url('/local/ignite/refer.php', ['ref' => $code]))->out(false);
    }

    /** Whose code this is, or 0 when it is nobody's or no longer a learner's. */
    public static function inviter(string $code): int {
        global $DB;
        $userid = $code === '' ? 0 : (int)$DB->get_field('local_ignite_refcode', 'userid', ['code' => $code]);
        return $userid && self::invitable($userid) ? $userid : 0;
    }

    /** Whether friends can count for this number: a learner with an open account, or somebody without one who takes part as a guest. */
    public static function invitable(int $userid): bool {
        global $DB;
        if (family::guest($userid)) {
            return family::of($userid) !== null;
        }
        $user = $DB->get_record('user', ['id' => $userid]);
        return $user && self::eligible($user);
    }

    /** Note who invited a new account, made just now or at $made. Once written it is never changed. Returns whether it was. */
    public static function attribute(int $userid, string $code, ?int $made = null): bool {
        global $DB;
        if (!self::running() || !($inviterid = self::inviter($code)) || $inviterid === $userid) {
            return false;
        }
        $user = $DB->get_record('user', ['id' => $userid, 'deleted' => 0]);
        if (!$user || !in_array($user->auth, referral_proof::SIGNUPS, true) || referral_proof::known($user) ||
                $DB->record_exists('local_ignite_referral', ['userid' => $userid])) {
            return false;
        }
        $DB->insert_record('local_ignite_referral', (object)['userid' => $userid, 'inviterid' => $inviterid, 'state' => 'pending',
            'timenext' => time() + self::SOONEST, 'timecreated' => $made ?? time()]);
        return true;
    }

    /** Event: an account changed, maybe with the last of its questions answered. */
    public static function observe(\core\event\user_updated $event): void {
        self::look((int)$event->relateduserid);
    }

    /** Look at someone who has just signed in or changed their account. Neither may ever fail here. The task tries again. */
    public static function look(int $userid): void {
        try {
            self::soon($userid);
            self::recheck($userid);
        } catch (\Throwable $problem) {
            error_log('Ignite referrals: a check failed and will be tried again (' . get_class($problem) . ').');
        }
    }

    /**
     * Look at one new friend again, and if everything is there give both sides what they are due. It can be called any number of
     * times, in any order. Returns whether the friend qualified just now.
     */
    public static function recheck(int $userid): bool {
        global $DB;
        if (!self::running() || !($row = $DB->get_record('local_ignite_referral', ['userid' => $userid, 'state' => 'pending']))) {
            return false;
        }
        if ($DB->is_transaction_started()) {
            // The lock below would open before this change is saved. The task takes it from here.
            self::soon($userid);
            return false;
        }
        if (!referral_proof::ready($row) || !self::qualify($row)) {
            return false;
        }
        // It is counted and saved. Now a parent who follows along may have a gift card to claim.
        family_rewards::reached((int)$row->inviterid);
        return true;
    }

    /**
     * One friend at a time for each inviter, so that two who finish together are both counted. The lock is the only one taken,
     * and the unique indexes stand behind it: one row for an account, one welcome, one grant for each milestone. Where somebody
     * follows along on the referral page, the inviter's Embers wait until they press Redeem there, see redeem(). Everybody else gets
     * them at the moment a milestone is reached, and so do the children of somebody who began without any, whose page has no Embers.
     */
    private static function qualify(\stdClass $seen): bool {
        global $DB;
        try {
            $learners = family::guest((int)$seen->inviterid) ? family::siblings((int)$seen->inviterid) : (family::redeems((int)$seen->inviterid) ? [] : [(int)$seen->inviterid]);
        } catch (\Throwable $problem) {
            $learners = family::guest((int)$seen->inviterid) ? [] : [(int)$seen->inviterid]; // Trouble with the parents' tables never costs the inviter their own Embers.
            error_log('Ignite referrals: the parent could not be looked up (' . get_class($problem) . ').');
        }
        return access::locked('referral:' . $seen->inviterid, static function() use ($DB, $seen, $learners): bool {
            $now = time();
            // Everything is read again now that nobody else can change it.
            $row = $DB->get_record('local_ignite_referral', ['id' => $seen->id, 'inviterid' => $seen->inviterid, 'state' => 'pending']);
            if (!$row || !self::running() || !referral_proof::ready($row)) {
                return false;
            }
            $same = ['id' => $row->id, 'userid' => $row->userid, 'inviterid' => $row->inviterid];
            $DB->execute("UPDATE {local_ignite_referral} SET state = 'qualified', timequalified = :now
                WHERE id = :id AND userid = :userid AND inviterid = :inviterid AND state = 'pending'", ['now' => $now] + $same);
            if (!$DB->record_exists('local_ignite_referral', $same + ['state' => 'qualified'])) {
                return false; // One of the two accounts was erased meanwhile.
            }
            self::grant((int)$row->userid, 0, self::WELCOME, $now);
            $count = self::count((int)$row->inviterid, 'qualified');
            foreach ($learners as $learner) {
                foreach (array_diff_key(self::MILESTONES, self::grants($learner)) as $friends => $embers) {
                    if ($friends <= $count) {
                        self::grant($learner, $friends, $embers, $now);
                    }
                }
            }
            return true;
        });
    }

    /**
     * Somebody pressed Redeem on the referral page: give the Embers of a milestone that was reached to this learner, and to the brothers
     * and sisters who share the family's account. Once for each milestone. Returns whether they were given just now.
     */
    public static function redeem(int $userid, int $friends): bool {
        if (!isset(self::MILESTONES[$friends]) || !self::running() || !family::redeems($userid)) {
            return false;
        }
        $siblings = family::siblings($userid);
        return access::locked('referral:' . $userid, static function() use ($userid, $friends, $siblings): bool {
            if ($friends > self::count($userid, 'qualified') || isset(self::grants($userid)[$friends])) {
                return false;
            }
            foreach ([$userid, ...$siblings] as $learner) {
                if (!isset(self::grants($learner)[$friends])) {
                    self::grant($learner, $friends, self::MILESTONES[$friends], time());
                }
            }
            return true;
        });
    }

    private static function grant(int $userid, int $friends, int $embers, int $now): void {
        global $DB;
        $DB->insert_record('local_ignite_refgrant', (object)['userid' => $userid, 'friends' => $friends, 'embers' => $embers, 'timecreated' => $now]);
    }

    /** An account's grants: the Embers given, by milestone, with the welcome as 0. */
    public static function grants(int $userid): array {
        global $DB;
        return self::installed() ? array_map('intval', $DB->get_records_menu('local_ignite_refgrant', ['userid' => $userid], 'friends', 'friends, embers')) : [];
    }

    private static function count(int $inviterid, string $state): int {
        global $DB;
        return $DB->count_records('local_ignite_referral', ['inviterid' => $inviterid, 'state' => $state]);
    }

    /** @return int[] how many friends of this learner have qualified, and how many are pending. The one count, for the learner's card and for a parent's page */
    public static function numbers(int $userid): array {
        return [self::count($userid, 'qualified'), self::count($userid, 'pending')];
    }

    /** Have the task look at a pending friend on its next run. */
    public static function soon(int $userid): void {
        global $DB;
        if (self::installed()) {
            $DB->set_field('local_ignite_referral', 'timenext', 0, ['userid' => $userid, 'state' => 'pending']);
        }
    }

    /** The task: look again at the friends whose turn it is, a limited number at a time. Returns how many qualified. */
    public static function tick(int $now, int $most = 100): int {
        global $DB;
        if (!self::running()) {
            return 0;
        }
        $done = 0;
        foreach ($DB->get_records_select('local_ignite_referral', "state = 'pending' AND timenext <= ?", [$now], 'timenext, id', '*', 0, $most) as $row) {
            // Set first, so that one account that cannot be checked never holds up the others.
            $wait = min(self::LATEST, max(self::SOONEST, intdiv($now - (int)$row->timecreated, 10)));
            $DB->set_field('local_ignite_referral', 'timenext', $now + $wait, ['id' => $row->id]);
            try {
                $done += (int)self::recheck((int)$row->userid);
            } catch (\Throwable $problem) {
                mtrace('A referral could not be checked and will be tried again (' . get_class($problem) . ').');
            }
        }
        return $done;
    }

    /** All the Embers an account has been given here, its welcome included. They stay when the program is switched off. */
    public static function embers(int $userid): int {
        return array_sum(self::grants($userid));
    }

    /** The first milestone this many friends have not reached yet, or 0 past the last. */
    public static function next(int $count): int {
        foreach (array_keys(self::MILESTONES) as $friends) {
            if ($friends > $count) {
                return $friends;
            }
        }
        return 0;
    }

    /** The card for the Campfire page, about the signed-in learner alone. Null for everyone it is not for. */
    public static function card(): ?array {
        global $DB, $OUTPUT;
        if (!self::on()) {
            return null;
        }
        $userid = access::learner('referrals');
        if (!self::invites($DB->get_record('user', ['id' => $userid], '*', MUST_EXIST))) {
            return null;
        }
        $given = self::grants($userid);
        $latest = max([0, ...array_keys($given)]);
        // Congratulations come once. Staff looking at the site as this learner do not use them up.
        $won = $latest > (int)get_user_preferences(self::SEEN, 0, $userid) ? $given[$latest] : 0;
        if ($won && !\core\session\manager::is_loggedinas()) {
            set_user_preference(self::SEEN, $latest, $userid);
        }
        return self::view(...self::numbers($userid), given: $given, won: $won) + [
            'link' => self::link(self::code($userid)), 'key' => 'friends-' . $userid, 'family' => family::card($userid),
            'ember' => $OUTPUT->image_url('ember', 'local_ignite')->out(false)];
    }

    /** The numbers and words of the card. $given is what grants() gives, and $won the Embers to congratulate on, if any. */
    public static function view(int $count, int $pending, array $given, int $won = 0): array {
        $text = static fn(string $key, $a = null): string => get_string('referral_' . $key, 'local_ignite', $a);
        $welcome = $given[0] ?? 0;
        $next = self::next($count);
        $people = static fn(int $friends): string => $text($friends === 1 ? 'friend' : 'friends', number_format($friends));
        $list = [];
        // How far the fuse has burnt, in bombs: they stand evenly apart, though the milestones do not. Four friends are half way from the second to the third.
        $burnt = 0;
        $before = 0;
        foreach (self::MILESTONES as $friends => $embers) {
            $burnt += max(0, min(1, ($count - $before) / ($friends - $before)));
            $before = $friends;
            $reached = isset($given[$friends]);
            $list[] = ['friends' => $people($friends), 'reached' => $reached,
                'embers' => $text('plus', number_format($given[$friends] ?? $embers)),
                'state' => $text($reached ? 'reached' : ($friends === $next ? 'next' : 'later'))];
        }
        $steps = array_keys(self::MILESTONES);
        $last = array_pop($steps);
        return ['lead' => $text('lead', self::WELCOME), 'friends' => $people($count), 'waiting' => $text('pending', number_format($pending)),
            'total' => number_format(array_sum($given)),
            'welcome' => $welcome ? $text('welcomed', $welcome) : '', 'won' => $won ? $text('won', number_format($won)) : '',
            'burnt' => round($burnt, 3), 'bombs' => count(self::MILESTONES), 'marks' => implode(',', range(1, count(self::MILESTONES))),
            'drops' => implode(',', self::MILESTONES), 'legend' => $text('note', (object)['steps' => implode(', ', $steps), 'last' => $last]),
            'progress' => $next ? $text($next === 1 ? 'progress1' : 'progress', (object)['count' => $count, 'goal' => $next,
                'left' => $next - $count, 'embers' => number_format(self::MILESTONES[$next])]) : $text('all'),
            'milestones' => $list];
    }

    /** Under a course's first lesson, once it is done: the way to the card, for someone who has one. */
    public static function nudge(): ?array {
        global $DB, $USER;
        if (!self::on() || !access::enabled('passport') || !self::invites($DB->get_record('user', ['id' => $USER->id], '*', MUST_EXIST))) {
            return null;
        }
        return ['url' => (new \moodle_url('/local/ignite/passport.php', null, 'bring-a-friend'))->out(false),
            'text' => get_string('referral_nudge', 'local_ignite')];
    }

    /** For authorised staff: how many, and never who. */
    public static function totals(): array {
        global $DB;
        $states = $DB->get_records_sql_menu('SELECT state, COUNT(1) FROM {local_ignite_referral} GROUP BY state');
        $grants = $DB->get_record_sql('SELECT COUNT(1) AS given, COALESCE(SUM(embers), 0) AS embers,
            COALESCE(SUM(CASE WHEN friends = 0 THEN 1 ELSE 0 END), 0) AS welcomes FROM {local_ignite_refgrant}');
        return ['attributed' => array_sum($states), 'qualified' => (int)($states['qualified'] ?? 0), 'pending' => (int)($states['pending'] ?? 0),
            'welcomes' => (int)$grants->welcomes, 'milestones' => (int)$grants->given - (int)$grants->welcomes, 'embers' => (int)$grants->embers];
    }

    public static function has(int $userid): bool {
        global $DB;
        return self::installed() && ($DB->record_exists('local_ignite_refcode', ['userid' => $userid]) ||
            $DB->record_exists('local_ignite_referral', ['userid' => $userid]) ||
            $DB->record_exists('local_ignite_referral', ['inviterid' => $userid]) ||
            $DB->record_exists('local_ignite_refgrant', ['userid' => $userid]));
    }

    /** A person's own part in it. Whoever invited them, or was invited by them, is somebody else's data. */
    public static function export(int $userid): array {
        global $DB;
        $own = $DB->get_record('local_ignite_referral', ['userid' => $userid], 'state, timecreated, timeverified, timequalified');
        return ['invitecode' => $DB->get_field('local_ignite_refcode', 'code', ['userid' => $userid]) ?: null,
            'joinedbyinvitation' => $own ?: null,
            'friendsqualified' => self::count($userid, 'qualified'), 'friendspending' => self::count($userid, 'pending'),
            'embers' => array_values($DB->get_records('local_ignite_refgrant', ['userid' => $userid], 'friends', 'friends, embers, timecreated'))];
    }

    /**
     * Forget one person. A friend who had qualified stays in the inviter's count without a name, and an inviter's friends keep
     * their own Embers. The rows go before the grants: qualify() holds the row it gives for until its grants are saved.
     */
    public static function erase(int $userid): void {
        global $DB;
        if (!self::installed()) {
            return;
        }
        $DB->delete_records('local_ignite_referral', ['userid' => $userid, 'state' => 'pending']);
        $DB->execute('UPDATE {local_ignite_referral} SET userid = -id, timeverified = 0 WHERE userid = ?', [$userid]);
        $DB->execute("UPDATE {local_ignite_referral} SET inviterid = 0, state = CASE WHEN state = 'pending' THEN 'void' ELSE state END
            WHERE inviterid = ?", [$userid]);
        $DB->delete_records('local_ignite_refcode', ['userid' => $userid]);
        $DB->delete_records('local_ignite_refgrant', ['userid' => $userid]);
    }
}
