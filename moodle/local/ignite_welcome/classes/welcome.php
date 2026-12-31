<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_welcome;

defined('MOODLE_INTERNAL') || die();

/** Greets a person on their first visit to Home, then shows them around it. */
final class welcome {
    /** Set once the person has finished or skipped the welcome. */
    public const DONE = 'local_ignite_welcome_done';
    /** The person's member number, kept from the first time it is shown so it never changes. */
    public const NUMBER = 'local_ignite_welcome_number';
    /** A note staff have left for this one person. It pops up on their Home, with Sol holding a stop sign, until they close it. */
    public const STOP = 'local_ignite_welcome_stop';
    /** The same kind of note, for good news: Sol waves in his tool belt instead. */
    public const NOTE = 'local_ignite_welcome_note';
    /** The names of the announcements the person has closed, one after the other. A new one gets another name, and so is shown to everyone. */
    public const NEWS = 'local_ignite_welcome_news';
    /** The announcements there are now, the newest first: the translated courses, and inviting friends. */
    private const LATEST = ['languages', 'friends'];
    /** The languages the courses are translated into, as the language menu names them (public/translate/translate.js), in its order. */
    private const LANGUAGES = ['ar' => 'العربية', 'bn' => 'বাংলা', 'es' => 'Español', 'fa' => 'فارسی', 'fil' => 'Filipino', 'fr' => 'Français',
        'hi' => 'हिन्दी', 'id' => 'Indonesia', 'ja' => '日本語', 'ne' => 'नेपाली', 'sw' => 'Kiswahili', 'ur' => 'اردو', 'zh' => '简体中文', 'am' => 'አማርኛ'];
    /** The prizes the Shop's step shows, by the names of their pictures. */
    private const PRIZES = ['notebook', 'sol-mate', 'tote'];
    /** The hats Sol's step shows him in, by their ids in the avatar plugin. Each has its picture in pix, drawn by that plugin. */
    private const HATS = ['wizard-hat', 'sleeping-cat', 'crown'];

    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $USER;
        try {
            // A note from staff comes first. The welcome can wait until they have read it.
            foreach (self::home() ? ['stop' => self::STOP, 'note' => self::NOTE] : [] as $kind => $name) {
                if (($note = trim((string)get_user_preferences($name, ''))) !== '') {
                    $hook->add_html(self::note($kind, $name, $note));
                    return;
                }
            }
            if (!self::due()) {
                $hook->add_html(self::home() ? self::news() : '');
                return;
            }
            $steps = self::steps();
            $words = [];
            foreach (['start', 'skip', 'next', 'finish', 'tour', 'inmenu'] as $key) {
                $words[$key] = get_string($key, 'local_ignite_welcome');
            }
            // Someone who has no course yet ends the tour on the course list, to pick one.
            $first = !enrol_get_my_courses('id', null, 1);
            if ($first) {
                $words['finish'] = get_string('finishfirst', 'local_ignite_welcome');
            }
            // The page script fills these in: it leaves out a step whose part of the page is not there, and plays the previews.
            $words['count'] = get_string('count', 'local_ignite_welcome', (object)['step' => '{step}', 'steps' => '{steps}']);
            $words['preview'] = get_string('preview', 'local_ignite_welcome', '{title}');
            $words['wholemonth'] = get_string('preview', 'local_ignite_welcome', get_string('wholemonth', 'local_ignite_welcome'));
            $words['boom'] = get_string('boom', 'local_ignite_welcome', '{n}');
            $words['embers'] = get_string('embers', 'local_ignite_welcome', '{n}');
            $data = [
                'hello' => get_string('hello', 'local_ignite_welcome', trim((string)$USER->firstname)),
                'number' => get_string('number', 'local_ignite_welcome', self::number()),
                'words' => $words,
                'steps' => $steps,
                'courses' => $first ? (new \moodle_url('/course/index.php'))->out(false) : '',
                'done' => self::DONE,
                'sesskey' => sesskey(),
                'service' => (new \moodle_url('/lib/ajax/service.php'))->out(false),
            ];
            // The files' own time goes in their address, so a changed script or stylesheet reaches browsers at once.
            $rev = max((int)@filemtime(dirname(__DIR__) . '/welcome.js'), (int)@filemtime(dirname(__DIR__) . '/welcome.css'));
            $base = (new \moodle_url('/local/ignite_welcome/'))->out(false);
            $hook->add_html('<link rel="stylesheet" href="' . $base . 'welcome.css?v=' . $rev . '">' .
                '<script type="application/json" id="ignite-welcome-data">' .
                json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . '</script>' .
                '<script src="' . $base . 'welcome.js?v=' . $rev . '" defer></script>');
        } catch (\Throwable $error) {
            // Home must open even when the welcome cannot.
            error_log('Ignite welcome: the welcome could not be drawn (' . get_class($error) . ').');
        }
    }

    /** The newest announcement the person has not closed yet, one a visit. Anyone can look at one again with /my/?news= and its name. */
    private static function news(): string {
        $asked = optional_param('news', '', PARAM_ALPHA);
        $closed = (string)get_user_preferences(self::NEWS, '');
        foreach (self::LATEST as $name) {
            if ($asked !== '' ? $asked === $name : !str_contains($closed, $name)) {
                $shown = $name === 'languages' ? self::languages($closed) : self::friends($closed, $asked !== '');
                if ($shown !== '') {
                    return $shown;
                }
            }
        }
        return '';
    }

    /** What is kept once the announcement $name is closed too. */
    private static function closed(string $closed, string $name): string {
        return str_contains($closed, $name) ? $closed : $closed . $name;
    }

    /** The announcement of the translated courses, for everyone. */
    private static function languages(string $closed): string {
        $text = static fn(string $key): string => s(get_string('languages_' . $key, 'local_ignite_welcome'));
        $image = (new \moodle_url('/local/ignite_welcome/pix/sol-reading.webp'))->out(false) . '?v=' . (int)@filemtime(dirname(__DIR__) . '/pix/sol-reading.webp');
        // Each language in its own writing, so that someone who reads no English still finds theirs.
        $names = [];
        foreach (self::LANGUAGES as $code => $name) {
            // The dot stays with the name before it when the line breaks.
            $names[] = '<span><bdi lang="' . $code . '">' . $name . '</bdi>' . ($code === array_key_last(self::LANGUAGES) ? '' : ' ·') . '</span>';
        }
        return self::popup('languages', self::NEWS, self::closed($closed, 'languages'), 'aria-labelledby="ignite-languages-title"',
            '<img src="' . $image . '" width="720" height="720" alt="' . $text('alt') . '"><h2 id="ignite-languages-title">' . $text('title') . '</h2><p class="iw-languages__names" dir="ltr" translate="no">'
            . implode(' ', $names) . '</p><p>' . $text('text') . '</p><p>' . $text('left') . '</p><form method="dialog"><button class="iw-go">'
            . s(get_string('stop_close', 'local_ignite_welcome')) . '</button></form>');
    }

    /** The announcement about inviting friends, for every learner while that is switched on. */
    private static function friends(string $closed, bool $asked): string {
        global $DB, $USER;
        if (!class_exists(\local_ignite\referrals::class)
                || !\local_ignite\referrals::on() || !\local_ignite\access::enabled('passport')) {
            return '';
        }
        $user = $DB->get_record('user', ['id' => $USER->id], '*', MUST_EXIST);
        $member = \local_ignite\referrals::invites($user);
        if (!$asked && !$member && !\local_ignite\referrals::eligible($user)) {
            return '';
        }
        $text = static fn(string $key, $a = null): string => s(get_string($key, 'local_ignite_welcome', $a));
        $kind = $member ? 'news_member' : 'news_noteam';
        return self::popup('news', self::NEWS, self::closed($closed, 'friends'), 'aria-labelledby="ignite-news-title"',
            '<div class="iw-news__picture"></div><h2 id="ignite-news-title">' . s(get_string('referral_card', 'local_ignite')) . '</h2><p>'
            . $text($kind, (object)['welcome' => \local_ignite\referrals::WELCOME, 'first' => \local_ignite\referrals::MILESTONES[1]]) . '</p>'
            . '<form method="dialog"><a class="iw-go" href="' . s((new \moodle_url('/local/ignite/passport.php' . ($member ? '#bring-a-friend' : '')))->out(false)) . '">'
            . $text($kind . '_go') . '</a><button class="iw-quiet">' . $text('news_close') . '</button></form>');
    }

    /** The pop-up with a note from staff. Its kind picks the picture of Sol. */
    private static function note(string $kind, string $name, string $note): string {
        $picture = 'pix/sol-' . $kind . '.webp';
        $image = (new \moodle_url('/local/ignite_welcome/' . $picture))->out(false) . '?v=' . (int)@filemtime(dirname(__DIR__) . '/' . $picture);
        return self::popup($kind, $name, '', 'aria-describedby="ignite-' . $kind . '-text"',
            '<img src="' . $image . '" width="720" height="720" alt="' . s(get_string($kind . '_alt', 'local_ignite_welcome')) . '">'
            . '<p id="ignite-' . $kind . '-text" dir="auto">' . nl2br(s($note)) . '</p>'
            . '<form method="dialog"><button class="iw-go">' . s(get_string('stop_close', 'local_ignite_welcome')) . '</button></form>');
    }

    /** A pop-up on Home. Closing it saves $value under the preference $name, so that it does not come back. */
    private static function popup(string $kind, string $name, string $value, string $label, string $inside): string {
        $base = (new \moodle_url('/local/ignite_welcome/'))->out(false);
        $rev = max(array_map(static fn(string $file): int => (int)@filemtime(dirname(__DIR__) . '/' . $file), ['stop.js', 'welcome.css']));
        return '<link rel="stylesheet" href="' . $base . 'welcome.css?v=' . $rev . '">'
            . '<dialog class="iw-pop iw-' . $kind . '" id="ignite-' . $kind . '" tabindex="-1" ' . $label . ' data-name="' . $name . '" data-value="' . $value
            . '" data-sesskey="' . s(sesskey()) . '" data-service="' . s((new \moodle_url('/lib/ajax/service.php'))->out(false)) . '">' . $inside . '</dialog>'
            . '<script src="' . $base . 'stop.js?v=' . $rev . '" defer></script>';
    }

    /** Whether this page is the person's own Home. */
    private static function home(): bool {
        global $PAGE;
        if (!isloggedin() || isguestuser()
                || !$PAGE->has_set_url() || !$PAGE->url->compare(new \moodle_url('/my/index.php'), URL_MATCH_BASE)
                || $PAGE->user_is_editing()) {
            return false;
        }
        // Staff looking at the site as someone else must not use up that person's welcome.
        return !\core\session\manager::is_loggedinas();
    }

    /** Whether this is their Home and they still have the welcome to see, or asked to see it again. */
    private static function due(): bool {
        return get_config('local_ignite_welcome', 'enabled') && self::home()
            && (optional_param('welcome', false, PARAM_BOOL) || !get_user_preferences(self::DONE));
    }

    /** The person's place in the order accounts were made. */
    public static function number(): int {
        global $CFG, $DB, $USER;
        $kept = (int)get_user_preferences(self::NUMBER, 0);
        if ($kept > 0) {
            return $kept;
        }
        $lock = \core\lock\lock_config::get_lock_factory('local_ignite_welcome')->get_lock('number', 5);
        if (!$lock) {
            throw new \RuntimeException('No lock');
        }
        try {
            // Accounts that were removed, such as spam sign-ups, and ones nobody has confirmed are not members.
            $number = max(1, $DB->count_records_select('user', 'deleted = 0 AND confirmed = 1 AND id <> :guest
                    AND (timecreated < :before OR (timecreated = :same AND id <= :me))', ['guest' => (int)$CFG->siteguest,
                'before' => (int)$USER->timecreated, 'same' => (int)$USER->timecreated, 'me' => (int)$USER->id]));
            // An earlier account confirmed or removed since then can shift the count, and no two people share a number.
            while ($DB->record_exists('user_preferences', ['name' => self::NUMBER, 'value' => (string)$number])) {
                $number++;
            }
            set_user_preference(self::NUMBER, $number);
            return $number;
        } finally {
            $lock->release();
        }
    }

    /** What the tour says about each part of Ignite that is switched on, in order. The script finds each part by its key. */
    private static function steps(): array {
        $config = get_config('local_ignite');
        $on = static fn(string $feature): bool => !empty($config->enabled) && !empty($config->$feature);
        $steps = [];
        $add = static function(string $key, string $text, $a = null) use (&$steps): void {
            $step = ['key' => $key, 'title' => get_string('step_' . $key, 'local_ignite_welcome'),
                'text' => get_string($text, 'local_ignite_welcome', $a)];
            try {
                $look = self::look($key);
            } catch (\Throwable $error) {
                // The step still makes sense without its pictures.
                error_log('Ignite welcome: the look inside ' . $key . ' could not be made (' . get_class($error) . ').');
                $look = [];
            }
            $steps[] = $step + (empty($look['items']) ? [] : ['look' => $look]);
        };
        if ($on('fuse')) {
            // A month keeps the fuse length it opened with, so the latest one kept is this month's.
            $kept = json_decode((string)($config->fusegoals ?? ''), true) ?: [];
            ksort($kept);
            $add('fuse', 'step_fuse_text', (int)(end($kept) ?: ($config->fusegoal ?? 0) ?: 300));
            $add('badge', 'step_badge_text');
        }
        $add('courses', 'step_courses_text');
        if ($on('passport')) {
            $add('campfire', 'step_campfire_text');
        }
        if ($on('torchboard')) {
            $add('matches', 'step_matches_text');
        }
        if ($on('fuse') && $on('shop')) {
            $minimum = (int)($config->shopminimum ?? 0);
            $add('shop', $minimum ? 'step_shop_text_minimum' : 'step_shop_text', $minimum);
        }
        if (class_exists(\local_ignite_avatar\avatar::class) && \local_ignite_avatar\avatar::available()) {
            $add('sol', 'step_sol_text');
        }
        return $steps;
    }

    /** What the card of a tab's step shows of the page behind the tab: up to three examples, each a picture with a name. */
    private static function look(string $key): array {
        global $OUTPUT;
        $image = static fn(string $name): string => $OUTPUT->image_url($name, 'local_ignite')->out(false);
        if ($key === 'courses') {
            return ['items' => self::courses()];
        }
        if ($key === 'campfire') {
            $items = [];
            foreach (\local_ignite\campfire::TEAMS as $code => $name) {
                $items[] = ['name' => $name, 'image' => $image('campfire/' . $code . '-flame')];
            }
            return ['items' => $items, 'back' => $image('campfire/fires'), 'logs' => $image('campfire/logs')];
        }
        if ($key === 'matches') {
            $items = [];
            foreach (\local_ignite\torchboard::data()['open'] as $match) {
                if (!$match['vote'] && count($items) < 3) {
                    // Sol stands in for a missing picture, as on the board itself.
                    $items[] = ['name' => $match['name'], 'note' => $match['prize'], 'image' => $match['image'] ?: $image('sol')];
                }
            }
            return ['items' => $items, 'icon' => $image('ember'), 'vote' => get_string('torchboard_vote', 'local_ignite')];
        }
        if ($key === 'shop') {
            $prices = \local_ignite\shop::prices();
            $items = [];
            foreach (self::PRIZES as $code) {
                if (isset($prices[$code])) {
                    $items[] = ['name' => get_string('shop_prize_' . str_replace('-', '', $code), 'local_ignite'),
                        'note' => get_string('embers', 'local_ignite_welcome', $prices[$code]), 'image' => $image('shop/' . $code)];
                }
            }
            return ['items' => $items, 'icon' => $image('ember')];
        }
        if ($key === 'sol') {
            $items = [];
            foreach (self::HATS as $hat) {
                if ($item = \local_ignite_avatar\catalog::find('headwear', $hat)) {
                    $items[] = ['name' => $item['name'], 'image' => $OUTPUT->image_url('sol-' . $hat, 'local_ignite_welcome')->out(false)];
                }
            }
            return ['items' => $items];
        }
        return [];
    }

    /** Three courses with a picture, in the catalog's order, those that take new people first. */
    private static function courses(): array {
        global $DB;
        $open = array_flip($DB->get_fieldset_select('enrol', 'courseid', "enrol = 'self' AND status = 0 AND customint6 = 1"));
        $courses = array_filter(get_courses('all', 'c.sortorder', 'c.id, c.category, c.fullname, c.visible'),
            static fn($course): bool => $course->visible && $course->id != SITEID);
        uasort($courses, static fn($a, $b): int => isset($open[$b->id]) <=> isset($open[$a->id]));
        $items = [];
        foreach ($courses as $course) {
            $image = \core_course\external\course_summary_exporter::get_course_image($course);
            if (!$image) {
                continue;
            }
            $facts = \local_ignite\course_catalog::describe([$course->id => $course])[$course->id];
            // The page prints plain text, so Moodle's HTML entities are decoded.
            $name = html_entity_decode(format_string($course->fullname, true,
                ['context' => \context_course::instance($course->id)]), ENT_QUOTES);
            $items[] = ['name' => $name, 'image' => (string)$image,
                'note' => $facts['weeks'] === '' ? $facts['topic'] : get_string('weeks', 'local_ignite_welcome', $facts['weeks'])];
            if (count($items) === 3) {
                break;
            }
        }
        return $items;
    }
}
