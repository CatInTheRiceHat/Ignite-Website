<?php
// Checks the quiz rule that hides a quiz's questions until a pass, without a Moodle site: its own code runs against the small stand-ins below.
// Run with: php tests/ignite-quiz-review.php
namespace mod_quiz {
    class quiz_settings {
        public function __construct(private \stdClass $quiz) {}
        public function get_quiz(): \stdClass { return $this->quiz; }
        public function view_url(): string { return '/mod/quiz/view.php?id=9'; }
    }
}
namespace mod_quiz\local {
    class access_rule_base {
        protected $quiz;
        public function __construct(protected $quizobj, protected $timenow) { $this->quiz = $quizobj->get_quiz(); }
    }
}
namespace mod_quiz\question {
    class display_options {
        public const DURING = 0x10000;
        public const IMMEDIATELY_AFTER = 0x01000;
        public const LATER_WHILE_OPEN = 0x00100;
        public const AFTER_CLOSE = 0x00010;
    }
}
namespace core\output { final class notification { public const NOTIFY_INFO = 'info'; } }

namespace {
    use mod_quiz\question\display_options as when;

    define('MOODLE_INTERNAL', true);
    define('MUST_EXIST', 2);
    const RULE = __DIR__ . '/../moodle/mod/quiz/accessrule/ignite';

