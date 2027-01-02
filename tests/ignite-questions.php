<?php
// Checks the questions inside the lessons without a Moodle site: which ones a page gets, and that every course file is whole.
// Run with: php tests/ignite-questions.php
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $plugin = __DIR__ . '/../moodle/local/ignite';
    require $plugin . '/classes/access.php';
    require $plugin . '/classes/questions.php';
    $checks = 0;
    function same($is, $should, string $message): void {
        global $checks;
        if ($is !== $should) {
            throw new RuntimeException('FAIL ' . $message . ': ' . json_encode($is) . ' and not ' . json_encode($should));
        }
        $checks++;
    }
    use local_ignite\questions;

    // Which questions a page gets.
    $lessons = [7 => ['pages' => [30 => ['a'], 31 => ['b']]], 8 => ['sets' => ['c']], 9 => ['slides' => ['p1'], 'links' => [], 'sets' => ['d']]];
    same(questions::activity($lessons, 7, 31), ['sets' => ['b']], 'A chapter gets its own questions');
    same(questions::activity($lessons, 7, 32), null, 'A chapter without questions gets none');
    same(questions::activity($lessons, 7, 0), null, 'Nor does a book with no chapter open');
    same(questions::activity($lessons, 8, 0), ['sets' => ['c']], 'A page gets its questions');
    same(questions::activity($lessons, 9, 0), $lessons[9], 'A slideshow gets its slides too');
    same(questions::activity($lessons, 10, 0), null, 'An activity without questions gets none');
    same(questions::course($lessons, [8, 10]), ['blocks' => [8 => ['c']]], 'The course page gets the questions of the texts on it');
    same(questions::course($lessons, [10]), null, 'A week this person cannot see gives nothing away');
    same(questions::course($lessons, []), null, 'A course page without texts');

    // Every course file: what questions.js needs to show a question and to answer every tap.
    $total = 0;
    $files = glob($plugin . '/questions/*.json');
    same(count($files), 12, 'Each of the twelve courses has its questions');
    foreach ($files as $file) {
        foreach (json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR) as $id => $lesson) {
            $where = basename($file) . ' ' . $id;
            same(is_int($id) && isset($lesson['pages']) !== isset($lesson['sets']), true, "$where is one kind of lesson");
            foreach (isset($lesson['pages']) ? array_merge(...array_values($lesson['pages'])) : $lesson['sets'] as $set) {
                if (isset($lesson['slides'])) {
                    same(in_array($set['slide'], $lesson['slides'], true), true, "$where asks on a slide it has");
                }
                same(count($set['questions']), 3, "$where has three questions in a box");
                foreach ($set['questions'] as $question) {
                    $total++;
                    $ask = $where . ' "' . $question['ask'] . '"';
                    $choices = $question['choices'];
                    $right = count(array_filter($choices, fn(array $choice): bool => !empty($choice['right'])));
                    same([count($choices), count(array_unique(array_column($choices, 'text')))], [4, 4], "$ask has four different answers");
                    same(trim($question['why']) !== '', true, "$ask says why it is right");
                    if ($question['kind'] === 'order') {
                        $places = array_column($choices, 'place');
                        sort($places);
                        same($places, [1, 2, 3, 4], "$ask has one order");
                        same(trim($question['hint']) !== '', true, "$ask gives a hint");
                        continue;
                    }
                    same($question['kind'] === 'one' ? $right === 1 : $question['kind'] === 'all' && $right > 1 && $right < 4, true, "$ask has the right number of right answers");
                    foreach ($choices as $choice) {
                        same(!empty($choice['right']) || trim($choice['why'] ?? '') !== '', true, "$ask says why \"{$choice['text']}\" is wrong");
                    }
                }
            }
        }
    }
    same($total, 960, 'No question went missing');

    // The six open courses have every question in the site's 14 languages, in src/translate/questions/, and the words of the box with the site's own.
    $languages = glob(__DIR__ . '/../src/translate/questions/*.json');
    same(count($languages), 14, 'The questions come in 14 languages');
    $box = ['Try It', 'That’s Right!', 'Not Quite', 'Check My Answer', 'There’s more to find.', 'Pick all the right answers.', 'Tap them in order.',
        'Next Slide', 'Slide {1} of {2}', 'Full Screen', 'Next Question', 'Skip', 'Back', '{1} of {2}', 'Watch the Video'];
    foreach ($languages as $file) {
        $words = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        $own = json_decode(file_get_contents(dirname($file, 2) . '/' . basename($file)), true, 512, JSON_THROW_ON_ERROR);
        foreach ($box as $word) {
            same(trim($own[$word] ?? '') !== '', true, basename($file) . " has the words \"$word\"");
        }
        foreach ([11, 16, 22, 25, 31, 33] as $course) {
            foreach (json_decode(file_get_contents("$plugin/questions/$course.json"), true) as $lesson) {
                foreach (isset($lesson['pages']) ? array_merge(...array_values($lesson['pages'])) : $lesson['sets'] as $set) {
                    foreach ($set['questions'] as $question) {
                        $ask = basename($file) . ' "' . $question['ask'] . '"';
                        $texts = array_merge([$question['ask'], $question['why'], $question['hint'] ?? null], array_column($question['choices'], 'why'));
                        $answers = array_map(fn(array $choice): string => trim($words[$choice['text']] ?? ''), $question['choices']);
                        same(count(array_unique(array_filter($answers, 'strlen'))), 4, "$ask has four different answers");
                        foreach (array_filter($texts) as $text) {
                            same(trim($words[$text] ?? '') !== '', true, "$ask is missing \"$text\"");
                        }
                    }
                }
            }
        }
    }

    // Every word the script uses is sent and exists, the switch has its words, and the questions come after the slideshow.
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';
    preg_match_all('/\btext\.(\w+)/', preg_replace('/choice\.text|link\.text/', '', file_get_contents($plugin . '/questions.js')), $used);
    preg_match('/\$words = \[(.*?)\]/', file_get_contents($plugin . '/classes/questions.php'), $sent);
    $sent = array_map(fn(string $word): string => trim($word, " '"), explode(',', $sent[1]));
    $used = array_values(array_unique($used[1]));
    sort($sent);
    sort($used);
    same($sent, $used, 'The page sends the words the script uses');
    foreach ($sent as $word) {
        same(isset($string['try_' . $word]), true, "The word try_$word exists");
    }
    same(in_array('questions', local_ignite\access::FEATURES, true) && isset($string['questions'], $string['questions_desc']), true, 'The switch has a name');
    require $plugin . '/db/hooks.php';
    $order = array_column(array_map(fn(array $one): array => $one + ['priority' => 100], $callbacks), 'priority', 'callback');
    same($order['\local_ignite\questions::footer'] < $order['\local_ignite\first_lesson::footer'], true, 'The questions come after the slideshow');

    echo "OK: $checks checks, $total questions\n";
}
