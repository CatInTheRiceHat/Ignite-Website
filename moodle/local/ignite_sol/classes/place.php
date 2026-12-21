<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Where the student is: the course, week and activity they have open, and the lesson text Sol should work from. */
final class place {
    /** Activity types whose work is marked. Sol coaches here and never supplies answers. */
    public const GRADED = ['quiz', 'assign', 'workshop'];

    /** The parts of a place that go to the Sol service. The IDs stay in Moodle. */
    public const SENT = ['course', 'section', 'activity', 'activityType', 'graded', 'content', 'rubric'];

    /** What the Sol service is told about the page, plus the IDs the chat log needs. */
    public static function describe(\context $context, int $limit = 0): array {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/course/lib.php');
        $coursecontext = $context->get_course_context();
        $course = get_course($coursecontext->instanceid);
        $modinfo = get_fast_modinfo($course);
        $place = ['course' => self::label($course->fullname, $coursecontext), 'section' => '', 'activity' => '',
            'activityType' => '', 'graded' => false, 'content' => '', 'rubric' => '',
            'courseid' => (int)$course->id, 'cmid' => 0, 'instance' => 0];
        if ($context instanceof \context_module) {
            $cm = $modinfo->get_cm($context->instanceid);
            $place['cmid'] = (int)$cm->id;
            $place['instance'] = (int)$cm->instance;
            $place['activity'] = self::label($cm->name, $context);
            $place['activityType'] = $cm->modname;
            $place['section'] = self::label(get_section_name($course, $cm->sectionnum), $coursecontext);
            $place['graded'] = in_array($cm->modname, self::GRADED, true);
            $html = self::module_html($cm);
            if ($cm->modname === 'assign') {
                $place['rubric'] = text::clip(self::rubric($context), client::LIMITS['rubric']);
                $linked = self::task_sheet($modinfo, $cm, $coursecontext);
            } else if ($cm->modname === 'url') {
                // Ignite's lessons are Google files behind a link.
                $linked = docs::lesson((string)$DB->get_field('url', 'externalurl', ['id' => $cm->instance]));
            } else if ($cm->modname === 'lesson') {
                // A Lesson with questions is marked as the student goes, so Sol coaches there as it does in a quiz.
                $place['graded'] = self::lesson_pages((int)$cm->instance)['questions'];
            }
        } else {
            $html = (string)$course->summary . "<br>" . s(self::outline($modinfo, $course, $coursecontext));
        }
        $place['content'] = text::lesson(trim(text::plain($html) . "\n\n" . ($linked ?? '')), $limit ?: client::LIMITS['content']);
        return $place;
    }

    /** The sheet a student fills in for an assignment: the Google file linked just before it in the same week. */
    private static function task_sheet(\course_modinfo $modinfo, \cm_info $cm, \context $coursecontext): string {
        global $DB;
        $before = null;
        foreach ($modinfo->sections[$cm->sectionnum] ?? [] as $cmid) {
            if ((int)$cmid === (int)$cm->id) {
                break;
            }
            $before = $modinfo->get_cm($cmid);
        }
        if (!$before || $before->modname !== 'url' || !$before->visible) {
            return '';
        }
        $sheet = docs::lesson((string)$DB->get_field('url', 'externalurl', ['id' => $before->instance]));
        return $sheet === '' ? '' : 'Task sheet: ' . self::label($before->name, $coursecontext) . "\n" . $sheet;
    }

    /** The text the student has saved or submitted for an assignment, or '' when there is none. */
    public static function submission(int $assignid, int $userid): string {
        global $DB;
        try {
            $latest = $DB->get_records('assign_submission', ['assignment' => $assignid, 'userid' => $userid, 'latest' => 1],
                'id DESC', 'id', 0, 1);
            if (!$latest) {
                return '';
            }
            $text = $DB->get_field('assignsubmission_onlinetext', 'onlinetext', ['submission' => reset($latest)->id]);
            return $text === false ? '' : text::plain((string)$text);
        } catch (\Throwable $error) {
            // No online-text submissions on this site: the student can still paste a draft.
            return '';
        }
    }

