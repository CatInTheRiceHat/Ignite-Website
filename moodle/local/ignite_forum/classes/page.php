<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum;

defined('MOODLE_INTERNAL') || die();

/** The forum's two pages, the board itself and the staff page, and its tab in the bar at the top. */
final class page {
    /** Words the page script shows, kept in the language file under these names with a ui_ prefix. */
    public const TEXT = ['start', 'title_label', 'title_hint', 'words_label', 'words_hint', 'post', 'pin', 'checked', 'reply_label', 'reply_post',
        'cancel', 'upvote', 'sort', 'sort_new', 'sort_top', 'teams', 'everyone', 'prompt', 'answer', 'replies_none', 'replies_one', 'replies_many',
        'readmore', 'readless', 'more', 'empty', 'empty_team', 'edit', 'save', 'edited', 'saved', 'delete', 'delete_ask', 'delete_reply_ask', 'delete_yes', 'delete_no',
        'deleted', 'report', 'report_ask', 'report_unkind', 'report_private', 'report_unsafe', 'report_photo', 'report_send', 'reported', 'reported_photo',
        'held', 'held_staff', 'hidden', 'hidden_staff', 'review', 'review_staff', 'desk', 'approved', 'left', 'dopin', 'unpin', 'linked', 'join',
        'error_empty', 'error_notitle', 'error_toolong', 'error_limited', 'error_gone', 'error_locked', 'error_paused', 'error_team', 'error_failed', 'error_choose'];

    /** A tab among Ignite's own, for the people who may come in. */
    public static function tab(\core\hook\navigation\primary_extend $hook): void {
        try {
            if (!board::can_enter() || !\local_ignite\navigation::items()) {
                return;
            }
            $view = $hook->primaryview;
            $view->add_node(\navigation_node::create(get_string('title', 'local_ignite_forum'), new \moodle_url('/local/ignite_forum/index.php'),
                \navigation_node::TYPE_CUSTOM, null, 'local_ignite_forum'), $view->get('local_ignite_shop') ? 'local_ignite_shop' : null);
        } catch (\Throwable $error) {
            // Every page draws this bar, so a page must open even when the tab cannot.
            error_log('Ignite forum: the tab could not be drawn (' . get_class($error) . ').');
        }
    }

    /** What both pages tell Moodle about themselves. */
    public static function open(string $path, string $title): void {
        global $PAGE;
        $PAGE->set_context(\context_system::instance());
        $PAGE->set_url($path);
        $PAGE->set_pagelayout('standard');
        $PAGE->add_body_class('ignite-forum-page');
        $PAGE->set_title($title);
        $PAGE->set_heading($title);
        $PAGE->requires->css(new \moodle_url('/local/ignite_forum/forum.css', ['rev' => (int)@filemtime(dirname(__DIR__) . '/forum.css')]));
    }

    private static function frame(string $inner): string {
        return '<div class="ignite-forum"><div class="ignite-forum__inner">' . $inner . '</div></div>';
    }

    private static function text(string $key, $a = null): string {
        return s(get_string($key, 'local_ignite_forum', $a));
    }

    /** What the page script starts from. */
    public static function data(int $linked = 0): array {
        global $OUTPUT, $USER;
        $text = [];
        foreach (self::TEXT as $key) {
            $text[$key] = get_string('ui_' . $key, 'local_ignite_forum');
        }
        $standing = board::standing();
        $paused = $standing === 'paused' ? guard::paused((int)$USER->id) : '';
        $teams = [];
        foreach (board::teams() as $code => $team) {
            $teams[] = ['code' => $code, 'name' => $team['name'], 'flame' => $team['flame']];
        }
        return [
            'sesskey' => sesskey(),
            'service' => (new \moodle_url('/lib/ajax/service.php'))->out(false),
            'standing' => $standing,
            'why' => $standing === '' ? '' : get_string('standing_' . $standing . ($paused === '' ? '' : '_' . $paused), 'local_ignite_forum'),
            'joinurl' => (new \moodle_url('/local/ignite/passport.php'))->out(false),
            'staff' => board::staff(),
            'desk' => board::staff() ? (new \moodle_url('/local/ignite_forum/desk.php'))->out(false) : '',
            'maxtitle' => board::TITLE,
            'max' => board::MAX,
            'now' => time(),
            'me' => ['picture' => (int)$USER->picture > 0 && empty(guard::member((int)$USER->id)->nophoto) ? board::picture($USER) : '',
                'initials' => \core_user::get_initials($USER)],
            'teams' => $teams,
            'sol' => $OUTPUT->image_url('sol', 'local_ignite')->out(false),
            'prompt' => board::prompt(),
            'linked' => $linked ? board::linked($linked) : null,
            'first' => board::load(),
            'text' => $text,
        ];
    }

