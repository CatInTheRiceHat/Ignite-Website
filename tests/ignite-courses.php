<?php
// Checks Home's course panels without a Moodle site: the plugin's own class runs against stand-ins for the two
// Moodle functions it calls here, and the plugin's own template is filled in by a small Mustache reader.
// Run with: php tests/ignite-courses.php
// With --preview it first rewrites the pages in moodle/preview/courses/ from the same sample learners.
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
        throw new RuntimeException("The template uses {{{$name}}}, which the panel data does not supply");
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

    /** A section as the plugin counts it: what can be opened in it, and how much of the tracked work is done. */
    function section(string $name, int $activities, int $tracked = 0, int $done = 0, bool $locked = false): array {
        static $cmid = 100;
        static $number = 0;
        $cmids = [];
        for ($count = 0; $count < $activities; $count++) {
            $cmids[] = ++$cmid;
        }
        return ['name' => $name, 'url' => '#section-' . $number++, 'locked' => $locked,
            'activities' => $activities, 'tracked' => $tracked, 'done' => $done, 'cmids' => $cmids];
    }

    /** dashboard::course()'s reading of a course. */
    function course(int $id, string $name, array $more = []): array {
        return $more + ['id' => $id, 'name' => $name, 'url' => '#course-' . $id, 'known' => false, 'complete' => false, 'next' => false];
    }

    require $plugin . '/classes/my_courses.php';
    $panel = [\local_ignite\my_courses::class, 'panel'];
    $trail = [\local_ignite\my_courses::class, 'trail'];
    $art = static fn(string $file): string => '../../../public/courses/' . rawurlencode($file);

    // Section names as the live courses write them.
    foreach ([
        'Week 1: What Makes a Leader?' => ['Week 1', 'What Makes a Leader?'],
        'WEEK 1: 🔭 Thinking Like an Astronomer' => ['WEEK 1', '🔭 Thinking Like an Astronomer'],
        'Week 1 - What is AI?' => ['Week 1', 'What is AI?'],
        'Week 1 | How the Stock Market Works' => ['Week 1', 'How the Stock Market Works'],
        'Week 1 · Marketing Fundamentals' => ['Week 1', 'Marketing Fundamentals'],
        'Week #1: The Idea' => ['Week #1', 'The Idea'],
        'Module 1:  Introduction to Scientific Research 🌱' => ['Module 1', 'Introduction to Scientific Research 🌱'],
        'Week 1: Stress Management | Part 1: Cause' => ['Week 1', 'Stress Management | Part 1: Cause'],
        'Week 4: Education & Training Pathways — How Do You Get There' => ['Week 4', 'Education & Training Pathways — How Do You Get There'],
        'Week 12 – Review' => ['Week 12', 'Review'],
        'Week One – Self-Direction & Your Current Patterns' => ['Week One', 'Self-Direction & Your Current Patterns'],
        'Week Five – Practice, Skillbuilding, & Tools' => ['Week Five', 'Practice, Skillbuilding, & Tools'],
        'Week One Recap' => ['Week One Recap', ''],
        'Start Here – Welcome to the Course' => ['Start Here – Welcome to the Course', ''],
        'Start Here' => ['Start Here', ''],
        'Chapter 1' => ['Chapter 1', ''],
        'Week 6' => ['Week 6', ''],
        '7 December - 13 December' => ['7 December - 13 December', ''],
        '🚀 Before We Launch' => ['🚀 Before We Launch', ''],
        'Top 5 tips - for you' => ['Top 5 tips - for you', ''],
    ] as $name => $parts) {
        check(\local_ignite\my_courses::label($name) === $parts, "“{$name}” is labelled “{$parts[0]}”");
    }

    // A learner partway through Economics, which tracks completion: week 1 finished, three things done in week 2.
    $economics = [section('Start Here', 1), section('Week 1: Wants vs Needs, Scarcity and Opportunity Cost', 9, 9, 9),
        section('Week 2: Supply, Demand, and Prices', 9, 9, 3), section('Week 3: Earning Money', 9, 9, 0),
        section('Week 4: Budgeting and Saving', 9, 9, 0), section('Week 5: Banking, Credit, and Smart Shopping', 9, 9, 0),
        section('Week 6: Putting It All Together', 9, 9, 0)];
    $facts = ['audience' => 'Grades 4–8', 'weeks' => '6', 'topic' => 'Money & Business', 'summary' => '',
        'teachers' => [['name' => 'Nikhil Tadepalli']]];
    $midway = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'done' => 12, 'total' => 54,
        'next' => ['url' => '#submit-money-lab-2', 'name' => 'Submit Money Lab 2', 'cmid' => $economics[2]['cmids'][3]]]),
        $facts, $art('Financial Literacy & Economics.webp'), $economics, null);
    $whole = $trail($economics, 2, true, false);
    check(array_column($whole, 'state') === ['open', 'done', 'partial', 'ahead', 'ahead', 'ahead', 'ahead'],
        'Each week of a tracked course is done, part done, or still ahead; a section with nothing to tick off is simply open');
    check(array_column($whole, 'note') === ['1 activity', 'Done', '3 of 9 done', '9 to do', '9 to do', '9 to do', '9 to do'],
        'Each stop says how much of its tracked work is done');
    check(array_keys(array_filter(array_column($whole, 'here'))) === [2] && $whole[2]['heretext'] === 'You Are Here',
        'On the whole trail the learner is at week 2');
    check(array_column($whole, 'litin') === [false, true, true, false, false, false, false] &&
        array_column($whole, 'litout') === [true, true, false, false, false, false, false],
        'The trail is lit from the start as far as the week the learner is at, and no further');
    check(array_column($midway['stops'], 'label') === ['Week 2', 'Week 3', 'Week 4'] && $midway['stops'] === array_slice($whole, 2, 3) &&
        $midway['stops'][0]['here'] && $midway['stops'][0]['heretext'] === 'You Are Here',
        'The card shows three stops: the week that holds the learner’s next activity, and the two after it');
    check($midway['before'] && $midway['after'] && $midway['stops'][0]['litin'] && !$midway['stops'][0]['litout'],
        'The card knows the trail goes on before and after its three stops, and the way in is lit');
    check($midway['step'] === ['label' => 'Up Next', 'name' => 'Submit Money Lab 2'] &&
        $midway['action'] === ['label' => 'Continue', 'url' => '#submit-money-lab-2', 'quiet' => false],
        'The button carries on at the next activity');
    check($midway['progress'] === '12 of 54 activities done' && !$midway['complete'], 'The panel gives Moodle’s own count for the whole course');
    check($midway['chips'] === [['text' => 'Grades 4–8', 'topic' => false], ['text' => '6 weeks', 'topic' => false],
        ['text' => 'Money & Business', 'topic' => true]], 'The catalog’s facts are shown as chips');
    check($whole[1]['label'] === 'Week 1' && $whole[1]['title'] === 'Wants vs Needs, Scarcity and Opportunity Cost' &&
        $whole[0]['hastitle'] === false, 'A stop shows the week, with the rest of the section’s name under it');
    check($midway['trailname'] === 'Your Path Through Intro to Economics & Financial Literacy', 'The trail is named for screen readers');
    check($midway['marked'] === true, 'A trail with a “you are here” keeps room for it above the stops');

    // The same course on day one.
    $fresh = array_map(static fn(array $section): array => ['done' => 0] + $section, $economics);
    $firstday = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'done' => 0, 'total' => 54,
        'next' => ['url' => '#slideshow-1', 'name' => 'Week 1 Slideshow: Every Choice Has a Cost', 'cmid' => $economics[1]['cmids'][0]]]),
        $facts, $art('Financial Literacy & Economics.webp'), $fresh, null);
    check($firstday['action']['label'] === 'Start' && $firstday['progress'] === '0 of 54 activities done' &&
        array_column($firstday['stops'], 'label') === ['Week 1', 'Week 2', 'Week 3'] && $firstday['stops'][0]['here'],
        'A learner who has done nothing yet is offered a start, at week 1');
    check($firstday['stops'][0]['litin'] && !$firstday['stops'][0]['litout'] && $firstday['before'] && $firstday['after'],
        'On day one the trail is lit only as far as week 1');

    // Finished, as Moodle's own course rules have it.
    $allofit = array_map(static fn(array $section): array => ['done' => $section['tracked']] + $section, $economics);
    $finished = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'complete' => true, 'done' => 54, 'total' => 54,
        'next' => ['url' => '#mission', 'name' => 'A mission', 'cmid' => 0]]), $facts, $art('Financial Literacy & Economics.webp'), $allofit, null);
    check($finished['progress'] === 'Course Complete' && $finished['complete'] && $finished['step'] === false &&
        $finished['action'] === ['label' => 'Review Course', 'url' => '#course-16', 'quiet' => true],
        'A finished course says so and offers a quiet way back in');
    check($finished['certificate'] === false, 'A finished course with no certificate of its own offers none');
    $rewarded = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'complete' => true, 'done' => 54, 'total' => 54]),
        $facts, $art('Financial Literacy & Economics.webp'), $allofit, null, '#certificate-16');
    check($rewarded['certificate'] === ['label' => 'Get Certificate', 'url' => '#certificate-16'] && $rewarded['action']['quiet'],
        'A finished course offers its certificate first');
    $grown = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'done' => 54, 'total' => 55]),
        $facts, $art('Financial Literacy & Economics.webp'), $economics, null, '#certificate-16');
    check($grown['certificate'] && $grown['action']['quiet'] && !$grown['complete'], 'A certificate stays when a lesson is added to the course later');
    check(array_column($finished['stops'], 'label') === ['Week 4', 'Week 5', 'Week 6'] && $finished['before'] && !$finished['after'] &&
        array_column($finished['stops'], 'state') === ['done', 'done', 'done'] && !in_array(true, array_column($finished['stops'], 'here'), true) &&
        array_column($finished['stops'], 'litin') === [true, true, true] && array_column($finished['stops'], 'litout') === [true, true, false],
        'A finished course shows the end of its trail, lit all the way, with no “you are here”');

    // A course with no completion tracking: Moodle only knows what the learner last opened.
    $impact = [section('Introduction', 1), section('Week #1: The Idea', 7), section('Week #2: Making A Website', 4),
        section('Week #3: Planning An Event', 3), section('Week #4: Post-Event Expansion', 2), section('Week #5: Fundraising', 2),
        section('Week #6: Expanding Community Presence', 3)];
    // The one thing in this course's introduction is its Announcements forum, which is no part of the work.
    $impact[0]['notices'] = 1;
    $impactfacts = ['audience' => 'Grades 9–12', 'weeks' => '6', 'topic' => 'Civics & Careers', 'summary' => '',
        'teachers' => [['name' => 'Anisa Chandra']]];
    $last = ['cmid' => $impact[2]['cmids'][2], 'name' => 'Week #2 Reader · Web Page Outline', 'url' => '#web-page-outline'];
    $visited = $panel(course(34, 'Social Impact and Project Development', ['next' => ['url' => '#first', 'name' => 'Week #0 Reader', 'cmid' => $impact[0]['cmids'][0]]]),
        $impactfacts, $art('Project and Nonprofit Building.webp'), $impact, $last);
    check($visited['step'] === ['label' => 'Last Opened', 'name' => 'Week #2 Reader · Web Page Outline'] &&
        $visited['action'] === ['label' => 'Jump Back In', 'url' => '#web-page-outline', 'quiet' => false],
        'Without tracking, the button goes back to what the learner last opened, not to the course’s first activity');
    check(array_column($visited['stops'], 'label') === ['Week #2', 'Week #3', 'Week #4'] &&
        $visited['stops'][0]['here'] && $visited['stops'][0]['heretext'] === 'You Were Here' &&
        !in_array(true, array_merge(array_column($visited['stops'], 'litin'), array_column($visited['stops'], 'litout')), true),
        'Without tracking the stops start where the learner last was and nothing is lit, because nothing is proved');
    check($visited['progress'] === '21 activities' && array_unique(array_column($visited['stops'], 'state')) === ['open'] &&
        $visited['stops'][0]['note'] === '4 activities', 'Without tracking the card and each stop just say how much there is');
    $teaching = $panel(course(16, 'Intro to Economics & Financial Literacy'), $facts, '', $economics, null);
    check($teaching['progress'] === '54 activities', 'Someone whose own progress Moodle does not track, such as its teacher, sees what a learner’s count is out of');
    $bare = $panel(course(12, 'Onshape 3D CAD Foundations'), [], '', [['notices' => 1] + section('General', 1)], null);
    check($bare['progress'] === 'Nothing here yet', 'A course with nothing but Announcements says so');
    check($visited['teachers'] === [['name' => 'Anisa Chandra']] && $visited['hasteachers'], 'A course lists its teachers');
    $unvisited = $panel(course(34, 'Social Impact and Project Development', ['next' => ['url' => '#first', 'name' => 'Week #0 Reader', 'cmid' => $impact[0]['cmids'][0]]]),
        $impactfacts, $art('Project and Nonprofit Building.webp'), $impact, null);
    check($unvisited['step'] === false && $unvisited['action'] === ['label' => 'Start', 'url' => '#course-34', 'quiet' => false] &&
        !in_array(true, array_column($unvisited['stops'], 'here'), true) && $unvisited['marked'] === false &&
        array_column($unvisited['stops'], 'label') === ['Introduction', 'Week #1', 'Week #2'] && !$unvisited['before'] && $unvisited['after'],
        'With no tracking and nothing on record, the button says Start and opens the course, and the stops are its first three, none marked');

    // A long course, part of it not written yet.
    $research = [section('Getting Started ▶️', 2), section('Module 1:  Introduction to Scientific Research 🌱', 6),
        section('Module 2: Reading Scientific Literature 🌱', 5), section('Module 3: Research Ethics🌱', 7),
        section('Module 4: Experimental Design 🌱', 12), section('Module 5: Neuroscience Research Techniques🌱', 9),
        section('Module 6: Data Collection 🌱', 6), section('Module 7: Data Management🌱', 1),
        section('Module 8: Descriptive Statistics', 0), section('Module 9: Inferential Stastics', 0)];
    $long = $panel(course(32, 'Scientific Research & Data Analysis'), ['audience' => 'Grades 9–12', 'weeks' => '', 'topic' => 'Science',
        'teachers' => [['name' => 'Daniya Shivapur']]],
        $art('Science Research.webp'), $research, ['cmid' => $research[7]['cmids'][0], 'name' => 'Data Management Plan', 'url' => '#data-management-plan']);
    check(array_column($long['stops'], 'label') === ['Module 7', 'Module 8', 'Module 9'] && $long['stops'][0]['here'] && $long['before'] && !$long['after'],
        'Near the end of a course the three stops are its last three');
    check($long['stops'][1]['state'] === 'empty' && $long['stops'][1]['note'] === 'Nothing here yet' && !$long['stops'][1]['haslink'] &&
        $long['stops'][1]['url'] === '' && $long['stops'][0]['note'] === '1 activity' && $long['stops'][0]['haslink'],
        'A section with nothing in it yet says so and is not a link');
    $shown = [\local_ignite\my_courses::class, 'shown'];
    $short = $trail([section('Week 1: One', 2), section('Week 2: Two', 2)], null, false, false);
    check($shown($short, false) === [$short, false, false], 'A course with fewer than three sections shows them all');
    check(array_column($shown($trail($economics, null, true, false), false)[0], 'label') === ['Week 2', 'Week 3', 'Week 4'],
        'When Moodle names no next activity, the stops start at the last week with work done');
    check(array_column($long['chips'], 'text') === ['Grades 9–12', 'Science'], 'A fact the catalog does not have is left out');

    // Sections Moodle holds back, and courses the plugin can say little about.
    $locked = $trail([section('Week 1: Open', 3, 3, 3), section('Week 2: Held back', 3, 3, 0, true)], null, true, false);
    check($locked[1]['state'] === 'locked' && $locked[1]['note'] === 'Not open yet' && !$locked[1]['haslink'] && $locked[0]['state'] === 'done',
        'A section Moodle has not opened yet says so and is not a link');
    check($locked[0]['litout'] === false && $locked[1]['litin'] === false, 'With no next activity the trail is lit only up to the last week with work done');
    $blocked = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'done' => 9, 'total' => 54]), $facts, '', $economics, $last);
    check($blocked['action'] === ['label' => 'Open Course', 'url' => '#course-16', 'quiet' => false] && $blocked['step'] === false,
        'When Moodle will not name a next activity in a tracked course with work already done, the button opens the course');
    $unstarted = $panel(course(16, 'Intro to Economics & Financial Literacy', ['known' => true, 'done' => 0, 'total' => 54]), $facts, '', $economics, null);
    check($unstarted['action'] === ['label' => 'Start', 'url' => '#course-16', 'quiet' => false] && $unstarted['step'] === false,
        'With nothing done yet, that button says Start');
    $bare = $panel(course(12, 'Onshape 3D CAD Foundations'), [], '', [], null);
    check($bare['hasstops'] === false && $bare['haschips'] === false && $bare['hasteachers'] === false && $bare['action']['label'] === 'Start',
        'A course with no sections to show, no catalog facts and no listed teacher still gets a panel');

    // The plugin's own template, filled in.
    $template = file_get_contents($plugin . '/templates/my_courses.mustache');
    $page = static fn(array $panels): string => mustache($template, [['title' => get_string('yourcourses', 'local_ignite'),
        'catalogurl' => '#catalog', 'cataloglabel' => get_string('explorecourses', 'local_ignite'), 'courses' => $panels,
        // With no courses the plugin hands over its first-course card instead, here as a learner gets it.
        'first' => $panels ? false : \local_ignite\my_courses::first('../../local/ignite/pix/first-course.jpg', '#catalog')]]);
    $html = $page([$midway, $visited]);
    check(substr_count($html, '<article class="ignite-course"') === 2 && substr_count($html, '<li class="ignite-trail__stop') === 6 &&
        substr_count($html, '<img class="ignite-course__art"') === 2,
        'The template draws a card for each course, with its picture and its three stops');
    check(substr_count($html, '<div class="ignite-trail is-marked has-before has-after">') === 2 &&
        str_contains($page([$finished]), '<div class="ignite-trail has-before">'),
        'The template marks a trail that goes on before or after the stops shown');
    check(substr_count($html, 'aria-current="step"') === 2 && substr_count($html, 'is-here') === 2 &&
        str_contains($html, '<span class="ignite-trail__here">You Are Here</span>') && str_contains($html, '<span class="ignite-trail__here">You Were Here</span>'),
        'The stop the learner is at is marked for people and for screen readers');
    check(str_contains($html, 'Intro to Economics &amp; Financial Literacy') && !str_contains($html, 'Economics & Financial'),
        'Names are escaped on their way into the page');
    check(str_contains($html, '<p class="ignite-course__teachers"><span>Nikhil Tadepalli</span></p>') &&
        str_contains($html, '<p class="ignite-course__teachers"><span>Anisa Chandra</span></p>') &&
        !str_contains(file_get_contents($plugin . '/classes/course_catalog.php'), '/user/view.php') &&
        !str_contains(file_get_contents($plugin . '/catalog.js'), 'teacher.url'),
        'A course developer’s name is plain text: no card leads to their profile');
    check(str_contains(file_get_contents($plugin . '/my-courses.css'),
        '.ignite-trail.is-marked, .ignite-courses__list:has(.ignite-trail.is-marked) .ignite-trail { --lead: calc(1.75 * var(--u)); }'),
        'Where one card has a “you are here”, every card keeps the room for it, so the stops line up from card to card');
    check(str_contains($html, '<a class="ignite-course__go" href="#submit-money-lab-2">Continue</a>') &&
        str_contains($page([$finished]), '<a class="ignite-course__go is-quiet" href="#course-16">Review Course</a>') &&
        str_contains($page([$finished]), 'class="ignite-course__progress is-complete">Course Complete</p>'),
        'The button and the progress line are drawn as the panel says');
    check((bool)preg_match('~<a class="ignite-course__go" href="#certificate-16" target="_blank">Get Certificate</a>\s*<a class="ignite-course__go is-quiet" href="#course-16">Review Course</a>~',
        $page([$rewarded])) && !str_contains($html . $page([$finished]), 'Get Certificate'), 'Get Certificate stands before the other button, and only where there is one to get');
    $emptystop = $page([$long]);
    check(substr_count($emptystop, '<span class="ignite-trail__body">') === 2 && substr_count($emptystop, '<a class="ignite-trail__body"') === 1,
        'Empty sections are drawn as plain text, the rest as links');
    foreach ([$html, $page([$finished]), $emptystop, $page([$bare])] as $drawn) {
        $document = new DOMDocument();
        libxml_use_internal_errors(true);
        $document->loadHTML('<?xml encoding="utf-8"?><body>' . $drawn . '</body>');
        $problems = array_filter(libxml_get_errors(), static fn($error) => !str_contains($error->message, 'Tag section invalid') &&
            !str_contains($error->message, 'Tag article invalid'));
        libxml_clear_errors();
        check(!$problems, 'The filled-in template is well-formed HTML' . ($problems ? ': ' . trim(reset($problems)->message) : ''));
    }
    check(!str_contains($page([$bare]), 'ignite-trail') && !str_contains($page([$bare]), 'ignite-course__chips') &&
        !str_contains($page([$bare]), 'ignite-course__teachers'), 'A course with no sections, facts or teachers leaves those parts out');

    // A learner with no courses: one card that points to the course list, and for staff the course buttons Moodle would give.
    $none = $page([]);
    check(substr_count($none, '<article class="ignite-course ignite-course--first"') === 1 && !str_contains($none, '<article class="ignite-course"') &&
        str_contains($none, '<h3 id="ignite-course-first">Add Your First Course</h3>') &&
        str_contains($none, '<img class="ignite-course__art" src="../../local/ignite/pix/first-course.jpg"') &&
        str_contains($none, '<a class="ignite-course__go" href="#catalog">Explore Courses</a>') && !str_contains($none, 'is-quiet') &&
        !str_contains($none, 'ignite-trail'),
        'A learner with no courses gets the first-course card, with its picture and a button to the course list');
    check(is_file($plugin . '/pix/first-course.jpg'), 'The first-course card has its picture in the plugin');
    check(str_contains($none, '<section class="ignite-courses is-first" aria-labelledby="ignite-course-first">') && !str_contains($none, 'ignite-courses__head') &&
        str_contains($html, '<section class="ignite-courses" aria-labelledby="ignite-courses-title">') && str_contains($html, 'ignite-courses__head'),
        'The first-course card stands on its own, and a learner’s courses keep their heading');
    $GLOBALS['OUTPUT'] = new class { public function render_from_template(string $name, array $data): string { return $name . ':' . ($data['first']['name'] ?? ''); } };
    \local_ignite\my_courses::$handed = ['first' => \local_ignite\my_courses::first('cover.jpg', '#catalog'), 'courses' => []];
    check(\local_ignite\my_courses::top() === 'local_ignite/my_courses:Add Your First Course' && \local_ignite\my_courses::$handed === [],
        'The first-course card is drawn at the top of Home, and only there');
    \local_ignite\my_courses::$handed = ['first' => false, 'courses' => [$midway]];
    check(\local_ignite\my_courses::top() === '' && \local_ignite\my_courses::$handed['courses'] === [$midway], 'A learner’s courses stay at the end of Home');
    \local_ignite\my_courses::$handed = [];
    check((bool)preg_match('/content->text = \\\\local_ignite\\\\my_courses::top\(\) \./', file_get_contents(dirname($plugin, 2) . '/blocks/ignite/block_ignite.php')),
        'The Ignite block puts that card before everything else on Home');
    $staffed = mustache($template, [['title' => 'Your Courses', 'catalogurl' => '#catalog', 'cataloglabel' => 'Explore Courses', 'courses' => [],
        'first' => \local_ignite\my_courses::first('cover.jpg', '#catalog', [['label' => 'Manage courses', 'url' => '#manage'], ['label' => 'Create course', 'url' => '#create']])]]);
    check(str_contains($staffed, '<a class="ignite-course__go is-quiet" href="#manage">Manage courses</a>') &&
        str_contains($staffed, '<a class="ignite-course__go is-quiet" href="#create">Create course</a>'),
        'Staff also get the course buttons Moodle would give them');
    check(!str_contains($html, 'ignite-course--first'), 'A learner with courses gets no first-course card');

    // The preview pages: the plugin's own template, styles and script, with these sample learners.
    $pages = [
        'index' => ['Two courses', [$midway, $visited]],
        'first-day' => ['First day', [$firstday]],
        'finished' => ['Finished', [$rewarded]],
        'three' => ['Three courses', [$midway, $visited, $long]],
        'none' => ['No courses', []],
    ];
    $stale = [];
    foreach ($pages as $file => [$label, $panels]) {
        $links = '';
        foreach ($pages as $other => [$otherlabel]) {
            $links .= ' <a href="' . $other . '.html"' . ($other === $file ? ' aria-current="page"' : '') . '>' . $otherlabel . '</a>';
        }
        $document = '<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Home course panels preview: ' . $label . '</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&amp;family=Poppins:wght@600;700&amp;display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../../local/ignite/my-courses.css">
    <link rel="stylesheet" href="../fuse-home/preview.css">
    <style>.preview-nav { flex-wrap: wrap; height: auto; min-height: 60px; padding-block: .5rem; gap: .25rem 1.25rem; }</style>
</head>
<body id="page-my-index">
    <!-- Written by "php tests/ignite-courses.php --preview" from the plugin\'s own template and sample learners. Change those, not this page. -->
    <nav class="preview-nav" aria-label="Sample learners">Home preview' . $links . '</nav>
    <main class="preview-page">
        <div class="preview-block">This month’s fuse and Timeline <span>unchanged, above</span></div>
' . $page($panels) . '        <div class="preview-block">This month’s badge <span>unchanged, below</span></div>
    </main>
</body>
</html>
';
        $path = __DIR__ . '/../moodle/preview/courses/' . $file . '.html';
        if (in_array('--preview', $argv, true)) {
            is_dir(dirname($path)) || mkdir(dirname($path), 0755, true);
            file_put_contents($path, $document);
        }
        if (!is_file($path) || file_get_contents($path) !== $document) {
            $stale[] = $file . '.html';
        }
    }
    // The first lesson, which opens by itself on a learner's first visit to a course.
    require $plugin . '/classes/first_lesson.php';
    $first = [\local_ignite\first_lesson::class, 'pick'];
    $lessons = [['id' => 1, 'url' => '/labs', 'number' => 0], ['id' => 2, 'url' => '', 'number' => 1],
        ['id' => 3, 'url' => '/reader', 'number' => 1], ['id' => 4, 'url' => '/quiz', 'number' => 2]];
    check($first($lessons, [])['id'] === 3, 'The first lesson skips what sits above Week 1 and text that cannot be opened');
    check($first($lessons, [1])['id'] === 3, 'Opening something above Week 1 does not count as a first lesson');
    check($first($lessons, [4]) === null && $first($lessons, [3]) === null, 'Nobody who has opened a lesson is sent anywhere');
    check($first([$lessons[0]], []) === null && $first([], []) === null, 'A course with no lessons opens as usual');
    $slides = [\local_ignite\first_lesson::class, 'slides'];
    check($slides('https://docs.google.com/presentation/d/' . str_repeat('a1-_', 6) . '/edit?usp=sharing') ===
        'https://docs.google.com/presentation/d/' . str_repeat('a1-_', 6) . '/embed', 'A Google slideshow is shown on the page');
    check($slides('https://kahoot.it/x') === '' && $slides('https://evil.example/https://docs.google.com/presentation/d/' . str_repeat('a', 30)) === '',
        'No other address is shown on the page');
    check(!$stale, 'The preview pages match the template and these samples' . ($stale ? ' (run with --preview to rewrite ' . implode(', ', $stale) . ')' : ''));
    fwrite(STDERR, "All course panel checks passed\n");
}
