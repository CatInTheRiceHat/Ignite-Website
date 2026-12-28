<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Staff view of the work and forum posts Sol has checked, with what still needs a person.
require_once(__DIR__ . '/../../config.php');

require_login();
$system = context_system::instance();
require_capability('local/ignite_sol:viewlogs', $system);
$canmanage = has_capability('local/ignite_sol:manage', $system);

$id = optional_param('id', 0, PARAM_INT);
$show = optional_param('show', 'attention', PARAM_ALPHA);
$page = max(0, optional_param('page', 0, PARAM_INT));
$perpage = 50;
$name = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
$url = new moodle_url('/local/ignite_sol/queue.php', array_filter(['id' => $id, 'show' => $show === 'attention' ? '' : $show]));

$PAGE->set_context($system);
$PAGE->set_url($url);
$PAGE->set_pagelayout('report');
$PAGE->set_title($name('queue'));
$PAGE->set_heading($name('queue'));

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
echo html_writer::tag('p', $name($show === 'aboutai' && !$id ? 'queue_aboutai_intro' : 'queue_intro'));
$tabs = [];
$waiting = \local_ignite_sol\work::waiting();
foreach (['attention' => array_sum($waiting), 'aboutai' => $waiting['aboutai'], 'comments' => $waiting['comments'], 'assignments' => $waiting['assignments'],
        'ai' => $waiting['ai'], 'all' => 0] as $key => $count) {
    $label = $name('queue_' . $key) . ($count ? " ($count)" : '');
    $tabs[] = $show === $key && !$id ? html_writer::tag('strong', $label)
        : html_writer::link(new moodle_url('/local/ignite_sol/queue.php', ['show' => $key]), $label);
}
$tabs[] = html_writer::link(new moodle_url('/local/ignite_sol/logs.php'), $name('logs'));
echo html_writer::tag('p', implode(' · ', $tabs));

$where = $id ? 'w.id = :id' : ($show === 'all' ? '1 = 1'
    // This list is for gathering, so it keeps what has been dealt with.
    : ($show === 'aboutai' ? "w.note = 'aboutai'" : \local_ignite_sol\work::attention($show)));
$params = $id ? ['id' => $id] : [];
$from = "FROM {local_ignite_sol_work} w LEFT JOIN {user} u ON u.id = w.userid LEFT JOIN {course} c ON c.id = w.courseid WHERE $where";
$total = $DB->count_records_sql("SELECT COUNT(1) $from", $params);
$names = \core_user\fields::for_name()->get_sql('u', false, '', '', false)->selects;
$rows = $DB->get_records_sql("SELECT w.*, $names, c.fullname AS coursename $from ORDER BY w.timemodified DESC, w.id DESC",
    $params, $page * $perpage, $perpage);

