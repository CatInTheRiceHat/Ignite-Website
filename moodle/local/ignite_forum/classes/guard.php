<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum;

defined('MOODLE_INTERNAL') || die();

/**
 * What keeps the forum safe once Sol has read a post: sending posts back, pausing people, reports, what waits for an
 * adult, and the lock that closes the forum when nobody comes.
 */
final class guard {
    /** This many posts sent back inside this many seconds pauses their writer. */
    public const STRIKES = 3;
    public const WINDOW = 604800;
    /** The forum locks once something serious has waited this long. */
    public const LOCK = 86400;
    /** When adults are reminded about it: after 6 hours, after 12, and when the forum locks. */
    public const REMIND = [21600, 43200, 86400];
    /** The kinds that lock the forum when they wait too long. A report is not one of them, so a prankster cannot lock it. */
    public const CLOCK = ['urgent', 'serious'];
    /** What a person can choose when they report a post. 'photo' is about the writer's picture and leaves the post up. */
    public const WHY = ['unkind', 'private', 'unsafe', 'photo'];

    /** What has been switched off for someone, or null when nothing ever was. */
    public static function member(int $userid): ?\stdClass {
        global $DB;
        return $DB->get_record('local_ignite_forum_member', ['userid' => $userid]) ?: null;
    }

    private static function set(int $userid, array $fields): void {
        global $DB;
        $fields['timemodified'] = time();
        if ($row = self::member($userid)) {
            $DB->update_record('local_ignite_forum_member', (object)(['id' => $row->id] + $fields));
        } else {
            $DB->insert_record('local_ignite_forum_member', (object)(['userid' => $userid] + $fields));
        }
    }

    /** Why someone may not post: 'strikes', 'serious', or '' when they may. */
    public static function paused(int $userid): string {
        $kind = (string)(self::member($userid)->paused ?? 'no');
        return $kind === 'no' ? '' : $kind;
    }

    /** Whether something serious has waited so long that the forum is closed for writing. Worked out here and now, so it needs no task. */
    public static function locked(?int $now = null): bool {
        global $DB;
        return $DB->count_records_select('local_ignite_forum_flag', "timesettled = 0 AND kind IN ('urgent', 'serious') AND timecreated <= :since",
            ['since' => ($now ?? time()) - self::LOCK]) > 0;
    }

    private static function place(\stdClass $post, string $state, ?string $reason): void {
        global $DB;
        $DB->update_record('local_ignite_forum', (object)['id' => $post->id, 'state' => $state, 'reason' => $reason, 'timemodified' => time()]);
    }

    /** Note something about a post. All but 'blocked', which only counts, wait for an adult. */
    private static function raise(string $kind, \stdClass $post, string $note = '', int $byid = 0): void {
        global $DB;
        $now = time();
        $DB->insert_record('local_ignite_forum_flag', (object)['postid' => (int)$post->id, 'userid' => (int)$post->userid, 'kind' => $kind,
            'note' => $note, 'byid' => $byid, 'reminded' => 0, 'timecreated' => $now, 'timesettled' => $kind === 'blocked' ? $now : 0, 'settledby' => 0]);
        if ($kind !== 'blocked') {
            notify::waiting($kind, $post);
        }
    }

    /** Sol read it and it is fine. A quiet worry is passed on without holding the post back. */
    public static function approve(\stdClass $post, bool $worry = false): void {
        self::place($post, 'visible', null);
        if ($worry) {
            self::raise('worry', $post);
        }
        notify::reply($post);
    }

