<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Add an optional destination without replacing Dashboard, My courses, or the site home. */
function local_ignite_extend_navigation(global_navigation $navigation): void {
    foreach (\local_ignite\navigation::items() as $key => $item) {
        $node = $navigation->add($item['label'], new moodle_url($item['path']), navigation_node::TYPE_CUSTOM, null, $key);
        $node->showinflatnavigation = true;
    }
}

/** Native callback: the learner's level sits beside Moodle's notification and message controls. */
function local_ignite_render_navbar_output(\renderer_base $renderer): string {
    return \local_ignite\navigation::level($renderer);
}

/** Native callback runs after required password, profile, and site-policy checks. */
function local_ignite_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    global $CFG, $SCRIPT, $USER;
    // A Match has no comments: for assignments on the site's front page Moodle's "Submission comments" are switched off.
    if ($cm && $cm->modname === 'assign' && (int)$cm->course === (int)SITEID) {
        $CFG->forced_plugin_settings['assignsubmission_comments']['disabled'] = 1;
    }
    // Home opens on Ignite's own panels, so Moodle's once-a-visit "Hi, name!" line above them is left out.
    // Moodle's core_user::welcome_message() writes nothing once this is set.
    if (\local_ignite\access::enabled('dashboard') && isloggedin() && !isguestuser()) {
        $USER->core_welcome_message = true;
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && empty($_GET) &&
            \local_ignite\onboarding::should_enter($SCRIPT, $preventredirect, $cm)) {
        redirect(new moodle_url('/local/ignite/onboarding.php'));
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET' && empty($_GET) &&
            \local_ignite\dashboard_navigation::should_land($SCRIPT, $preventredirect, $cm)) {
        redirect(new moodle_url('/local/ignite/index.php'));
    }
}

/** Native callback: the course menu at the left gets short names, see \local_ignite\course_menu. */
function local_ignite_override_webservice_execution($function, $params) {
    if (($function->name ?? '') !== 'core_courseformat_get_state' || !class_exists(\local_ignite\course_menu::class)) {
        return false; // Nothing is overridden: Moodle goes on to run the real function.
    }
    // Moodle stops at the first plugin with an answer, so the others, which may refuse the call, are asked from here.
    $answer = false;
    foreach (get_plugins_with_function('override_webservice_execution') as $plugins) {
        foreach ($plugins as $callback) {
            if ($answer === false && $callback !== __FUNCTION__) {
                $answer = $callback($function, $params);
            }
        }
    }
    if ($answer === false) {
        $answer = call_user_func_array([$function->classname, $function->methodname], $params);
    }
    return \local_ignite\course_menu::answer($answer);
}

/** Shared approved configuration artwork; no personal uploads or remote asset URLs. */
function local_ignite_pluginfile($course, $cm, $context, $filearea, $args, $forcedownload, array $options = []): void {
    global $DB;
    require_login();
    if ($context->contextlevel === CONTEXT_SYSTEM && $filearea === 'winner') {
        // A winning entry in the Hall of Flame, for anyone who may open the page it is on.
        \local_ignite\access::learner('torchboard');
        $file = \local_ignite\hall::allowed((int)array_shift($args));
        $file ? send_stored_file($file, 3600, 0, $forcedownload, $options) : send_file_not_found();
    }
    if ($context->contextlevel === CONTEXT_SYSTEM && $filearea === 'ballot') {
        // An entry up for vote, for anyone who may vote on it.
        \local_ignite\access::learner('torchboard');
        $file = count($args) === 2 ? \local_ignite\ballot::allowed((int)$args[0], $args[1]) : null;
        $file ? send_stored_file($file, 3600, 0, $forcedownload, $options) : send_file_not_found();
    }
    if ($context->contextlevel !== CONTEXT_SYSTEM || !in_array($filearea, ['emblem', 'mascot'], true)) {
        send_file_not_found();
    }
    if (!has_capability('local/ignite:configure', $context)) {
        \local_ignite\access::learner('houses');
    }
    $id = (int)array_shift($args);
    if (!$DB->record_exists('local_ignite_house', ['id' => $id]) || count($args) !== 1) {
        send_file_not_found();
    }
    $file = get_file_storage()->get_file($context->id, 'local_ignite', $filearea, $id, '/', $args[0]);
    if (!$file || $file->is_directory()) {
        send_file_not_found();
    }
    send_stored_file($file, 3600, 0, $forcedownload, $options);
}

/** A learner's own profile opens on their level and badges; Moodle's sections a learner has no use for are left out. */
function local_ignite_myprofile_navigation(\core_user\output\myprofile\tree $tree, $user, $iscurrentuser, $course): void {
    \local_ignite\profile::extend($tree, (bool)$iscurrentuser, $course ?: null);
}

/** Course-scoped mission editing; native course navigation remains intact. */
function local_ignite_extend_navigation_course($navigation, $course, $context): void {
    if (has_capability('moodle/course:manageactivities', $context) &&
            has_capability('local/ignite:managemissions', $context)) {
        $navigation->add(get_string('missions','local_ignite'),
            new moodle_url('/local/ignite/missions.php',['courseid'=>$course->id]), navigation_node::TYPE_SETTING);
    }
}

/** Refresh the signed-in learner's receipt after Moodle confirms a manual activity completion. */
function local_ignite_output_fragment_xp_receipt(array $args): string {
    global $OUTPUT;
    $context = $args['context'];
    if (!$context instanceof context_module) {
        throw new invalid_parameter_exception('Expected an activity context');
    }
    [$course, $cm] = get_course_and_cm_from_cmid($context->instanceid);
    require_login($course, false, $cm);
    $receipt = \local_ignite\xp::receipts([(int)$cm->id])[$cm->id] ?? null;
    return $receipt ? $OUTPUT->render_from_template('local_ignite/xp_receipt', $receipt) : '';
}