    private static function label(string $name, \context $context): string {
        $plain = html_entity_decode(strip_tags(format_string($name, true, ['context' => $context])), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        return text::clip($plain, client::LIMITS['label']);
    }

    /** The lesson an activity holds. A quiz gives its introduction only, never its questions. */
    private static function module_html(\cm_info $cm): string {
        global $DB;
        $record = $DB->get_record($cm->modname, ['id' => $cm->instance]);
        if (!$record) {
            return '';
        }
        $parts = [(string)($record->intro ?? '')];
        if ($cm->modname === 'page') {
            $parts[] = (string)$record->content;
        } else if ($cm->modname === 'assign') {
            $parts[] = (string)($record->activity ?? '');
        } else if ($cm->modname === 'book') {
            foreach ($DB->get_records('book_chapters', ['bookid' => $record->id, 'hidden' => 0], 'pagenum', 'id, title, content') as $chapter) {
                $parts[] = '<h3>' . s($chapter->title) . '</h3>' . $chapter->content;
            }
        } else if ($cm->modname === 'lesson') {
            $parts[] = self::lesson_pages((int)$record->id)['html'];
        }
        return implode("<br>", $parts);
    }

    /**
     * The reading pages of a Lesson activity, in the order students meet them, and whether it also asks questions.
     * Question pages are left out, like a quiz's questions.
     */
    private static function lesson_pages(int $lessonid): array {
        global $DB;
        $pages = $DB->get_records('lesson_pages', ['lessonid' => $lessonid], 'id', 'id, prevpageid, nextpageid, qtype, title, contents');
        // The pages are a chain: each one names the page that follows it.
        $ordered = [];
        $next = 0;
        foreach ($pages as $page) {
            if (!(int)$page->prevpageid) {
                $next = (int)$page->id;
                break;
            }
        }
        while ($next && isset($pages[$next]) && !isset($ordered[$next])) {
            $ordered[$next] = $pages[$next];
            $next = (int)$pages[$next]->nextpageid;
        }
        $html = '';
        $questions = false;
        foreach ($ordered + $pages as $page) {
            if ((int)$page->qtype === 20) {
                // A content page.
                $html .= '<h3>' . s($page->title) . '</h3>' . $page->contents;
            } else if (in_array((int)$page->qtype, [1, 2, 3, 5, 8, 10], true)) {
                $questions = true;
            }
        }
        return ['html' => $html, 'questions' => $questions];
    }

    /** On the course page there is no single lesson, so Sol gets the list of weeks and activities the student can see. */
    private static function outline(\course_modinfo $modinfo, \stdClass $course, \context $coursecontext): string {
        $lines = [];
        foreach ($modinfo->get_section_info_all() as $section) {
            if (!$section->uservisible) {
                continue;
            }
            $names = [];
            foreach ($modinfo->sections[$section->section] ?? [] as $cmid) {
                $cm = $modinfo->get_cm($cmid);
                if ($cm->uservisible) {
                    $names[] = self::label($cm->name, $coursecontext);
                }
            }
            if ($names) {
                $lines[] = self::label(get_section_name($course, $section), $coursecontext) . ': ' . implode('; ', $names);
            }
        }
        return implode("\n", $lines);
    }

    /** The marking rubric or marking guide of an assignment, when its teacher has built one. */
    private static function rubric(\context $context): string {
        global $CFG;
        try {
            require_once($CFG->dirroot . '/grade/grading/lib.php');
            $manager = get_grading_manager($context, 'mod_assign', 'submissions');
            $method = (string)$manager->get_active_method();
            if (!in_array($method, ['rubric', 'guide'], true)) {
                return '';
            }
            $definition = $manager->get_controller($method)->get_definition();
            $lines = [];
            // A marking guide: each criterion has a name, what the marker looks for and the points it carries.
            foreach ($definition->guide_criteria ?? [] as $criterion) {
                $words = text::plain((string)($criterion['descriptionmarkers'] ?? '')) ?: text::plain((string)($criterion['description'] ?? ''));
                $lines[] = text::plain((string)$criterion['shortname']) . ' (' . (float)$criterion['maxscore'] . ' points): ' . $words;
            }
            foreach ($definition->rubric_criteria ?? [] as $criterion) {
                $levels = [];
                foreach ($criterion['levels'] ?? [] as $level) {
                    $levels[] = text::plain((string)$level['definition']) . ' (' . (float)$level['score'] . ')';
                }
                $lines[] = text::plain((string)$criterion['description']) . ': ' . implode(' | ', $levels);
            }
            return implode("\n", $lines);
        } catch (\Throwable $error) {
            // Feedback then follows the assignment's own instructions.
            return '';
        }
    }
}