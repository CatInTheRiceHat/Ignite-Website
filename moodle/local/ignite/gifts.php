<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_ignite\gifts;
use local_ignite\supporters;

/** Staff: codes to hand out, donations from Givebutter with their gift codes, and the names for the Wall of Supporters. */
\local_ignite\access::administrator();
admin_externalpage_setup('local_ignite_gifts');
$url = new moodle_url('/local/ignite/gifts.php');
if (data_submitted()) {
    require_sesskey();
    $do = required_param('do', PARAM_ALPHA);
    if ($do === 'make') {
        $batch = gifts::make(optional_param('embers', 0, PARAM_INT), optional_param('count', 0, PARAM_INT));
        if ($batch === '') {
            redirect($url, get_string('gift_desk_make_range', 'local_ignite', ['embers' => number_format(gifts::MOST_EMBERS), 'codes' => gifts::MOST_CODES]),
                null, \core\output\notification::NOTIFY_ERROR);
        }
        // The page that lists them has its own address, so loading it again makes no more codes.
        redirect(new moodle_url($url, ['made' => $batch]));
    }
    $id = required_param('id', PARAM_INT);
    match ($do) {
        'resend' => gifts::resend($id),
        'cancel' => gifts::cancel($id),
        'grant' => gifts::grant($id),
        'show' => supporters::decide($id, true),
        'hide' => supporters::decide($id, false),
        default => throw new moodle_exception('invalidparameter', 'debug'),
    };
    redirect($url, get_string('gift_desk_done_' . $do, 'local_ignite'), null, \core\output\notification::NOTIFY_SUCCESS);
}
$data = gifts::desk(optional_param('made', '', PARAM_ALPHANUM));
echo $OUTPUT->header();
echo $OUTPUT->heading(get_string('gift_desk', 'local_ignite'));
echo $OUTPUT->render_from_template('local_ignite/gifts', $data);
echo $OUTPUT->footer();
