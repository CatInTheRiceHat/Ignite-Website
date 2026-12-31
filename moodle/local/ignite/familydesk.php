<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_ignite\family_desk;
use local_ignite\family_rewards;

/** Staff: Ignite Family Referrals. Its settings, the parents, and every gift card. */
\local_ignite\access::administrator();
admin_externalpage_setup('local_ignite_family');
$url = new moodle_url('/local/ignite/familydesk.php');
if (!\local_ignite\family::installed()) {
    throw new moodle_exception('featuredisabled', 'local_ignite');
}
if (optional_param('export', 0, PARAM_BOOL)) {
    family_desk::export();
}
if (data_submitted()) {
    require_sesskey();
    $do = required_param('do', PARAM_ALPHA);
    $back = static function(string $key, bool $good = true, string $part = 'rewards') use ($url): never {
        redirect(new moodle_url($url, null, $part), get_string('familydesk_' . $key, 'local_ignite'), null,
            $good ? \core\output\notification::NOTIFY_SUCCESS : \core\output\notification::NOTIFY_ERROR);
    };
    if ($do === 'save') {
        $switches = [];
        foreach (['familyreferrals', 'familyopen', 'giftcards', 'giftreview', 'familyauto'] as $name) {
            $switches[$name] = optional_param($name, 0, PARAM_BOOL);
        }
        $columns = ['friends' => PARAM_RAW_TRIMMED, 'amount' => PARAM_RAW_TRIMMED, 'currency' => PARAM_ALPHA, 'on' => PARAM_BOOL];
        $rows = [];
        foreach ($columns as $name => $type) {
            foreach (optional_param_array($name, [], $type) as $i => $value) {
                $rows[$i][$name] = $value;
            }
        }
        $problem = family_desk::save($switches, $rows, optional_param_array('limit', [], PARAM_RAW_TRIMMED));
        $back($problem === '' ? 'saved' : 'bad_' . $problem, $problem === '', 'settings');
    }
    $id = required_param('id', PARAM_INT);
    if ($do === 'resend') {
        $result = family_desk::resend($id);
        $back('resend_' . $result, $result === 'sent', 'families');
    }
    if ($do === 'revoke') {
        family_desk::revoke($id);
        $back('revoked', true, 'families');
    }
    $done = match ($do) {
        'approve' => family_rewards::approve($id),
        'reject' => family_rewards::reject($id),
        'bought' => family_rewards::bought($id),
        'retry' => family_rewards::retry($id),
        'look' => family_rewards::look($id),
        'found' => family_rewards::found($id, optional_param('txn', '', PARAM_RAW_TRIMMED)),
        'lost' => family_rewards::lost($id),
        default => throw new moodle_exception('invalidparameter', 'debug'),
    };
    $back($done ? 'done_' . $do : ($do === 'found' ? 'bad_txn' : 'moved'), $done);
}
$data = family_desk::data(optional_param('view', '', PARAM_ALPHA), optional_param('search', '', PARAM_TEXT));
echo $OUTPUT->header();
echo $OUTPUT->heading(get_string('familydesk', 'local_ignite'));
echo $OUTPUT->render_from_template('local_ignite/family_desk', $data);
echo $OUTPUT->footer();
