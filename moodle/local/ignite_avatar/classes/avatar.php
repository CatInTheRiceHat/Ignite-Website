<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar;

defined('MOODLE_INTERNAL') || die();

/**
 * A person's Sol. What he wears is kept in the plugin's table, and the picture is drawn here and saved as the account's
 * ordinary Moodle profile picture, so it shows everywhere a profile picture does: pages, comments, emails and the app.
 */
final class avatar {
    private const TABLE = 'local_ignite_avatar';
    /** Someone in no team gets Sol's own colours. */
    public const NOTEAM = 'original';

    public static function enabled(): bool {
        global $CFG;
        return !empty(get_config('local_ignite_avatar', 'enabled')) && empty($CFG->disableuserimages);
    }

    /** Whether the signed-in person can dress their Sol: anyone who may edit their own profile. */
    public static function available(): bool {
        return self::enabled() && isloggedin() && !isguestuser() &&
            has_capability('moodle/user:editownprofile', \context_system::instance());
    }

    /** The Campfire teams Sol has colours for: name => id. */
    private static function teams(): array {
        return class_exists(\local_ignite\campfire::class) ?
            array_intersect_key(array_map('intval', \local_ignite\campfire::ids()), array_flip(catalog::config()['teams'])) : [];
    }

    public static function team(int $userid): string {
        global $DB;
        $teams = self::teams();
        $house = $teams ? (int)$DB->get_field('local_ignite_member', 'houseid', ['userid' => $userid]) : 0;
        return ($house ? array_search($house, $teams, true) : false) ?: self::NOTEAM;
    }

    private static function row(int $userid): ?\stdClass {
        global $DB;
        return $DB->get_record(self::TABLE, ['userid' => $userid]) ?: null;
    }

    /** A stored row as a look. An accessory that is gone, or that its wearer may no longer wear, is left out. */
    private static function look(\stdClass $row): array {
        $colors = json_decode((string)$row->colors, true) ?: [];
        $look = [];
        foreach (catalog::SLOTS as $slot) {
            try {
                $look += catalog::check([$slot => ['id' => $row->$slot, 'colors' => $colors[$slot] ?? []]], (int)$row->userid);
            } catch (\moodle_exception) {
                continue;
            }
        }
        return $look;
    }

    /** The team whose colours an account's Sol has. In his original skin they are his own, whatever the team. */
    private static function colours(\stdClass $row): string {
        return $row->skin === 'original' ? self::NOTEAM : self::team((int)$row->userid);
    }

    /** What an account's Sol wears, whether Sol is its picture now, and whether it has an own photo to go back to. */
    public static function current(int $userid): array {
        $row = self::row($userid);
        return ['look' => $row ? self::look($row) : [], 'skin' => $row->skin ?? 'campfire', 'active' => $row && self::active($row),
            'photo' => self::photos($userid) !== []];
    }

    /** Sol is someone's picture only until they upload another one or delete it. */
    private static function active(\stdClass $row): bool {
        global $DB;
        return (int)$row->picture > 0 && (int)$row->picture === (int)$DB->get_field('user', 'picture', ['id' => $row->userid]);
    }

    private static function signature(string $team, array $look): string {
        return sha1(json_encode([$team, $look, painter::version()]));
    }

    /**
     * Save what the account's Sol wears and make him its picture. The choices are checked here, whoever calls.
     * A look that is given and not chosen never replaces a picture or an earlier choice.
     */
    public static function save(int $userid, array $choices, string $skin = 'campfire', bool $given = false): void {
        global $DB;
        $look = catalog::check($choices, $userid);
        if (!in_array($skin, catalog::SKINS, true)) {
            throw new \invalid_parameter_exception('Unknown skin');
        }
        self::locked($userid, static function() use ($DB, $userid, $look, $skin, $given): void {
            $row = self::row($userid);
            if ($given && ($row || (int)$DB->get_field('user', 'picture', ['id' => $userid]) !== 0)) {
                return;
            }
            $row ??= (object)['userid' => $userid, 'picture' => 0];
            $row->skin = $skin;
            $row->given = (int)$given;
            if (!isset($row->id) || !self::active($row)) {
                self::keep_photo($userid);
            }
            foreach (catalog::SLOTS as $slot) {
                $row->$slot = $look[$slot]['id'] ?? '';
            }
            $row->colors = json_encode((object)array_filter(array_map(static fn(array $choice): array => $choice['colors'], $look)));
            self::draw($row, $look);
        });
    }