    /** Sol sent it back. The writer reads why and can fix it. The third one in a week pauses them. */
    public static function blocked(\stdClass $post, string $reason): void {
        global $DB;
        $userid = (int)$post->userid;
        self::place($post, 'hidden', $reason);
        self::raise('blocked', $post, $reason);
        $since = max(time() - self::WINDOW, (int)(self::member($userid)->timecleared ?? 0));
        $count = $DB->count_records_select('local_ignite_forum_flag', "userid = :userid AND kind = 'blocked' AND timecreated > :since",
            ['userid' => $userid, 'since' => $since]);
        if ($count >= self::STRIKES && self::paused($userid) === '') {
            self::set($userid, ['paused' => 'strikes', 'timepaused' => time()]);
            self::raise('strikes', $post, $reason);
            notify::mine($userid, 'paused', (int)$post->id);
        } else {
            notify::mine($userid, 'sentback', (int)$post->id, $reason);
        }
    }

    /** Asking to move the chat somewhere private, asking for photos, or anything sexual: the first time is enough. */
    public static function serious(\stdClass $post, string $reason): void {
        self::place($post, 'review', $reason);
        self::set((int)$post->userid, ['paused' => 'serious', 'timepaused' => time()]);
        self::raise('serious', $post, $reason);
        notify::mine((int)$post->userid, 'paused', (int)$post->id);
    }

    /** The writer, or someone they know, may be in danger. They are not in trouble, so they are not paused. */
    public static function urgent(\stdClass $post, string $reason): void {
        self::place($post, 'review', $reason);
        self::raise('urgent', $post, $reason);
        notify::mine((int)$post->userid, 'cared', (int)$post->id, $reason);
    }

    /** Sol could not decide, or could not read it at all, so an adult does. */
    public static function unsure(\stdClass $post, string $note): void {
        self::place($post, 'review', get_string('reason_waiting', 'local_ignite_forum'));
        self::raise('unsure', $post, $note);
    }

    /** The same, from Sol's queue: the service is away, the budget is spent, or Sol is off. */
    public static function stuck(int $postid, string $code): void {
        global $DB;
        $post = $DB->get_record('local_ignite_forum', ['id' => $postid]);
        if ($post && $post->state === 'held') {
            self::unsure($post, get_string(in_array($code, ['service', 'budget', 'off'], true) ? 'stuck_' . $code : 'stuck_refused', 'local_ignite_forum'));
        }
    }

    /**
     * Someone reported a post. It is hidden from that moment until an adult has looked, and its writer is not told who
     * did it. A report about the writer's photo leaves the post up and shows their initials instead.
     */
    public static function report(\stdClass $post, string $why): void {
        global $USER;
        board::require_enter();
        $me = (int)$USER->id;
        if (!in_array($why, self::WHY, true) || (int)$post->userid === $me || !(int)$post->userid || (int)(self::member($me)->noreport ?? 0)) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        // Reported a moment ago by someone else: it is hidden already.
        if ($post->state !== 'visible') {
            return;
        }
        $note = get_string('why_' . $why, 'local_ignite_forum');
        if ($why === 'photo') {
            self::set((int)$post->userid, ['nophoto' => 1]);
            self::raise('photo', $post, $note, $me);
            return;
        }
        self::place($post, 'review', get_string('reason_reported', 'local_ignite_forum'));
        self::raise('report', $post, $note, $me);
        notify::mine((int)$post->userid, 'review', (int)$post->id);
    }

    /** What waits for an adult, the most serious first and then the oldest. */
    public static function waiting(): array {
        global $DB;
        $rows = $DB->get_records('local_ignite_forum_flag', ['timesettled' => 0], 'timecreated, id');
        uasort($rows, static fn(\stdClass $a, \stdClass $b): int => [!in_array($a->kind, self::CLOCK, true), (int)$a->timecreated, (int)$a->id]
            <=> [!in_array($b->kind, self::CLOCK, true), (int)$b->timecreated, (int)$b->id]);
        return $rows;
    }