    /** The forum, or a short word to someone it is not for. */
    public static function board(int $linked = 0): string {
        if (!board::can_enter()) {
            return self::frame('<header class="ignite-forum__head"><h1>' . self::text('title') . '</h1></header>'
                . '<div class="ignite-forum__card ignite-forum__door"><h2>' . self::text('door_title') . '</h2><p>' . self::text('door_words') . '</p>'
                . '<a class="ignite-forum__go" href="' . s((new \moodle_url('/my/'))->out(false)) . '">' . self::text('door_home') . '</a></div>');
        }
        $waiting = board::staff() ? count(guard::waiting()) : 0;
        $rev = (int)@filemtime(dirname(__DIR__) . '/forum.js');
        $flags = JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE;
        return self::frame('<header class="ignite-forum__head"><div><h1>' . self::text('title') . '</h1><p>' . self::text('lead') . '</p></div>'
            . (board::staff() ? '<a class="ignite-forum__desk" href="' . s((new \moodle_url('/local/ignite_forum/desk.php'))->out(false)) . '">'
                . self::text('desk_link', $waiting) . '</a>' : '') . '</header>'
            . '<div id="ignite-forum"></div>')
            . '<script type="application/json" id="ignite-forum-data">' . json_encode(self::data($linked), $flags) . '</script>'
            . '<script src="' . s((new \moodle_url('/local/ignite_forum/forum.js', ['v' => $rev]))->out(false)) . '" defer></script>';
    }

    /** One button on the staff page, which is a small form of its own. */
    private static function button(string $act, int $id, string $label, bool $main = false): string {
        return '<form method="post" action="' . s((new \moodle_url('/local/ignite_forum/desk.php'))->out(false)) . '">'
            . '<input type="hidden" name="sesskey" value="' . s(sesskey()) . '"><input type="hidden" name="act" value="' . $act . '">'
            . '<input type="hidden" name="id" value="' . $id . '">'
            . '<button type="submit" class="ignite-forum__go' . ($main ? '' : ' ignite-forum__go--quiet') . '">' . $label . '</button></form>';
    }

    /** The words of a post as an adult reads them, with the post it answers. */
    private static function words(?\stdClass $post, ?\stdClass $parent): string {
        if (!$post || $post->state === 'deleted') {
            return '<p class="ignite-forum__gone">' . self::text('desk_gone') . '</p>';
        }
        return ($parent ? '<p class="ignite-forum__soft">' . self::text('desk_replyto', (string)($parent->title ?? '')) . '</p>' : '')
            . ((string)$post->title === '' ? '' : '<h3 dir="auto">' . s($post->title) . '</h3>')
            . ((string)$post->content === '' ? '' : '<p class="ignite-forum__words" dir="auto">' . s($post->content) . '</p>');
    }