    final class world {
        public static array $config = [];
        public static bool $staff = false;
        public static int $attempts = 0;
        public static int $used = 0;
        public static $grade = false;
        public static float $pass = 7.0;
        public static bool $placed = true;
        public static function reset(): void {
            [self::$config, self::$staff, self::$attempts, self::$used, self::$grade, self::$pass, self::$placed] = [[], false, 0, 0, false, 7.0, true];
        }
    }
    final class context_module { public static function instance(int $id): self { return new self(); } }
    final class gone extends Exception { public function __construct(public string $url, public string $words, public string $kind) { parent::__construct($words); } }
    function get_config(string $plugin, string $name) { return $plugin === 'quizaccess_ignite' ? world::$config[$name] ?? false : false; }
    function get_coursemodule_from_instance(string $module, int $id) { return world::$placed ? (object)['id' => 9, 'course' => 3] : false; }
    function has_any_capability(array $names, $context): bool { return world::$staff; }
    function quiz_update_effective_access(stdClass $quiz, int $userid): stdClass { return $quiz; }
    function quiz_get_user_attempts(int $quizid, int $userid): array { return array_fill(0, world::$used, new stdClass()); }
    function redirect($url, string $words, $delay, string $kind): void { throw new gone($url, $words, $kind); }
    function get_string(string $id, string $component, $a = null): string {
        static $string = null;
        if ($string === null) {
            require RULE . '/lang/en/quizaccess_ignite.php';
        }
        if ($component !== 'quizaccess_ignite' || !isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return str_replace('{$a}', (string)$a, $string[$id]);
    }
    $checks = 0;
    function check(bool $ok, string $what): void {
        global $checks;
        if (!$ok) {
            throw new RuntimeException("FAIL $what");
        }
        $checks++;
        echo "PASS $what\n";
    }
    /** The rule asks for mod/quiz/lib.php by its path, so give it an empty one. */
    $CFG = (object)['dirroot' => sys_get_temp_dir() . '/ignite-quiz-review-' . getmypid()];
    mkdir($CFG->dirroot . '/mod/quiz', 0700, true);
    file_put_contents($CFG->dirroot . '/mod/quiz/lib.php', '<?php');
    register_shutdown_function(static function () use ($CFG): void {
        unlink($CFG->dirroot . '/mod/quiz/lib.php');
        rmdir($CFG->dirroot . '/mod/quiz');
        rmdir($CFG->dirroot . '/mod');
        rmdir($CFG->dirroot);
    });
    $DB = new class {
        public function get_record(string $table, array $where, string $fields = '*', int $strict = 0) {
            if ($table === 'grade_items') {
                check($where === ['courseid' => 3, 'itemtype' => 'mod', 'itemmodule' => 'quiz', 'iteminstance' => 5, 'itemnumber' => 0],
                    'The pass mark is the quiz’s own');
                return (object)['id' => 40, 'gradepass' => (string)world::$pass, 'grademax' => '10.00000'];
            }
            return (object)['id' => 5, 'attempts' => world::$attempts];
        }
        public function get_field(string $table, string $field, array $where) {
            if ($table === 'grade_grades') {
                check($where === ['itemid' => 40, 'userid' => 7], 'Only the signed-in student’s own grade is read');
                return world::$grade;
            }
            return (string)(when::DURING | when::IMMEDIATELY_AFTER | when::LATER_WHILE_OPEN);
        }
    };
    $USER = (object)['id' => 7];
    $SCRIPT = '/mod/quiz/view.php';
    require RULE . '/rule.php';

    /** The quiz as Moodle's own loader would hand it over: its row, with the rule's settings on top. */
    function loaded(): stdClass {
        $quiz = (object)['id' => 5, 'attempts' => world::$attempts, 'reviewattempt' => 0x11100, 'reviewrightanswer' => 0x11100, 'reviewmarks' => 0x1100];
        foreach (quizaccess_ignite::get_extra_settings(5) as $name => $value) {
            $quiz->$name = $value;
        }
        return $quiz;
    }
    $shown = static fn(stdClass $quiz): bool => (bool)($quiz->reviewattempt & (when::IMMEDIATELY_AFTER | when::LATER_WHILE_OPEN));
    $rule = static fn(stdClass $quiz) => quizaccess_ignite::make(new mod_quiz\quiz_settings($quiz), time(), false);

    world::$used = 1;
    world::$grade = '0.00000';
    $quiz = loaded();
    check(!$shown($quiz) && $quiz->reviewrightanswer === 0, 'After a blank try at 0% the questions and right answers are hidden');
    check($quiz->reviewattempt === when::DURING && $quiz->reviewmarks === 0x1100, 'The questions still show during a try, and the score after it');
    check($rule($quiz)->description() === 'Once you score 70% or more, you can look back at the questions and answers.', 'The quiz page says when they can be seen');
    world::$grade = '6.99000';
    check(!$shown(loaded()), 'Just under the pass mark they stay hidden');
    world::$grade = '7.00000';
    $quiz = loaded();
    check($shown($quiz) && $quiz->reviewrightanswer === 0x11100 && $rule($quiz) === null, 'At the pass mark everything can be read again, and the rule says nothing');

    world::reset();
    check(!$shown(loaded()), 'With no grade yet they are hidden');
    [world::$attempts, world::$used, world::$grade] = [2, 1, '3.00000'];
    $quiz = loaded();
    check(!$shown($quiz) && str_contains($rule($quiz)->description(), 'or use all your tries'), 'With a try left they are hidden, and the page mentions the tries');
    world::$used = 2;
    check($shown(loaded()), 'After the last try they can be read, since there is nothing left to copy them for');

    world::reset();
    world::$staff = true;
    check(quizaccess_ignite::get_extra_settings(5) === [], 'Staff always see everything');
    world::reset();
    world::$pass = 0.0;
    check(quizaccess_ignite::get_extra_settings(5) === [], 'A quiz with no pass mark is left as it is');
    world::reset();
    world::$placed = false;
    check(quizaccess_ignite::get_extra_settings(5) === [], 'A quiz that is not in a course is left as it is');
    world::reset();
    world::$config['off'] = '1';
    check(quizaccess_ignite::get_extra_settings(5) === [], 'The off switch works');
    world::reset();
    $USER->id = 0;
    check(quizaccess_ignite::get_extra_settings(5) === [], 'Nothing is hidden when nobody is signed in, such as in a background task');
    $USER->id = 7;

    $held = $rule(loaded());
    $held->setup_attempt_page(null);
    check(true, 'Starting and taking a quiz is not touched');
    $SCRIPT = '/mod/quiz/review.php';
    try {
        $held->setup_attempt_page(null);
        check(false, 'The review page sends the student on');
    } catch (gone $sent) {
        check($sent->url === '/mod/quiz/view.php?id=9' && $sent->kind === 'info' && $sent->words ===
            'Your score is below. Once you score 70% or more, you can look back at the questions and answers.', 'Handing in leads to the quiz’s page, with the reason');
    }
    echo "$checks checks passed\n";
}