    /** Posts Sol sent back in the last week that are still hidden, so that an adult can overrule it. */
    public static function sentback(): array {
        global $DB;
        return $DB->get_records_sql("SELECT p.* FROM {local_ignite_forum} p
             WHERE p.state = 'hidden' AND p.timemodified > :since ORDER BY p.timemodified DESC, p.id DESC", ['since' => time() - self::WINDOW], 0, 50);
    }

    /** People with something switched off. */
    public static function members(): array {
        global $DB;
        return $DB->get_records_select('local_ignite_forum_member', "paused <> 'no' OR noreport = 1 OR nophoto = 1", [], 'timemodified DESC');
    }

    /** Close what is open about a post, or one thing by itself. Returns the kinds that were open. */
    private static function settle(array $where): array {
        global $DB, $USER;
        $kinds = [];
        foreach ($DB->get_records('local_ignite_forum_flag', $where + ['timesettled' => 0]) as $flag) {
            $kinds[] = $flag->kind;
            $DB->update_record('local_ignite_forum_flag', (object)['id' => $flag->id, 'timesettled' => time(), 'settledby' => (int)$USER->id]);
        }
        return $kinds;
    }

    /** An adult's decision, from the staff page. $id is a post for show and keep, a note for done, and a person for the rest. */
    public static function act(string $act, int $id): void {
        global $DB, $USER;
        require_capability('local/ignite_forum:manage', \context_system::instance());
        $about = $act === 'done' ? (int)$DB->get_field('local_ignite_forum_flag', 'userid', ['id' => $id])
            : (in_array($act, ['show', 'keep'], true) ? (int)$DB->get_field('local_ignite_forum', 'userid', ['id' => $id]) : $id);
        // Nobody settles something about themselves.
        if (!$about || $about === (int)$USER->id) {
            throw new \moodle_exception('notyourown', 'local_ignite_forum');
        }
        switch ($act) {
            case 'show':
            case 'keep':
                $post = board::find($id);
                if (!in_array($post->state, ['review', 'hidden', 'held'], true)) {
                    return;
                }
                $kinds = self::settle(['postid' => $id]);
                if ($act === 'show') {
                    self::place($post, 'visible', null);
                    notify::mine($about, 'shown', $id);
                    // Others heard about a reported reply when it first went up.
                    if (!in_array('report', $kinds, true)) {
                        notify::reply($post);
                    }
                } else if (in_array('urgent', $kinds, true)) {
                    // Someone who asked for help keeps the kind words, and nothing that sounds like a telling-off.
                    self::place($post, 'hidden', $post->reason);
                } else {
                    self::place($post, 'hidden', get_string('reason_kept', 'local_ignite_forum'));
                    notify::mine($about, 'kept', $id);
                }
                break;
            case 'done':
                self::settle(['id' => $id]);
                break;
            case 'unpause':
                self::settle(['userid' => $id, 'kind' => 'strikes']);
                if (self::paused($id) !== '') {
                    self::set($id, ['paused' => 'no', 'timepaused' => 0, 'timecleared' => time()]);
                    notify::mine($id, 'unpaused', 0);
                }
                break;
            case 'reportoff':
            case 'reporton':
                self::set($id, ['noreport' => (int)($act === 'reportoff')]);
                break;
            case 'photook':
            case 'photooff':
                self::settle(['userid' => $id, 'kind' => 'photo']);
                self::set($id, ['nophoto' => (int)($act === 'photooff')]);
                break;
            default:
                throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
    }

    /** Remind adults about each serious thing that has waited 6 hours, 12 hours, and long enough to lock the forum. */
    public static function remind(int $now): void {
        global $DB;
        if (!board::enabled()) {
            return;
        }
        foreach (self::waiting() as $flag) {
            if (!in_array($flag->kind, self::CLOCK, true)) {
                continue;
            }
            $due = count(array_filter(self::REMIND, static fn(int $after): bool => $now - (int)$flag->timecreated >= $after));
            if ($due > (int)$flag->reminded) {
                $DB->set_field('local_ignite_forum_flag', 'reminded', $due, ['id' => $flag->id]);
                notify::remind($due === count(self::REMIND), (int)floor(($now - (int)$flag->timecreated) / HOURSECS));
            }
        }
    }
}
