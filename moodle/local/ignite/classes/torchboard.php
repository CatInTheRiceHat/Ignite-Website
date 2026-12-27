<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The board Ignite's challenges are pinned to. Learners see it as the Matches tab. There is nothing of its own to fill in. Every Assignment on
 * the site's front page is a challenge and every Choice there is a vote, because everyone signed in belongs to the front
 * page and only site administrators are given the links to add to it. "Restrict access" on one decides which grades it is shown to.
 */
final class torchboard {
    /** What an ordinary account needs on the front page to send in an entry, see it afterwards, and vote. */
    private const PERMISSIONS = ['mod/assign:view', 'mod/assign:submit', 'mod/assign:viewownsubmissionsummary', 'mod/choice:view', 'mod/choice:choose'];

    /** Let every signed-in account enter and vote on the front page, and nowhere else. A choice staff made stays. */
    public static function open_front_page(): void {
        $front = \context_course::instance(SITEID);
        foreach (self::PERMISSIONS as $permission) {
            assign_capability($permission, CAP_ALLOW, (int)get_config('core', 'defaultuserroleid'), $front);
        }
    }

    /** Matches on the board at a time. The arrows flip to the others. */
    private const OPEN_SHOWN = 3;
    /** Past Matches on show before the button is pressed for the rest. */
    private const PAST_SHOWN = 3;

    /** The page for whoever is signed in: only what they are allowed to open is on it. */
    public static function data(): array {
        $staff = [];
        // Site administrators only: a manager may edit the front page too, but posting a Match is for the co-founders.
        if (is_siteadmin()) {
            $staff = [['label' => get_string('torchboard_new', 'local_ignite'), 'url' => (new \moodle_url('/local/ignite/newmatch.php'))->out(false)],
                ['label' => get_string('torchboard_newvote', 'local_ignite'), 'url' => (new \moodle_url('/course/modedit.php',
                    ['add' => 'choice', 'course' => SITEID, 'section' => 0, 'return' => 0]))->out(false)]];
        }
        $facts = [];
        $crowned = $staff ? hall::crowned() : [];
        foreach (get_fast_modinfo(SITEID)->get_cms() as $cm) {
            if (in_array($cm->modname, ['assign', 'choice'], true) && $cm->visible && $cm->uservisible) {
                // Beside a Match that has ended, staff have a link to pick its winner.
                $facts[] = self::facts($cm) + ['pick' => $staff && hall::installed() ? [
                    'label' => get_string(isset($crowned[$cm->id]) ? 'hall_change' : 'hall_pick', 'local_ignite'),
                    'url' => (new \moodle_url('/local/ignite/torchbearer.php', ['id' => $cm->id]))->out(false)] : false,
                    // On one that is still open, a link to change it.
                    'edit' => $staff && $cm->modname === 'assign' ? ['label' => get_string('torchboard_edit', 'local_ignite'),
                        'url' => (new \moodle_url('/local/ignite/newmatch.php', ['id' => $cm->id]))->out(false)] : false];
            }
        }
        return self::board($facts, $staff, time()) + hall::wall();
    }

