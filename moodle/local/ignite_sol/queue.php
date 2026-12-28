<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Needs a Person: the work, comments and posts that Sol has checked, on one card for each student, with what waits for a person first.
require_once(__DIR__ . '/../../config.php');

require_login();
$system = context_system::instance();
require_capability('local/ignite_sol:viewlogs', $system);
$canmanage = has_capability('local/ignite_sol:manage', $system);

$id = optional_param('id', 0, PARAM_INT);
$show = optional_param('show', '', PARAM_ALPHA);
$page = max(0, optional_param('page', 0, PARAM_INT));
$perpage = 25; // Students, who each have one card.
$name = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
$waiting = \local_ignite_sol\work::waiting();
if ($show === '' && !$id) {
    // Opened without a choice, as from a notice: the first list that has something in it.
    $show = 'assignments';
    foreach (['assignments', 'ai', 'comments', 'aboutai'] as $list) {
        if ($waiting[$list]) {
            $show = $list;
            break;
        }
    }
}
$url = new moodle_url('/local/ignite_sol/queue.php', array_filter(['id' => $id, 'show' => $show]));
$title = $name($id ? 'queue' : (['aboutai' => 'queue_aboutai', 'all' => 'panel_all'][$show] ?? 'queue'));

$PAGE->set_context($system);
$PAGE->set_url($url);
$PAGE->set_pagelayout('report');
$PAGE->set_title($title);
$PAGE->set_heading($title);
$PAGE->requires->css(new moodle_url('/local/ignite_sol/queue.css', ['v' => filemtime(__DIR__ . '/queue.css')]));

$action = optional_param('action', '', PARAM_ALPHA);
if ($action !== '' && data_submitted() && confirm_sesskey()) {
    require_capability('local/ignite_sol:manage', $system);
    $work = $DB->get_record('local_ignite_sol_work', ['id' => required_param('item', PARAM_INT)], '*', MUST_EXIST);
    if ($action === 'again') {
        \local_ignite_sol\work::again($work);
    } else if (in_array($action, ['show', 'keep'], true)) {
        \local_ignite_sol\work::decide($work, $action === 'show');
    } else if (in_array($action, ['back', 'fine'], true)) {
        // Work held as proof of AI: back to the student with a note, or on to a normal check.
        if (!($action === 'back' ? \local_ignite_sol\proof::send_back($work) : \local_ignite_sol\proof::fine($work))) {
            redirect($url, $name('queue_changed'), null, \core\output\notification::NOTIFY_WARNING);
        }
    }
    redirect($url, $name('queue_saved'), null, \core\output\notification::NOTIFY_SUCCESS);
}

echo $OUTPUT->header();
$campfire = class_exists(\local_ignite_forum\guard::class) && has_capability('local/ignite_forum:manage', $system);
$tabs = '';
foreach (['assignments' => 'tab_assignments', 'ai' => 'queue_ai', 'comments' => 'tab_comments', 'campfire' => 'tab_campfire', 'aboutai' => 'queue_aboutai',
        'all' => 'queue_all', 'chats' => 'logs'] as $key => $label) {
    if ($key === 'campfire' && !$campfire) {
        continue;
    }
    // Campfire posts and Sol's chats have pages of their own.
    $other = ['campfire' => '/local/ignite_forum/desk.php', 'chats' => '/local/ignite_sol/logs.php'][$key] ?? '';
    $count = $key === 'campfire' ? count(\local_ignite_forum\guard::waiting()) : ($waiting[$key] ?? 0);
    $tabs .= html_writer::tag('li', html_writer::link($other ? new moodle_url($other) : new moodle_url('/local/ignite_sol/queue.php', ['show' => $key]),
        $name($label) . ($count ? " ($count)" : ''), $show === $key && !$id ? ['aria-current' => 'page'] : []));
}
echo html_writer::tag('ul', $tabs, ['class' => 'ignite-sq__tabs']);
if (!$id) {
    echo html_writer::tag('p', $name('intro_' . (in_array($show, ['assignments', 'ai', 'comments', 'aboutai', 'all'], true) ? $show : 'attention')),
        ['class' => 'ignite-sq__intro']);
}

$where = $id ? 'w.id = :id' : ($show === 'all' ? \local_ignite_sol\work::everything()
    // This list is for gathering, so it keeps what has been dealt with.
    : ($show === 'aboutai' ? "w.note = 'aboutai'" : \local_ignite_sol\work::attention($show)));
