<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Staff view of students' chats with Sol, for daily safety and quality review.
require_once(__DIR__ . '/../../config.php');

require_login();
$system = context_system::instance();
require_capability('local/ignite_sol:viewlogs', $system);

$courseid = optional_param('courseid', 0, PARAM_INT);
$userid = optional_param('userid', 0, PARAM_INT);
$thread = optional_param('thread', 0, PARAM_INT);
$show = optional_param('show', '', PARAM_ALPHA);
$page = max(0, optional_param('page', 0, PARAM_INT));
$perpage = 50;
$filters = array_filter(['courseid' => $courseid, 'userid' => $userid, 'thread' => $thread, 'show' => $show]);
$name = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);

$PAGE->set_context($system);
$PAGE->set_url('/local/ignite_sol/logs.php', $filters);
$PAGE->set_pagelayout('report');
$PAGE->set_title($name('logs'));
$PAGE->set_heading($name('logs'));

echo $OUTPUT->header();
echo html_writer::tag('p', $name('logs_intro', \local_ignite_sol\task\cleanup::days()));

$missing = \local_ignite_sol\access::missing();
if ($missing) {
    echo $OUTPUT->notification($name('status_blocked') . html_writer::alist(array_map(
        static fn(string $key): string => $name('missing_' . $key), $missing)), 'warning');
}
if (optional_param('check', 0, PARAM_BOOL) && confirm_sesskey()) {
    $ready = \local_ignite_sol\client::available();
    echo $OUTPUT->notification($name($ready ? 'logs_check_ok' : 'logs_check_fail'), $ready ? 'success' : 'error');
}

// This month at a glance: cost against the budget, and how many chats were flagged.
$since = \local_ignite_sol\limits::month_start(time());
$month = $DB->get_record_sql("SELECT COUNT(CASE WHEN status <> 'error' THEN 1 END) AS messages, COUNT(DISTINCT userid) AS students,
        COUNT(CASE WHEN concern <> 'none' THEN 1 END) AS flagged
        FROM {local_ignite_sol_msg} WHERE timecreated >= ?", [$since]);
$budget = \local_ignite_sol\limits::budget();
echo html_writer::tag('p', $name('logs_month', (object)[
    'spent' => number_format(\local_ignite_sol\limits::spent() / 1000000, 2),
    'budget' => $budget ? '$' . number_format($budget / 1000000, 2) : $name('logs_nobudget'),
    'messages' => (int)$month->messages, 'students' => (int)$month->students, 'flagged' => (int)$month->flagged]));

if ($thread) {
    echo html_writer::tag('p', $name('logs_thread') . ' ' .
        html_writer::link(new moodle_url('/local/ignite_sol/logs.php'), $name('logs_back')));
} else {
    $courses = [0 => $name('logs_anycourse')];
    $ids = \local_ignite_sol\access::courses();
    $everywhere = \local_ignite_sol\access::everywhere();
    if ($ids || $everywhere) {
        // With Ask Sol in every course, a chat can come from any of them.
        [$insql, $inparams] = $everywhere ? ['<> ?', [SITEID]] : $DB->get_in_or_equal($ids);
        foreach ($DB->get_records_select('course', "id $insql", $inparams, 'fullname', 'id, fullname') as $course) {
            $courses[$course->id] = format_string($course->fullname, true, ['context' => $system]);
        }
    }
    echo html_writer::start_tag('form', ['method' => 'get', 'class' => 'd-flex flex-wrap align-items-end gap-2 mb-3']);
    if ($userid) {
        echo html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'userid', 'value' => $userid]);
    }
    echo html_writer::tag('label', $name('logs_course'), ['for' => 'sol-logs-course']);
    echo html_writer::select($courses, 'courseid', $courseid, false, ['id' => 'sol-logs-course']);
    echo html_writer::tag('label', $name('logs_show'), ['for' => 'sol-logs-show']);
    echo html_writer::select(['' => $name('logs_all'), 'flagged' => $name('logs_flagged'), 'urgent' => $name('logs_urgent')],
        'show', $show, false, ['id' => 'sol-logs-show']);
    echo html_writer::tag('button', $name('logs_apply'), ['type' => 'submit', 'class' => 'btn btn-primary']);
    echo html_writer::link(new moodle_url('/local/ignite_sol/logs.php', ['check' => 1, 'sesskey' => sesskey()]),
        $name('logs_check'), ['class' => 'btn btn-secondary']);
    if ($userid) {
        echo html_writer::link(new moodle_url('/local/ignite_sol/logs.php'), $name('logs_back'));
    }
    echo html_writer::end_tag('form');
}