    /** One Assignment or Choice, read from Moodle: its words, picture and dates, whether this person has answered it, and the vote on it if it has ended. */
    private static function facts(\cm_info $cm): array {
        global $DB, $USER;
        $record = $DB->get_record($cm->modname, ['id' => $cm->instance], '*', MUST_EXIST);
        $words = format_module_intro($cm->modname, $record, $cm->id);
        $vote = $cm->modname === 'choice';
        $stage = $vote ? '' : ballot::stage($record, (int)$cm->id);
        return ['id' => (int)$cm->id, 'vote' => $vote,
            // The template escapes what it prints, so names and words are handed over as plain text.
            'name' => html_entity_decode(strip_tags($cm->get_formatted_name()), ENT_QUOTES),
            ...self::words($words),
            'image' => self::cover($cm), 'url' => $cm->url->out(false), 'prizes' => $vote ? [] : hall::prizes((int)$cm->id),
            'opens' => (int)($vote ? $record->timeopen : $record->allowsubmissionsfromdate),
            'closes' => (int)($vote ? $record->timeclose : ($record->duedate ?: $record->cutoffdate)),
            'stage' => $stage, 'votecloses' => $stage === 'vote' ? ballot::closes($record, (int)$cm->id) : 0,
            'voted' => in_array($stage, ['vote', 'count'], true) && isset(ballot::entries((int)$cm->id)[ballot::choice((int)$cm->id, (int)$USER->id)]),
            'done' => $vote ? $DB->record_exists('choice_answers', ['choiceid' => $cm->instance, 'userid' => $USER->id]) :
                $DB->record_exists('assign_submission', ['assignment' => $cm->instance, 'userid' => $USER->id,
                    'latest' => 1, 'status' => 'submitted'])];
    }

    /** The picture a Match is known by, the first one in its description, or nothing. */
    public static function cover(\cm_info $cm): string {
        $file = self::cover_file($cm->context->id, $cm->modname);
        return $file ? \moodle_url::make_pluginfile_url($cm->context->id, 'mod_' . $cm->modname, 'intro', null,
            $file->get_filepath(), $file->get_filename())->out(false) : '';
    }

    public static function cover_file(int $contextid, string $modname): ?\stored_file {
        foreach (get_file_storage()->get_area_files($contextid, 'mod_' . $modname, 'intro', 0, 'filename', false) as $file) {
            if ($file->is_valid_image()) {
                return $file;
            }
        }
        return null;
    }

