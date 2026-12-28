<?php
// Checks the Grades page's course cards without a Moodle site: the plugin's own classes run against a stand-in for the
// one Moodle function they call here, and the plugin's own template is filled in by a small Mustache reader.
// Run with: php tests/ignite-grades.php
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $plugin = __DIR__ . '/../moodle/local/ignite';
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';

    /** As Moodle's: a missing string is an error, so a mistyped identifier fails the run. */
    function get_string(string $id, string $component, $a = null): string {
        global $string;
        if ($component !== 'local_ignite' || !isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return preg_replace_callback('/\{\$a(?:->(\w+))?\}/', static fn($match) =>
            (string)(isset($match[1]) ? $a->{$match[1]} : $a), $string[$id]);
    }

    function check(bool $ok, string $message): void {
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        fwrite(STDERR, "PASS $message\n");
    }

    /** The value a tag names: the nearest one on the way out from where the tag is. A name nothing supplies is an error. */
    function mustache_value(string $name, array $stack) {
        for ($depth = count($stack) - 1; $depth >= 0; $depth--) {
            if (is_array($stack[$depth]) && array_key_exists($name, $stack[$depth])) {
                return $stack[$depth][$name];
            }
        }
        throw new RuntimeException("The template uses {{{$name}}}, which the card data does not supply");
    }

    /** Fills in a Mustache template as Moodle does, for the kinds of tag this template uses: comments, values and sections. */
    function mustache(string $template, array $stack): string {
        $values = static fn(string $text): string => preg_replace_callback('/\{\{\s*(\w+)\s*\}\}/',
            static fn($match) => htmlspecialchars((string)mustache_value($match[1], $stack), ENT_QUOTES, 'UTF-8'), $text);
        $template = preg_replace('/\{\{!.*?\}\}/s', '', $template);
        $out = '';
        while (preg_match('/\{\{([#^])\s*(\w+)\s*\}\}/', $template, $open, PREG_OFFSET_CAPTURE)) {
            $name = $open[2][0];
            $out .= $values(substr($template, 0, $open[0][1]));
            $rest = substr($template, $open[0][1] + strlen($open[0][0]));
            // Find the tag that closes this section, stepping over any section of the same name inside it.
            [$depth, $from, $end] = [1, 0, 0];
            while ($depth && preg_match('/\{\{([#^\/])\s*' . $name . '\s*\}\}/', $rest, $tag, PREG_OFFSET_CAPTURE, $from)) {
                $depth += $tag[1][0] === '/' ? -1 : 1;
                $end = $tag[0][1];
                $from = $end + strlen($tag[0][0]);
            }
            if ($depth) {
                throw new RuntimeException("The template never closes {{#$name}}");
            }
            $inner = substr($rest, 0, $end);
            $template = substr($rest, $from);
            $value = mustache_value($name, $stack);
            $shown = !in_array($value, [null, false, '', [], 0, '0'], true);
            if ($open[1][0] === '^') {
                $out .= $shown ? '' : mustache($inner, $stack);
            } else if ($shown && is_array($value) && array_is_list($value)) {
                foreach ($value as $item) {
                    $out .= mustache($inner, [...$stack, $item]);
                }
            } else if ($shown) {
                $out .= mustache($inner, [...$stack, $value]);
            }
        }
        return $out . $values($template);
    }

    require $plugin . '/classes/my_courses.php';
    require $plugin . '/classes/grades.php';
    $card = [\local_ignite\grades::class, 'card'];
    $facts = ['audience' => 'Grades 9–12', 'weeks' => '6', 'topic' => 'Civics & Careers', 'summary' => '',
        'teachers' => [['name' => 'Anisa Chandra']]];
    $impact = ['id' => 34, 'name' => 'Social Impact and Project Development', 'url' => '#grades-34'];

    // A course with a grade.
    $graded = $card($impact, $facts, 'impact.webp', 'A-');
    check($graded['graded'] && $graded['grade'] === 'A-' && !$graded['ungraded'], 'A course with a grade shows its letter');
    check($graded['chips'] === [['text' => 'Grades 9–12', 'topic' => false], ['text' => '6 weeks', 'topic' => false],
        ['text' => 'Civics & Careers', 'topic' => true]] && $graded['haschips'], 'The catalog’s facts are shown as chips, as on Home');
    check($graded['teachers'] === [['name' => 'Anisa Chandra']] && $graded['hasteachers'], 'A card lists the course’s teachers');
    check($graded['haslink'] && $graded['url'] === '#grades-34', 'The course’s name opens the person’s grades in it');

    // Moodle has no letter to give: nothing marked yet, or a grade the viewer may not see.
    foreach (['-', '', ' '] as $none) {
        $waiting = $card($impact, $facts, 'impact.webp', $none);
        check(!$waiting['graded'] && $waiting['grade'] === '' && $waiting['ungraded'] && $waiting['nograde'] === 'No Grade Yet',
            'A course with no grade to show (“' . $none . '”) says “No Grade Yet”');
    }

    // A course the person teaches has no grade of theirs, and a course the viewer may not open is not a link.
    $taught = $card(['id' => 34, 'name' => 'Social Impact and Project Development', 'url' => '#gradebook-34'], $facts, 'impact.webp', null);
    check(!$taught['graded'] && !$taught['ungraded'], 'A course the person teaches shows no grade and no “No Grade Yet”');
    $closed = $card(['id' => 11, 'name' => 'Leadership, Teamwork & Conflict Resolution', 'url' => ''], [], 'leadership.webp', 'B+');
    check(!$closed['haslink'] && !$closed['hasteachers'] && !$closed['haschips'], 'A card copes with no link, no teachers and no facts');

    // The person's own certificate for a course they have finished.
    $certified = $card($impact + ['certificate' => '#certificate-34'], $facts, 'impact.webp', 'A-');
    check($certified['certificate'] === ['label' => 'Get Certificate', 'url' => '#certificate-34'] && $graded['certificate'] === false,
        'A finished course offers its certificate beside the grade');
    check((bool)preg_match('~<a class="ignite-course__go" href="#certificate-34" target="_blank">Get Certificate</a>\s*<p class="ignite-course__grade">~',
        mustache(file_get_contents($plugin . '/templates/grades.mustache'), [['groups' => [['key' => 'taking', 'title' => 'Mine', 'courses' => [$certified]]]]])),
        'Get Certificate is drawn before the grade');

    // The page, as the template draws it.
    $html = mustache(file_get_contents($plugin . '/templates/grades.mustache'), [['groups' => [
        ['key' => 'taking', 'title' => 'Courses I am taking', 'courses' => [$graded, $card($impact + [], $facts, 'impact.webp', '-'), $closed]],
        ['key' => 'teaching', 'title' => 'Courses I am teaching', 'courses' => [$taught]]]]]);
    check(substr_count($html, '<article class="ignite-course"') === 4 && substr_count($html, '<section class="ignite-courses"') === 2,
        'The page has a card for each course, under a heading for each of the two lists');
    check(str_contains($html, '<p class="ignite-course__grade"><span class="visually-hidden">Grade: </span>A-</p>') &&
        str_contains($html, '<p class="ignite-course__grade"><span class="visually-hidden">Grade: </span>B+</p>') &&
        substr_count($html, 'ignite-course__grade') === 2, 'A letter grade stands on each graded card, named for screen readers');
    check(substr_count($html, '<p class="ignite-course__nograde">No Grade Yet</p>') === 1, 'The ungraded course says so once, and the taught course says nothing');
    check(!preg_match('/ignite-course__(go|step|progress|status)|ignite-trail|Jump Back In|Last Opened/', $html),
        'The cards have no button, no “Last Opened” and no trail');
    check(str_contains($html, '<a href="#grades-34">Social Impact and Project Development</a>') &&
        str_contains($html, '<h3 id="ignite-grade-taking-11">Leadership, Teamwork &amp; Conflict Resolution</h3>') &&
        str_contains($html, '<a href="#gradebook-34">'), 'A name is a link where there is somewhere to go, and plain text where there is not');
    check(str_contains($html, 'id="ignite-grade-taking-34"') && str_contains($html, 'id="ignite-grade-teaching-34"'),
        'A course in both lists has a different id on each card');
    check(substr_count($html, '<p class="ignite-course__teachers"><span>Anisa Chandra</span></p>') === 3,
        'A course developer’s name is plain text, not a link to their profile');

    // The plugin's own files agree with the class.
    $hooks = file_get_contents($plugin . '/db/hooks.php');
    check(str_contains($hooks, "'\\local_ignite\\grades::footer'"), 'Moodle is told to call the cards at the foot of a page');
    $styles = file_get_contents($plugin . '/styles.css');
    check((bool)preg_match('/#page-grade-report-overview-index\.course-1 \.header-button-group \{ display: none !important; \}/', $styles),
        'The Message button beside the name is left out on the Grades page');
    check((bool)preg_match('/#page-grade-report-overview-index:has\(\.ignite-grades\) \[role="main"\] > :is\(\.table-responsive, h2\) \{ display: none; \}/', $styles),
        'Moodle’s tables are left out only while the cards are on the page');
    $cards = file_get_contents($plugin . '/my-courses.css');
    check((bool)preg_match('/\.ignite-course__grade \{[^}]*background: var\(--orange\); color: #fff;[^}]*"Rammetto One"/', $cards) &&
        str_contains($cards, '--orange: #f07b2a;'), 'The letter grade is a white Rammetto One letter in a box of Ignite’s orange');
    fwrite(STDERR, "All Grades page checks passed.\n");
}