    /** Draw a row's picture, save it as the account's profile picture and write the row. */
    private static function draw(\stdClass $row, array $look): void {
        global $DB, $USER;
        $team = self::colours($row);
        // Drawn before anything is changed, so a failure leaves the old picture in place.
        $files = painter::files($team, $look);
        $context = \context_user::instance($row->userid);
        $storage = get_file_storage();
        $transaction = $DB->start_delegated_transaction();
        $storage->delete_area_files($context->id, 'user', 'icon');
        foreach ($files as $name => $content) {
            $file = $storage->create_file_from_string(['contextid' => $context->id, 'component' => 'user', 'filearea' => 'icon',
                'itemid' => 0, 'filepath' => '/', 'filename' => $name], $content);
            $row->picture = $name === 'f1.png' ? (int)$file->get_id() : (int)$row->picture;
        }
        $row->signature = self::signature($team, $look);
        $row->timemodified = time();
        isset($row->id) ? $DB->update_record(self::TABLE, $row) : $DB->insert_record(self::TABLE, $row);
        $DB->set_field('user', 'picture', $row->picture, ['id' => $row->userid]);
        $transaction->allow_commit();
        if ((int)$USER->id === (int)$row->userid) {
            $USER->picture = $row->picture;
        }
    }

    /** Draw an account's Sol again if his team, his artwork or what he may wear has changed since. */
    public static function refresh(int $userid): bool {
        $row = self::row($userid);
        if (!$row || !self::active($row) || $row->signature === self::signature(self::colours($row), self::look($row))) {
            return false;
        }
        self::locked($userid, static function() use ($userid): void {
            $row = self::row($userid);
            if ($row && self::active($row)) {
                self::draw($row, self::look($row));
            }
        });
        return true;
    }

    /** On each page of the signed-in person, at the cost of one small query for someone with no picture. */
    public static function keep_current(): void {
        global $DB, $USER;
        if (!isloggedin() || isguestuser() || !self::enabled() || during_initial_install()) {
            return;
        }
        try {
            // Someone who was given a Sol while signed in sees him without signing in again.
            if (empty($USER->picture) && !($USER->picture = (int)$DB->get_field('user', 'picture', ['id' => $USER->id]))) {
                return;
            }
            self::refresh((int)$USER->id);
        } catch (\Throwable $e) {
            // The page matters more than the colour of a picture.
            debugging('Sol was not drawn again: ' . $e->getMessage(), DEBUG_DEVELOPER);
        }
    }

    /** Stop using Sol: the photo from before comes back, or the initials for someone who had none. What he wore is kept. */
    public static function remove(int $userid): void {
        global $DB, $USER;
        self::locked($userid, static function() use ($DB, $USER, $userid): void {
            $row = self::row($userid);
            if (!$row || !self::active($row)) {
                return;
            }
            $context = \context_user::instance($userid);
            $storage = get_file_storage();
            $photos = self::photos($userid);
            $picture = 0;
            $transaction = $DB->start_delegated_transaction();
            $storage->delete_area_files($context->id, 'user', 'icon');
            foreach ($photos as $photo) {
                $file = $storage->create_file_from_storedfile(['contextid' => $context->id, 'component' => 'user',
                    'filearea' => 'icon', 'itemid' => 0], $photo);
                if (str_starts_with($file->get_filename(), 'f1.')) {
                    $picture = (int)$file->get_id();
                }
            }
            $storage->delete_area_files($context->id, 'local_ignite_avatar', 'photo');
            $DB->set_field('user', 'picture', $picture, ['id' => $userid]);
            $DB->set_field(self::TABLE, 'picture', 0, ['id' => $row->id]);
            $transaction->allow_commit();
            if ((int)$USER->id === $userid) {
                $USER->picture = $picture;
            }
        });
    }

