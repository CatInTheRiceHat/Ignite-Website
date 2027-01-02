<?php
// Checks the course pages' own decisions without a Moodle site: which step comes next, what colour a step has, and what an
// assignment says at the top, and the short names in the course menu. Run with: php tests/ignite-course-pages.php
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $plugin = __DIR__ . '/../moodle/local/ignite';
    require $plugin . '/classes/course_pages.php';
    require $plugin . '/classes/course_menu.php';
    $checks = 0;
    function same($is, $should, string $message): void {
        global $checks;
        if ($is !== $should) {
            throw new RuntimeException('FAIL ' . $message . ': ' . json_encode($is) . ' and not ' . json_encode($should));
        }
        $checks++;
    }
    $step = static fn(int $id, bool $done = false, bool $tracked = true): array => ['id' => $id, 'done' => $done, 'tracked' => $tracked];
    use local_ignite\course_pages as pages;

    // The course menu: the week by its number and the activity by its kind, with the title only where two would be called the same.
    $menu = static fn(array $names): array => local_ignite\course_menu::short($names);
    same($menu(['Reader: Marketing Fundamentals', 'Assignment: Market Research Report', 'Quiz: Marketing Fundamentals', 'Announcements']),
        ['Reader', 'Assignment', 'Quiz', 'Announcements'], 'The kind is enough');
    same($menu(['Practice Quiz: Active Listening', 'Practice Quiz: I-Statements: Part 2', 'Quiz: Time &amp; Focus at 10:30']),
        ['Practice Quiz Active Listening', 'Practice Quiz I-Statements: Part 2', 'Quiz'], 'Two of a kind keep their titles');
    same($menu([7 => 'Week One: Your Patterns', 9 => 'Gravity Check', 11 => 'Gravity Check']),
        [7 => 'Your Patterns', 9 => 'Gravity Check', 11 => 'Gravity Check'], 'An activity is not called Week 1 inside Week 1');
    foreach (['Week One' => 'Week 1', 'Week Twelve' => 'Week 12', 'Week Onederful' => 'Week Onederful', 'Module One' => 'Module One'] as $name => $short) {
        same(local_ignite\course_menu::week($name), $short, "The short name of $name");
    }
    $state = json_decode(json_encode(['course' => ['id' => 5], 'section' => [
        ['id' => 20, 'title' => 'Start Here', 'component' => null, 'cmlist' => []],
        ['id' => 21, 'title' => 'Week One: What Is AI?', 'component' => null, 'cmlist' => [1, 2, 3, 99]],
        ['id' => 22, 'title' => 'Lesson: AI Around You', 'component' => 'mod_subsection', 'cmlist' => [4]]],
        'cm' => [['id' => 1, 'name' => 'Lesson: AI Around You', 'delegatesectionid' => 22], ['id' => 2, 'name' => 'Lesson: How AI Learns'],
            ['id' => 3, 'name' => 'Quiz: What Is AI?'], ['id' => 4, 'name' => 'Video: Robots']]]));
    $state = local_ignite\course_menu::shorten($state);
    same(array_column($state->section, 'title'), ['Start Here', 'Week 1', 'Lesson AI Around You'], 'A subsection is named among the activities of its week');
    same(array_column($state->cm, 'name'), ['Lesson AI Around You', 'Lesson How AI Learns', 'Quiz', 'Video'], 'And every activity among its own');

    // Colours: every quiz is red, because practice quizzes are graded too.
    foreach (['book' => '', 'url' => '', 'lesson' => '', 'assign' => 'write', 'forum' => 'write', 'quiz' => 'exam'] as $mod => $kind) {
        same(pages::kind($mod), $kind, "The colour of a $mod");
    }

    // Steps run on from one week to the next, and what sits above the first week waits until the weeks are done.
    $sections = [['number' => 0, 'steps' => [$step(1)]], ['number' => 1, 'steps' => [$step(2, true), $step(3)]], ['number' => 2, 'steps' => [$step(4)]]];
    same(pages::upnext($sections)['id'], 3, 'The next step is the first one not done in the weeks');
    same(pages::upnext($sections)['section']['number'], 1, 'The next step knows its week');
    $sections[1]['steps'][1]['done'] = $sections[2]['steps'][0]['done'] = true;
    same(pages::upnext($sections)['id'], 1, 'The glossary comes last');
    $sections[0]['steps'][0]['done'] = true;
    same(pages::upnext($sections), null, 'Nothing is next when all is done');
    same(pages::upnext([['number' => 1, 'steps' => [$step(5, false, false)]]]), null, 'A step nobody keeps track of is never next');
    same([pages::find($sections, 3)['before']['id'], pages::find($sections, 3)['after']['id']], [2, 4], 'Next goes on into the next week');
    same([pages::find($sections, 1)['before'], pages::find($sections, 4)['after']], [null, null], 'The first and last step end there');
    same(pages::find($sections, 99), null, 'An activity that is no step has no place');
    same(pages::waits($sections, [3, 3, 4, 99]), [1 => 2, 2 => 1], 'Work to grade is counted in its own week');
    same(pages::waits($sections, []), [], 'And no week says so when nothing waits');
    same(pages::find([], 1), null, 'A course with no steps');
    same(pages::count([$step(1, true), $step(2), $step(3, false, false)]), ['done' => 1, 'total' => 2], 'Only tracked steps are counted');

    // What an assignment says at the top.
    $says = static fn(array $facts): string => pages::standing($facts + array_fill_keys(
        ['submitted', 'draft', 'asked', 'feedback', 'fresh', 'passed', 'sol'], false));
    same($says([]), 'none', 'Nothing handed in');
    same($says(['draft' => true]), 'draft', 'Saved only');
    // Work held for a person to look at arrives here as handed in and nothing more.
    same($says(['submitted' => true]), 'handed', 'Handed in');
    same($says(['submitted' => true, 'feedback' => true]), 'handed', 'Handed in again after feedback');
    same($says(['submitted' => true, 'feedback' => true, 'fresh' => true, 'sol' => true]), 'sol', 'Sol asked for changes');
    same($says(['feedback' => true, 'fresh' => true]), 'changes', 'Staff asked for changes');
    same($says(['submitted' => true, 'feedback' => true, 'fresh' => true, 'passed' => true, 'sol' => true]), 'passed', 'Passed');
    same($says(['submitted' => true, 'feedback' => true, 'fresh' => true, 'sol' => true, 'asked' => true]), 'asked', 'A person was asked');

    // Every word the pages use exists, in the page and in its script, and the two templates close what they open.
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';
    $code = file_get_contents($plugin . '/classes/course_pages.php');
    preg_match_all("/get_string\\('([a-z_]+)'/", $code, $used);
    $ids = array_merge($used[1], ['cp_stepdone', 'cp_stepname', 'cp_last', 'cp_nextup', 'cp_none_both', 'cp_none_write', 'cp_none_files', 'coursepages', 'coursepages_desc']);
    foreach (['none', 'draft', 'handed', 'asked', 'sol', 'changes', 'passed'] as $standing) {
        $ids[] = 'cp_' . $standing;
        if ($standing !== 'none') {
            $ids[] = 'cp_' . $standing . '_text';
        }
    }
    foreach (array_diff($ids, ['cp_', 'strftimedatefullshort']) as $id) {
        same(isset($string[$id]), true, "The words for $id");
    }
    $script = file_get_contents($plugin . '/course-pages.js');
    preg_match_all('/data\.text\.(\w+)/', $script, $wanted);
    foreach ($wanted[1] as $key) {
        same(str_contains($code, "'$key' =>"), true, "The script's words for $key");
    }
    same(str_contains($script, '</'), false, 'The script can stand inside the page');
    // The grading screen: why a person has to look, and the words its script asks for.
    require $plugin . '/classes/grading_screen.php';
    same(array_map(local_ignite\grading_screen::reason(...), ['asked', '', 'unsure']), ['gs_asked', 'gs_waits', 'gs_left'], 'Why a person grades this');
    $words = (new ReflectionClassConstant(local_ignite\grading_screen::class, 'WORDS'))->getValue();
    foreach (array_merge($words, ['backqueue', 'back', 'asked', 'waits', 'left']) as $word) {
        same(isset($string['gs_' . $word]), true, "The words for gs_$word");
    }
    $script = file_get_contents($plugin . '/grading-screen.js');
    preg_match_all('/\btext\.(\w+)/', $script, $wanted);
    same(array_values(array_diff(array_unique($wanted[1]), $words)), [], 'The grading script gets every word it asks for');
    same(array_values(array_diff($words, $wanted[1])), [], 'And no word it does not use');
    same(str_contains($script, '</'), false, 'The grading script can stand inside the page');
    foreach (['course_next', 'course_step'] as $name) {
        $template = file_get_contents("$plugin/templates/$name.mustache");
        same(substr_count(substr($template, 0, strpos($template, "\n}}\n")), '}}'), 0, "The note in $name does not end early");
        preg_match_all('/\{\{[#^](\w+)\}\}/', $template, $open);
        preg_match_all('/\{\{\/(\w+)\}\}/', $template, $close);
        sort($open[1]);
        sort($close[1]);
        same($open[1], $close[1], "$name closes what it opens");
    }
    echo "ok: $checks checks\n";
}