    /** What some HTML says, on one line and without the tags. */
    public static function plain(string $html): string {
        return trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $html)), ENT_QUOTES)));
    }

    /**
     * A description as plain text for its card. What is underlined at the start of it, such as the season's theme, is handed over
     * on its own, so the card can underline it too.
     */
    public static function words(string $html): array {
        $words = shorten_text(self::plain($html), 280);
        $theme = preg_match('~<u>(.*?)</u>~isu', $html, $found) ? self::plain($found[1]) : '';
        return $theme !== '' && str_starts_with($words, $theme) ? ['theme' => $theme, 'words' => ltrim(substr($words, strlen($theme)))] :
            ['theme' => '', 'words' => $words];
    }

    /**
     * What goes where. Votes come first because they are short, then open challenges with the nearest deadline first, then
     * those still to open. A challenge past its deadline turns into the vote on its entries until first place is given, then
     * moves to Past Challenges. A vote of its own comes down once it has closed.
     */
    public static function board(array $facts, array $staff, int $now): array {
        $open = $past = [];
        foreach ($facts as $fact) {
            $ended = $fact['closes'] && $fact['closes'] <= $now;
            $soon = !$ended && $fact['opens'] > $now;
            if ($fact['vote'] && ($ended || $soon)) {
                continue;
            }
            if ($ended && !empty($fact['stage'])) {
                $open[] = self::ballot($fact);
                continue;
            }
            if ($ended) {
                $past[] = $fact + ['when' => self::text('torchboard_ended', $fact['closes'])];
                continue;
            }
            $kind = $fact['vote'] ? 'vote' : 'challenge';
            $action = $soon ? 'look' : ($fact['vote'] ? ($fact['done'] ? 'myvote' : 'vote') : ($fact['done'] ? 'myentry' : 'enter'));
            $open[] = $fact + ['kind' => get_string('torchboard_kind_' . $kind, 'local_ignite'),
                'when' => $soon ? self::text('torchboard_opens', $fact['opens']) : ($fact['closes'] ?
                    self::text($fact['vote'] ? 'torchboard_votedue' : 'torchboard_due', $fact['closes']) : get_string('torchboard_always', 'local_ignite')),
                // A vote has no prizes.
                'prize' => $fact['vote'] ? '' : get_string('torchboard_prize', 'local_ignite', (object)['least' => min($fact['prizes']), 'most' => max($fact['prizes'])]),
                'status' => $fact['done'] ? get_string($fact['vote'] ? 'torchboard_voted' : 'torchboard_entered', 'local_ignite') : '',
                'action' => get_string('torchboard_' . $action, 'local_ignite'), 'quiet' => $soon || $fact['done'],
                'order' => [$fact['vote'] ? 0 : ($soon ? 2 : 1), $soon ? $fact['opens'] : ($fact['closes'] ?: PHP_INT_MAX), $fact['id']]];
        }
        usort($open, static fn(array $a, array $b): int => $a['order'] <=> $b['order']);
        usort($past, static fn(array $a, array $b): int => $b['closes'] <=> $a['closes']);
        foreach ($open as $index => $fact) {
            $open[$index]['extra'] = $index >= self::OPEN_SHOWN;
        }
        foreach ($past as $index => $fact) {
            $past[$index]['extra'] = $index >= self::PAST_SHOWN;
        }
        return ['title' => get_string('torchboard_title', 'local_ignite'), 'lead' => get_string('torchboard_lead', 'local_ignite'),
            'staff' => $staff, 'opentitle' => get_string('torchboard_open', 'local_ignite'), 'open' => $open,
            'empty' => $open ? '' : get_string('torchboard_empty', 'local_ignite'),
            'openmore' => count($open) > self::OPEN_SHOWN, 'previous' => get_string('torchboard_previous', 'local_ignite'),
            'next' => get_string('torchboard_next', 'local_ignite'),
            // The script puts the number in place of the #.
            'pageof' => get_string('torchboard_page', 'local_ignite', (object)['page' => '#', 'pages' => (int)ceil(count($open) / self::OPEN_SHOWN)]),
            'haspast' => (bool)$past, 'pasttitle' => get_string('torchboard_past', 'local_ignite'), 'past' => $past,
            'pastmore' => count($past) > self::PAST_SHOWN, 'more' => get_string('torchboard_more', 'local_ignite'),
            'less' => get_string('torchboard_less', 'local_ignite')];
    }

    /** The card of a Match that has ended: the same card, now the vote on its entries, or saying that the vote or the winners are on their way. */
    private static function ballot(array $fact): array {
        $on = $fact['stage'] === 'vote';
        return ['vote' => true, 'kind' => get_string('torchboard_kind_vote', 'local_ignite'), 'theme' => '',
            'words' => get_string(['vote' => 'ballot_words', 'soon' => 'ballot_soonwords', 'count' => 'ballot_countwords'][$fact['stage']], 'local_ignite'),
            'when' => $on ? self::text('torchboard_votedue', $fact['votecloses']) :
                get_string($fact['stage'] === 'soon' ? 'ballot_soon' : 'ballot_counting', 'local_ignite'), 'prize' => '',
            'status' => $fact['voted'] ? get_string('torchboard_voted', 'local_ignite') : '',
            'action' => get_string($on ? ($fact['voted'] ? 'torchboard_myvote' : 'torchboard_vote') : 'torchboard_look', 'local_ignite'),
            'quiet' => !$on || $fact['voted'], 'staffpick' => $fact['pick'], 'edit' => false, 'order' => [0, $fact['closes'], $fact['id']],
            'url' => $on ? (new \moodle_url('/local/ignite/ballot.php', ['id' => $fact['id']]))->out(false) : $fact['url']] + $fact;
    }

    /**
     * Dates are in Campfire time for everyone, and say so: many accounts are on another time zone than their own.
     * A long line can only break before the "at", so the day and the hour each stay whole.
     */
    private static function text(string $id, int $time): string {
        return get_string($id, 'local_ignite', str_replace([' ', "\u{A0}at\u{A0}"], ["\u{A0}", " at\u{A0}"], self::date($time)));
    }

    public static function date(int $time): string {
        return userdate($time, get_string('torchboard_date', 'local_ignite'), campfire::TIMEZONE) . ' PT';
    }
}