$where = ['1 = 1'];
$params = [];
foreach (['courseid' => $courseid, 'userid' => $userid, 'thread' => $thread] as $field => $value) {
    if ($value) {
        $where[] = "m.$field = :$field";
        $params[$field] = $value;
    }
}
if ($show === 'flagged') {
    $where[] = "m.concern <> 'none'";
} else if ($show === 'urgent') {
    $where[] = "m.concern = 'urgent'";
}
$from = 'FROM {local_ignite_sol_msg} m LEFT JOIN {user} u ON u.id = m.userid LEFT JOIN {course} c ON c.id = m.courseid
    WHERE ' . implode(' AND ', $where);
$total = $DB->count_records_sql("SELECT COUNT(1) $from", $params);
$names = \core_user\fields::for_name()->get_sql('u', false, '', '', false)->selects;
// A conversation reads from its first exchange down; the full list shows the newest first.
$rows = $DB->get_records_sql("SELECT m.*, $names, c.fullname AS coursename $from ORDER BY m.id " . ($thread ? 'ASC' : 'DESC'),
    $params, $page * $perpage, $perpage);

if (!$rows) {
    echo $OUTPUT->notification($name('logs_none'), 'info');
} else {
    $modinfo = [];
    $words = static function (?string $text, bool $whole): string {
        $text = trim((string)$text);
        if (!$whole && core_text::strlen($text) > 400) {
            $text = core_text::substr($text, 0, 400) . '…';
        }
        return html_writer::div(nl2br(s($text)), '', ['dir' => 'auto']);
    };
    $table = new html_table();
    $table->head = [$name('logs_time'), $name('logs_student'), $name('logs_where'), $name('logs_asked'), $name('logs_answer'),
        $name('logs_flag'), $name('logs_cost')];
    foreach ($rows as $row) {
        $student = $row->firstname === null ? $name('logs_gone') :
            html_writer::link(new moodle_url('/user/profile.php', ['id' => $row->userid]), s(fullname($row))) . html_writer::empty_tag('br') .
            html_writer::link(new moodle_url('/local/ignite_sol/logs.php', ['userid' => $row->userid]), $name('logs_onlystudent'), ['class' => 'small']);
        $place = $row->coursename === null ? $name('logs_gone') : format_string($row->coursename, true, ['context' => $system]);
        if ($row->cmid && $row->coursename !== null) {
            try {
                $modinfo[$row->courseid] ??= get_fast_modinfo($row->courseid);
                $place .= html_writer::empty_tag('br') . format_string($modinfo[$row->courseid]->get_cm($row->cmid)->name);
            } catch (\Throwable $error) {
                // The activity has been deleted since. The course name is enough.
                $place .= '';
            }
        }
        $asked = html_writer::tag('strong', $name('mode_' . $row->mode));
        if ((string)$row->selection !== '') {
            $asked .= html_writer::div($name('logs_highlighted'), 'small text-muted') . $words($row->selection, (bool)$thread);
        }
        $asked .= $words($row->question, (bool)$thread);
        $answer = $row->status === 'ok' ? $words($row->answer, (bool)$thread)
            : html_writer::span($name('status_' . $row->status), 'badge bg-secondary text-white') . ' ' . $name('logs_noanswer');
        if (!$thread) {
            $answer .= html_writer::link(new moodle_url('/local/ignite_sol/logs.php', ['thread' => $row->thread ?: $row->id]),
                $name('logs_open'), ['class' => 'small']);
        }
        $flag = $row->concern === 'none' ? '' : html_writer::span($name('concern_' . $row->concern),
            'badge ' . ($row->concern === 'urgent' ? 'bg-danger text-white' : 'bg-warning text-dark'));
        $table->data[] = [userdate($row->timecreated, get_string('strftimedatetimeshort', 'langconfig')), $student, $place,
            $asked, $answer, $flag, '$' . number_format($row->costmicros / 1000000, 4)];
    }
    $table->responsive = false;
    echo html_writer::div(html_writer::table($table), 'table-responsive',
        ['tabindex' => 0, 'role' => 'region', 'aria-label' => $name('logs')]);
    echo $OUTPUT->paging_bar($total, $page, $perpage, new moodle_url('/local/ignite_sol/logs.php', $filters));
}
echo $OUTPUT->footer();