$params = $id ? ['id' => $id] : [];
$from = "FROM {local_ignite_sol_work} w LEFT JOIN {user} u ON u.id = w.userid LEFT JOIN {course} c ON c.id = w.courseid
    LEFT JOIN {assign_submission} s ON s.id = w.itemid AND w.kind = 'assign' WHERE ($where)";
$total = $DB->count_records_sql("SELECT COUNT(DISTINCT w.userid) $from", $params);
$names = \core_user\fields::for_name()->get_sql('u', false, '', '', false)->selects;
// What waits is read from the longest wait on. The two lists that keep everything start with the newest.
[$order, $first] = in_array($show, ['aboutai', 'all'], true) ? ['w.timemodified DESC, w.id DESC', 'MAX(w.timemodified) DESC']
    : ['COALESCE(s.timemodified, w.timecreated), w.id', 'MIN(COALESCE(s.timemodified, w.timecreated))'];
$cards = array_fill_keys(array_keys($DB->get_records_sql("SELECT w.userid, COUNT(1) AS items $from GROUP BY w.userid ORDER BY $first, w.userid",
    $params, $page * $perpage, $perpage)), '');
$rows = [];
if ($cards) {
    [$insql, $inparams] = $DB->get_in_or_equal(array_keys($cards), SQL_PARAMS_NAMED, 'student');
    $rows = $DB->get_records_sql("SELECT w.*, $names, c.fullname AS coursename, s.timemodified AS handed $from AND w.userid $insql ORDER BY $order",
        $params + $inparams);
}