if (!$rows) {
    echo $OUTPUT->notification($name('queue_none'), 'info');
} else {
    $button = static function (int $item, string $action, string $label, string $class, string $sure = '') use ($url): string {
        return html_writer::tag('form', html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()])
            . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'item', 'value' => $item])
            . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'action', 'value' => $action])
            . html_writer::tag('button', $label, ['type' => 'submit', 'class' => 'btn btn-sm mb-1 ' . $class]),
            ['method' => 'post', 'action' => $url->out(false), 'class' => 'd-inline']
                + ($sure === '' ? [] : ['onsubmit' => 'return confirm(' . json_encode($sure) . ')']));
    };
    $modinfo = [];
    $table = new html_table();
    $table->head = [$name('logs_time'), $name('logs_student'), $name('logs_where'), $name('queue_result'), $name('queue_told'),
        $name('queue_actions')];
    foreach ($rows as $row) {
        $student = $row->firstname === null ? $name('logs_gone')
            : html_writer::link(new moodle_url('/user/profile.php', ['id' => $row->userid]), s(fullname($row)));
        $place = html_writer::tag('strong', $name('kind_' . $row->kind)) . html_writer::empty_tag('br')
            . ($row->coursename === null ? $name('logs_gone') : format_string($row->coursename, true, ['context' => $system]));
        $open = '';
        if ($row->kind === 'spark') {
            // The high school forum's own page is where an adult settles its posts.
            $open = html_writer::link(new moodle_url('/local/ignite_forum/index.php', ['post' => $row->itemid]), $name('act_open_post'));
        } else if ($row->coursename !== null) {
            try {
                $modinfo[$row->courseid] ??= get_fast_modinfo($row->courseid);
                $cm = $modinfo[$row->courseid]->get_cm($row->cmid);
                $place .= html_writer::empty_tag('br') . format_string($cm->name);
                if ($row->kind === 'assign') {
                    $open = html_writer::link(new moodle_url('/mod/assign/view.php',
                        ['id' => $row->cmid, 'action' => 'grader', 'userid' => $row->userid]), $name('act_open_work'));
                } else if (in_array($row->kind, ['comment', 'answer'], true)) {
                    // A comment is short, so its words are here to be read without opening the lesson.
                    if ($comment = $DB->get_record('local_ignite_comments', ['id' => $row->itemid], 'id, content, state')) {
                        $place .= html_writer::div(nl2br(s((string)$comment->content)), 'small mt-1', ['dir' => 'auto']);
                        $open = html_writer::link(new moodle_url('/mod/' . $cm->modname . '/view.php', ['id' => $row->cmid],
                            'ignite-comments'), $name('act_open_comment'));
                        if ($comment->state !== 'visible') {
                            $open .= ' ' . html_writer::span($name('queue_hidden'), 'badge bg-warning text-dark');
                        }
                    }
                } else if ($post = $DB->get_record('forum_posts', ['id' => $row->itemid], 'id, discussion, parent, userid, privatereplyto')) {
                    $discussion = $DB->get_record('forum_discussions', ['id' => $post->discussion], 'id, timestart', MUST_EXIST);
                    $open = html_writer::link(new moodle_url('/mod/forum/discuss.php', ['d' => $post->discussion], 'p' . $post->id),
                        $name('act_open_post'));
                    if (\local_ignite_sol\moderation::held($post, $discussion)) {
                        $open .= ' ' . html_writer::span($name('queue_hidden'), 'badge bg-warning text-dark');
                    }
                }
            } catch (\Throwable $error) {
                // The activity has been deleted since.
                $open = '';
            }
        }
        $result = $row->state === 'done' && $row->verdict !== '' ? $name('verdict_' . $row->verdict) : $name('state_' . $row->state);
        if ($row->state === 'done' && $row->verdict === '' && $row->note !== '') {
            $result = $name('note_' . $row->note);
        } else if ($row->state === 'review') {
            $result = html_writer::span($name('state_review'), 'badge bg-danger text-white') . ' ' . $name('note_' . $row->note);
        }
        $proof = $row->state === 'review' && $row->note === \local_ignite_sol\proof::NOTE;
        if ($proof) {
            $result .= html_writer::div(\local_ignite_sol\proof::html(\local_ignite_sol\proof::kept($row->feedback)), 'mt-2');
        }
        if ($row->concern !== 'none') {
            $result .= ' ' . html_writer::span($name('concern_' . $row->concern),
                'badge ' . ($row->concern === 'urgent' ? 'bg-danger text-white' : 'bg-warning text-dark'));
        }
        if ($row->decidedby) {
            $result .= html_writer::div($name('queue_person'), 'small text-muted');
        }
        $actions = $open === '' ? '' : html_writer::div($open, 'mb-1');
        if ($canmanage && $row->state !== 'queued') {
            if ($proof) {
                $actions .= $button((int)$row->id, 'back', $name('act_back'), 'btn-primary', $name('act_back_sure')) . ' '
                    . $button((int)$row->id, 'fine', $name('act_fine'), 'btn-secondary');
            } else if (in_array($row->kind, ['forum', 'comment'], true) && $row->verdict !== 'approve') {
                $actions .= $button((int)$row->id, 'show', $name('act_show'), 'btn-primary') . ' '
                    . $button((int)$row->id, 'keep', $name('act_keep'), 'btn-secondary') . ' ';
            } else if ($row->kind !== 'spark' && ($row->state === 'review' || (!$row->decidedby && $row->concern !== 'none'))) {
                $actions .= $button((int)$row->id, 'keep', $name('act_done'), 'btn-secondary') . ' ';
            }
            if ($row->state === 'review' && !$proof) {
                $actions .= $button((int)$row->id, 'again', $name('act_again'), 'btn-outline-secondary');
            }
        }
        $table->data[] = [userdate($row->timemodified, get_string('strftimedatetimeshort', 'langconfig')), $student, $place, $result,
            $proof ? $name('queue_nothing') : html_writer::div(nl2br(s((string)$row->feedback)), '', ['dir' => 'auto']), $actions];
    }
    $table->responsive = false;
    echo html_writer::div(html_writer::table($table), 'table-responsive',
        ['tabindex' => 0, 'role' => 'region', 'aria-label' => $name('queue')]);
    echo $OUTPUT->paging_bar($total, $page, $perpage, $url);
}
echo $OUTPUT->footer();