    /** What waits for an adult, what Sol sent back, and what is switched off for whom. */
    public static function desk(): string {
        global $DB, $USER;
        $flags = guard::waiting();
        $sentback = guard::sentback();
        $members = guard::members();
        $postids = array_unique(array_merge(array_map(static fn($flag): int => (int)$flag->postid, $flags), array_map(static fn($post): int => (int)$post->id, $sentback)));
        $posts = $postids ? $DB->get_records_list('local_ignite_forum', 'id', array_values($postids)) : [];
        $parentids = array_unique(array_filter(array_map(static fn($post): int => (int)$post->parent, $posts)));
        $parents = $parentids ? $DB->get_records_list('local_ignite_forum', 'id', array_values($parentids)) : [];
        $userids = array_values(array_unique(array_filter(array_merge(array_map(static fn($flag): int => (int)$flag->userid, $flags),
            array_map(static fn($flag): int => (int)$flag->byid, $flags), array_map(static fn($post): int => (int)$post->userid, $sentback),
            array_map(static fn($row): int => (int)$row->userid, $members)))));
        $users = $userids ? $DB->get_records_list('user', 'id', $userids, '', implode(', ', \core_user\fields::get_picture_fields())) : [];
        $teams = board::teams();
        $teamof = $userids ? board::team_of($userids) : [];
        $name = static fn(int $id): string => isset($users[$id]) ? fullname($users[$id]) : get_string('someone', 'local_ignite_forum');
        $who = static function (int $id) use ($name, $teams, $teamof): string {
            $about = array_filter([$teams[$teamof[$id] ?? '']['name'] ?? '', board::grade($id)]);
            return '<p class="ignite-forum__who"><a href="' . s((new \moodle_url('/user/profile.php', ['id' => $id]))->out(false)) . '">' . s($name($id)) . '</a>'
                . ($about ? ' <span class="ignite-forum__soft">' . s(implode(' · ', $about)) . '</span>' : '') . '</p>';
        };
        $when = static fn(int $time): string => '<span class="ignite-forum__soft">' . s(userdate($time, get_string('strftimedatetimeshort', 'langconfig'))) . '</span>';
        $html = '<header class="ignite-forum__head"><div><h1>' . self::text('desk_title') . '</h1><p>' . self::text('desk_lead') . '</p></div>'
            . '<a class="ignite-forum__desk" href="' . s((new \moodle_url('/local/ignite_forum/index.php'))->out(false)) . '">' . self::text('desk_back') . '</a></header>';
        if (guard::locked()) {
            $html .= '<p class="ignite-forum__card ignite-forum__banner"><strong>' . self::text('desk_locked') . '</strong></p>';
        }
        $html .= '<section aria-labelledby="ignite-forum-waiting"><h2 id="ignite-forum-waiting">' . self::text('desk_waiting') . '</h2>';
        foreach ($flags as $flag) {
            $post = $posts[$flag->postid] ?? null;
            $userid = (int)$flag->userid;
            $byid = (int)$flag->byid;
            $buttons = '';
            if ($userid === (int)$USER->id) {
                $buttons = '<p class="ignite-forum__soft">' . self::text('notyourown') . '</p>';
            } else if (in_array($flag->kind, ['urgent', 'serious', 'unsure', 'report'], true)) {
                $show = static fn(bool $main): string => self::button('show', (int)$flag->postid, self::text('act_show'), $main);
                $keep = static fn(bool $main): string => self::button('keep', (int)$flag->postid, self::text('act_keep'), $main);
                // For the two kinds that may put someone at risk, keeping the post hidden is the button that stands out.
                $buttons = in_array($flag->kind, guard::CLOCK, true) ? $keep(true) . $show(false) : $show(true) . $keep(false);
            } else if ($flag->kind === 'strikes') {
                $buttons = self::button('unpause', $userid, self::text('act_unpause'), true) . self::button('done', (int)$flag->id, self::text('act_staypaused'));
            } else if ($flag->kind === 'photo') {
                $buttons = self::button('photook', $userid, self::text('act_photook'), true) . self::button('photooff', $userid, self::text('act_photooff'));
            } else {
                $buttons = self::button('done', (int)$flag->id, self::text('act_done'), true);
            }
            if ($byid && $userid !== (int)$USER->id && $byid !== (int)$USER->id && !(int)(guard::member($byid)->noreport ?? 0)) {
                $buttons .= self::button('reportoff', $byid, self::text('act_reportoff', $name($byid)));
            }
            $photo = $flag->kind === 'photo' && isset($users[$userid]) && (int)$users[$userid]->picture > 0
                ? '<img class="ignite-forum__photo" src="' . s(board::picture($users[$userid])) . '" alt="" width="100" height="100">' : '';
            $html .= '<article class="ignite-forum__card"><p class="ignite-forum__tags"><strong' . (in_array($flag->kind, guard::CLOCK, true) ? ' class="ignite-forum__hot"' : '') . '>'
                . self::text('kind_' . $flag->kind) . '</strong> ' . $when((int)$flag->timecreated) . '</p>' . $who($userid) . $photo
                . self::words($post, $post && $post->parent ? ($parents[$post->parent] ?? null) : null)
                . ($byid ? '<p class="ignite-forum__told"><b>' . self::text('desk_reported', $name($byid)) . '</b> ' . s((string)$flag->note) . '</p>'
                    : ((string)$flag->note === '' ? '' : '<p class="ignite-forum__told"><b>' . self::text($flag->kind === 'unsure' ? 'desk_why' : 'desk_told') . '</b> ' . nl2br(s((string)$flag->note)) . '</p>'))
                . '<div class="ignite-forum__buttons">' . $buttons . '</div></article>';
        }
        $html .= $flags ? '' : '<p class="ignite-forum__card">' . self::text('desk_none') . '</p>';
        $html .= '</section>';
        if ($sentback) {
            $html .= '<section aria-labelledby="ignite-forum-sentback"><h2 id="ignite-forum-sentback">' . self::text('desk_sentback') . '</h2>';
            foreach ($sentback as $post) {
                $html .= '<article class="ignite-forum__card"><p class="ignite-forum__tags">' . $when((int)$post->timemodified) . '</p>' . $who((int)$post->userid)
                    . self::words($post, $post->parent ? ($parents[$post->parent] ?? null) : null)
                    . ((string)$post->reason === '' ? '' : '<p class="ignite-forum__told"><b>' . self::text('desk_told') . '</b> ' . nl2br(s((string)$post->reason)) . '</p>')
                    . ((int)$post->userid === (int)$USER->id ? '' : '<div class="ignite-forum__buttons">' . self::button('show', (int)$post->id, self::text('act_show')) . '</div>') . '</article>';
            }
            $html .= '</section>';
        }
        if ($members) {
            $html .= '<section aria-labelledby="ignite-forum-off"><h2 id="ignite-forum-off">' . self::text('desk_off') . '</h2>';
            foreach ($members as $row) {
                $id = (int)$row->userid;
                $lines = '';
                $buttons = '';
                foreach ([['paused', $row->paused !== 'no', 'unpause'], ['noreport', (int)$row->noreport, 'reporton'], ['nophoto', (int)$row->nophoto, 'photook']] as [$what, $on, $act]) {
                    if ($on) {
                        $lines .= '<li>' . self::text('off_' . $what) . '</li>';
                        $buttons .= $id === (int)$USER->id ? '' : self::button($act, $id, self::text('act_' . $act));
                    }
                }
                $html .= '<article class="ignite-forum__card">' . $who($id) . '<ul>' . $lines . '</ul><div class="ignite-forum__buttons">' . $buttons . '</div></article>';
            }
            $html .= '</section>';
        }
        return self::frame($html);
    }
}