if (!$rows) {
    echo $OUTPUT->notification($name('queue_none'), 'info', false);
}
$button = static function (int $item, string $action, string $label, bool $main = false, string $sure = '') use ($url): string {
    return html_writer::tag('form', html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()])
        . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'item', 'value' => $item])
        . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'action', 'value' => $action])
        . html_writer::tag('button', $label, ['type' => 'submit', 'class' => $main ? 'btn btn-primary' : 'ignite-sq__quiet']),
        ['method' => 'post', 'action' => $url->out(false)]
            + ($sure === '' ? [] : ['onsubmit' => 'return confirm(' . json_encode($sure) . ')']));
};
$modinfo = [];
foreach ($rows as $row) {
    $student = $row->firstname === null ? $name('logs_gone')
        : html_writer::link(new moodle_url('/user/profile.php', ['id' => $row->userid]), s(fullname($row)));
    $where = $row->coursename === null ? $name('logs_gone') : format_string($row->coursename, true, ['context' => $system]);
    // Sol's check of a comment and its answer to it are one thing here.
    $what = $row->kind === 'assign' ? '' : $name('kind_' . ($row->kind === 'answer' ? 'comment' : $row->kind));
    $words = $open = $hidden = '';
    if ($row->kind === 'spark') {
        // The high school forum's own page is where an adult settles its posts.
        $open = new moodle_url('/local/ignite_forum/index.php', ['post' => $row->itemid]);
    } else if ($row->coursename !== null) {
        try {
            $modinfo[$row->courseid] ??= get_fast_modinfo($row->courseid);
            $cm = $modinfo[$row->courseid]->get_cm($row->cmid);
            $what .= ($what === '' ? '' : ' · ') . format_string($cm->name);
            if ($row->kind === 'assign') {
                $open = new moodle_url('/mod/assign/view.php', ['id' => $row->cmid, 'action' => 'grader', 'userid' => $row->userid]);
            } else if (in_array($row->kind, ['comment', 'answer'], true)) {
                // A comment is short, so its words are here to be read without opening the lesson.
                if ($comment = $DB->get_record('local_ignite_comments', ['id' => $row->itemid], 'id, content, state')) {
                    $words = (string)$comment->content;
                    $open = new moodle_url('/mod/' . $cm->modname . '/view.php', ['id' => $row->cmid], 'ignite-comments');
                    $hidden = $comment->state !== 'visible';
                }
            } else if ($post = $DB->get_record('forum_posts', ['id' => $row->itemid], 'id, discussion, parent, userid, privatereplyto')) {
                $discussion = $DB->get_record('forum_discussions', ['id' => $post->discussion], 'id, timestart', MUST_EXIST);
                $open = new moodle_url('/mod/forum/discuss.php', ['d' => $post->discussion], 'p' . $post->id);
                $hidden = \local_ignite_sol\moderation::held($post, $discussion);
            }
        } catch (\Throwable $error) {
            // The activity has been deleted since.
            $open = '';
        }
    }

    // Why it is here, in a sentence.
    $proof = $row->state === 'review' && $row->note === \local_ignite_sol\proof::NOTE;
    if ($row->state === 'review' && $row->note !== '') {
        $why = $row->note === \local_ignite_sol\work::ASKED ? $name('why_asked') : ucfirst($name('note_' . $row->note)) . '.';
    } else {
        $why = $row->state === 'done' && $row->verdict !== '' ? $name('verdict_' . $row->verdict)
            : ($row->state === 'done' && $row->note !== '' ? $name('note_' . $row->note) : $name('state_' . $row->state));
        $why .= $row->decidedby ? ' · ' . $name('queue_person') : '';
    }
    $why = s($why);
    // The card of an answer also stands for the worry Sol flagged when it checked the comment.
    $concern = $row->concern === 'none' ? (\local_ignite_sol\work::shared($row)->concern ?? 'none') : $row->concern;
    if ($concern !== 'none') {
        $why .= ' ' . html_writer::span($name('concern_' . $concern),
            'badge ' . ($concern === 'urgent' ? 'bg-danger text-white' : 'bg-warning text-dark'));
    }
    if ($hidden) {
        $why .= ' ' . html_writer::span($name('queue_hidden'), 'badge bg-warning text-dark');
    }

    // The one thing to do is a button, and the rest are links under it.
    $link = static fn(string $key, bool $main): string => $open === '' ? ''
        : html_writer::link($open, $name($key), ['class' => $main ? 'btn btn-primary' : 'ignite-sq__quiet']);
    $opens = ['assign' => 'act_open_work', 'comment' => 'act_open_comment', 'answer' => 'act_open_comment'][$row->kind] ?? 'act_open_post';
    $item = (int)$row->id;
    $todo = $canmanage && $row->state !== 'queued';
    if ($todo && $proof) {
        $actions = $button($item, 'back', $name('act_back'), true, $name('act_back_sure')) . $button($item, 'fine', $name('act_fine')) . $link($opens, false);
    } else if ($todo && in_array($row->kind, ['forum', 'comment'], true) && $row->verdict !== 'approve') {
        $actions = $button($item, 'show', $name('act_show'), true) . $button($item, 'keep', $name('act_keep')) . $link($opens, false)
            . ($row->state === 'review' ? $button($item, 'again', $name('act_again')) : '');
    } else {
        $review = $row->state === 'review';
        $actions = $link($review && $row->kind === 'assign' ? 'act_grade' : $opens, $review)
            . ($todo && $review ? $button($item, 'again', $name('act_again')) : '')
            . ($todo && $row->kind !== 'spark' && ($review || (!$row->decidedby && $row->concern !== 'none')) ? $button($item, 'keep', $name('act_done')) : '');
    }

    $when = userdate((int)($row->handed ?: $row->timecreated), $name('queue_when'));
    $told = trim((string)$row->feedback);
    if ($cards[$row->userid] === '') {
        $cards[$row->userid] = html_writer::tag('h3', $student);
    }
    $cards[$row->userid] .= html_writer::div(html_writer::div(
        html_writer::div(html_writer::tag('p', $what, ['class' => 'ignite-sq__what'])
            . html_writer::tag('p', $where . ' · ' . $name($row->kind === 'assign' ? 'queue_handed' : 'queue_wrote', $when))
            . ($words === '' ? '' : html_writer::tag('blockquote', nl2br(s($words)), ['dir' => 'auto']))
            . html_writer::tag('p', $why, ['class' => 'ignite-sq__why'])
            . ($proof ? \local_ignite_sol\proof::html(\local_ignite_sol\proof::kept($row->feedback)) : ''), 'ignite-sq__about')
        . html_writer::div($actions, 'ignite-sq__do'), 'ignite-sq__top')
        . ($proof || $told === '' ? '' : html_writer::tag('details', html_writer::tag('summary', $name('queue_told'))
            . html_writer::div(nl2br(s($told)), '', ['dir' => 'auto']))), 'ignite-sq__item');
}
foreach ($cards as $card) {
    echo html_writer::tag('article', $card, ['class' => 'ignite-sq__card']);
}
echo $OUTPUT->paging_bar($total, $page, $perpage, $url);
echo $OUTPUT->footer();