    /** The files of the photo an account had before Sol. */
    private static function photos(int $userid): array {
        $context = \context_user::instance($userid, IGNORE_MISSING);
        return $context ? array_values(get_file_storage()->get_area_files($context->id, 'local_ignite_avatar', 'photo', 0, 'id', false)) : [];
    }

    /** Put the account's own photo aside before Sol takes its place. */
    private static function keep_photo(int $userid): void {
        global $DB;
        $context = \context_user::instance($userid);
        $storage = get_file_storage();
        $storage->delete_area_files($context->id, 'local_ignite_avatar', 'photo');
        if ((int)$DB->get_field('user', 'picture', ['id' => $userid]) <= 0) {
            return;
        }
        foreach ($storage->get_area_files($context->id, 'user', 'icon', 0, 'id', false) as $file) {
            $storage->create_file_from_storedfile(['contextid' => $context->id, 'component' => 'local_ignite_avatar',
                'filearea' => 'photo', 'itemid' => 0], $file);
        }
    }

    /** Accounts whose picture was drawn from something that has changed. */
    public static function redraw_all(): int {
        global $DB;
        $count = 0;
        $ids = $DB->get_fieldset_sql('SELECT a.userid FROM {local_ignite_avatar} a JOIN {user} u ON u.id = a.userid AND u.picture = a.picture
             WHERE a.picture > 0 AND u.deleted = 0');
        foreach ($ids as $userid) {
            $count += (int)self::refresh((int)$userid);
        }
        return $count;
    }

    /** Give everyone who is in a Campfire team and has no picture a Sol in their team's colours, with a hat drawn at random. */
    public static function give(): int {
        global $DB;
        $teams = self::teams();
        if (!$teams || !self::enabled() || empty(get_config('local_ignite_avatar', 'give'))) {
            return 0;
        }
        [$in, $params] = $DB->get_in_or_equal($teams, SQL_PARAMS_NAMED);
        // Someone with a row has chosen before, or has taken away what they were given.
        $ids = $DB->get_fieldset_sql("SELECT u.id FROM {local_ignite_member} m JOIN {user} u ON u.id = m.userid
             LEFT JOIN {local_ignite_avatar} a ON a.userid = u.id
             WHERE m.houseid $in AND u.picture = 0 AND u.deleted = 0 AND u.suspended = 0 AND a.id IS NULL ORDER BY u.id", $params);
        $hats = catalog::givable();
        $count = 0;
        foreach ($ids as $userid) {
            try {
                self::save((int)$userid, ['headwear' => ['id' => $hats[random_int(0, count($hats) - 1)]]], given: true);
                $count++;
            } catch (\Throwable $e) {
                // One account must not keep the others waiting.
                debugging("No Sol for account $userid: " . $e->getMessage(), DEBUG_DEVELOPER);
            }
        }
        return $count;
    }

    public static function forget(int $userid): void {
        global $DB;
        $DB->delete_records(self::TABLE, ['userid' => $userid]);
        if ($context = \context_user::instance($userid, IGNORE_MISSING)) {
            get_file_storage()->delete_area_files($context->id, 'local_ignite_avatar');
        }
    }

    public static function user_deleted(\core\event\user_deleted $event): void {
        self::forget((int)$event->objectid);
    }

    /** One change to an account's picture at a time, so two clicks cannot mix their files. */
    private static function locked(int $userid, callable $work): void {
        $lock = \core\lock\lock_config::get_lock_factory('local_ignite_avatar')->get_lock('user:' . $userid, 10);
        if (!$lock) {
            throw new \moodle_exception('busy', 'local_ignite_avatar');
        }
        try {
            $work();
        } finally {
            $lock->release();
        }
    }
}