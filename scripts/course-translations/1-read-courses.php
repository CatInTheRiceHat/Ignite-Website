<?php
// Step 1. Reads every student-facing course text on the Hub as Moodle draws it, one JSON object per line. Changes nothing.
// All steps run in one work folder outside the repo:
//   ssh <hub> 'cd /tmp; sudo -u www-data php' < 1-read-courses.php > content.jsonl
//   curl the Hub's theme stylesheet (its address is in the login page) to hub.css
//   node 2-list-texts.mjs            the sentences translate.js will look up: strings/<course>.json
//   python3 3-split.py 16 25         numbered parts for the translators: tr/<course><a, b, c>.src.tsv, and tr/words/
//   translate by rules.txt, then python3 4-check.py <language> <part>
//   python3 5-file.py 31 16 25       every finished course, into src/translate/courses/
//   node scripts/build-translations.mjs --courses <folder>
// A text that was edited on the Hub since then shows in English until steps 1 to 5 are run again.
define('CLI_SCRIPT', true);
require('/var/www/moodle/config.php');
require_once($CFG->libdir.'/questionlib.php');
require_once($CFG->dirroot.'/question/engine/lib.php');
\core\session\manager::set_user(get_admin());
global $DB, $PAGE;
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/');
function out($course, $cmid, $area, $html, $extra = []) {
    if (trim(strip_tags((string)$html, '<img><iframe><video><audio>')) === '') return;
    echo json_encode(['course' => (int)$course, 'cmid' => (int)$cmid, 'area' => $area, 'html' => $html] + $extra, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE), "\n";
}
function f($text, $format, $context) { return format_text((string)$text, $format, ['context' => $context, 'noclean' => true, 'overflowdiv' => false]); }
function s1($text, $context) { return '<div>'.format_string((string)$text, true, ['context' => $context]).'</div>'; }
$courses = $DB->get_records_select('course', 'id > 1', null, 'id');
foreach ($courses as $c) {
    $cc = context_course::instance($c->id);
    out($c->id, 0, 'coursename', s1($c->fullname, $cc));
    out($c->id, 0, 'coursesummary', f($c->summary, $c->summaryformat, $cc));
    foreach ($DB->get_records('course_sections', ['course' => $c->id], 'section') as $s) {
        if ((string)$s->name !== '') out($c->id, 0, 'sectionname', s1($s->name, $cc), ['visible' => (int)$s->visible, 'component' => (string)$s->component]);
        out($c->id, 0, 'sectionsummary', f($s->summary, $s->summaryformat, $cc), ['visible' => (int)$s->visible]);
    }
    foreach ($DB->get_records('course_modules', ['course' => $c->id, 'deletioninprogress' => 0], 'section, id') as $cm) {
        $mod = $DB->get_field('modules', 'name', ['id' => $cm->module]);
        $r = $DB->get_record($mod, ['id' => $cm->instance]);
        if (!$r || $mod === 'qbank') continue;
        $x = context_module::instance($cm->id);
        $v = ['visible' => (int)$cm->visible];
        $go = function($area, $t, $fmt = FORMAT_HTML) use ($c, $cm, $x, $mod, $v) { out($c->id, $cm->id, "$mod/$area", f($t, $fmt, $x), $v); };
        $st = function($area, $t) use ($c, $cm, $x, $mod, $v) { if ((string)$t !== '') out($c->id, $cm->id, "$mod/$area", s1($t, $x), $v); };
        if ($mod !== 'label') $st('name', $r->name);
        if ($mod !== 'subsection' && isset($r->intro)) $go('intro', $r->intro, $r->introformat);
        switch ($mod) {
            case 'page': $go('content', $r->content, $r->contentformat); break;
            case 'assign':
                $go('activity', $r->activity, $r->activityformat);
                $area = $DB->get_records_sql("SELECT rc.id, rc.description FROM {gradingform_rubric_criteria} rc JOIN {grading_definitions} d ON d.id=rc.definitionid JOIN {grading_areas} a ON a.id=d.areaid WHERE a.contextid=?", [$x->id]);
                foreach ($area as $rc) {
                    $st('rubric', $rc->description);
                    foreach ($DB->get_records('gradingform_rubric_levels', ['criterionid' => $rc->id], 'score') as $l) $st('rubric', $l->definition);
                }
                break;
            case 'book':
                foreach ($DB->get_records('book_chapters', ['bookid' => $r->id], 'pagenum') as $ch) { $st('chaptername', $ch->title); $go('chapter', $ch->content, $ch->contentformat); }
                break;
            case 'lesson':
                foreach ($DB->get_records('lesson_pages', ['lessonid' => $r->id], 'id') as $p) {
                    $st('pagename', $p->title); $go('page', $p->contents, $p->contentsformat);
                    foreach ($DB->get_records('lesson_answers', ['pageid' => $p->id], 'id') as $a) { $go('answer-q'.$p->qtype, $a->answer, $a->answerformat); $go('response', $a->response, $a->responseformat); }
                }
                break;
            case 'glossary':
                foreach ($DB->get_records('glossary_entries', ['glossaryid' => $r->id]) as $e) { $st('concept', $e->concept); $go('definition', $e->definition, $e->definitionformat); }
                break;
            case 'choice':
                foreach ($DB->get_records('choice_options', ['choiceid' => $r->id], 'id') as $o) $go('option', $o->text);
                break;
            case 'feedback':
                foreach ($DB->get_records('feedback_item', ['feedback' => $r->id], 'position') as $i) { $go('item', $i->name); if (preg_match('/^[rcd]>>>>>(.*)$/s', $i->presentation, $m)) foreach (explode('|', preg_replace('/<<<<<.*$/s', '', $m[1])) as $choice) $st('choice', trim($choice)); }
                $go('after', $r->page_after_submit, $r->page_after_submitformat);
                break;
            case 'wiki':
                foreach ($DB->get_records_sql("SELECT p.* FROM {wiki_pages} p JOIN {wiki_subwikis} w ON w.id=p.subwikiid WHERE w.wikiid=? AND w.userid=0", [$r->id]) as $p) { $st('pagename', $p->title); $go('page', $p->cachedcontent); }
                break;
            case 'quiz':
                foreach ($DB->get_records('quiz_feedback', ['quizid' => $r->id]) as $q) $go('overallfeedback', $q->feedbacktext, $q->feedbacktextformat);
                foreach ($DB->get_records('quiz_sections', ['quizid' => $r->id]) as $q) $st('heading', $q->heading);
                $ids = [];
                try { foreach (\mod_quiz\question\bank\qbank_helper::get_question_structure($r->id, $x) as $slot) {
                    if (!empty($slot->questionid) && is_number($slot->questionid)) $ids[] = (int)$slot->questionid;
                    if ($slot->qtype === 'random') foreach (\mod_quiz\question\bank\qbank_helper::get_question_structure($r->id, $x) as $z) if ($z->id == $slot->id) {
                        $cat = $z->filtercondition['filter']['category']['values'][0] ?? 0;
                        foreach (question_bank::get_finder()->get_questions_from_categories([$cat], '') as $qid) $ids[] = (int)$qid;
                    }
                } } catch (\Throwable $e) { fwrite(STDERR, "quiz {$cm->id}: {$e->getMessage()}\n"); }
                foreach (array_unique($ids) as $qid) {
                    try { $q = question_bank::load_question($qid, false); } catch (\Throwable $e) { fwrite(STDERR, "question $qid: {$e->getMessage()}\n"); continue; }
                    $type = $q->get_type_name(); $e2 = ['qtype' => $type, 'question' => $qid] + $v;
                    $quba = question_engine::make_questions_usage_by_activity('mod_quiz', $x);
                    $quba->set_preferred_behaviour('deferredfeedback');
                    try {
                        $slot = $quba->add_question($q, 1); $quba->start_question($slot);
                        $o = new question_display_options(); $o->context = $x; $o->flags = question_display_options::HIDDEN;
                        out($c->id, $cm->id, 'quiz/question', $quba->render_question($slot, $o, '1'), $e2);
                    } catch (\Throwable $e) { fwrite(STDERR, "render $qid: {$e->getMessage()}\n"); out($c->id, $cm->id, 'quiz/questiontext', f($q->questiontext, $q->questiontextformat, $x), $e2); }
                    out($c->id, $cm->id, 'quiz/generalfeedback', f($q->generalfeedback, $q->generalfeedbackformat, $x), $e2);
                    foreach (['correctfeedback', 'partiallycorrectfeedback', 'incorrectfeedback', 'truefeedback', 'falsefeedback'] as $k) if (!empty($q->$k)) out($c->id, $cm->id, "quiz/$k", f($q->$k, $q->{$k.'format'} ?? 1, $x), $e2);
                    foreach (($q->answers ?? []) as $a) {
                        out($c->id, $cm->id, 'quiz/answerfeedback', f($a->feedback, $a->feedbackformat, $x), $e2);
                        if ($type === 'shortanswer') out($c->id, $cm->id, 'quiz/typedanswer', '<div>'.s($a->answer).'</div>', $e2 + ['fraction' => (float)$a->fraction]);
                    }
                    foreach (($q->hints ?? []) as $h) out($c->id, $cm->id, 'quiz/hint', f($h->hint, $h->hintformat, $x), $e2);
                }
                break;
        }
    }
}
