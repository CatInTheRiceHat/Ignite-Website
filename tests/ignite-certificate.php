<?php
// Checks who gets a course certificate, without a Moodle site: the plugin's own class runs against the small stand-ins below.
// Run with: php tests/ignite-certificate.php
namespace local_ignite {
    final class access { public static bool $on = true; public static function enabled(?string $feature = null): bool { return self::$on && $feature === 'certificates'; } }
}
namespace {
    define('MOODLE_INTERNAL', true);
    const PLUGIN = __DIR__ . '/../moodle/local/ignite';
    final class world {
        public static bool $student = true, $tracked = true;
        public static array $activities = [], $states = [], $preferences = [];
        public static int $rule = 0;
    }
    final class completion_info {
        public function __construct(\stdClass $course) {}
        public function is_enabled(): bool { return world::$tracked; }
        public function is_tracked_user(int $userid): bool { return world::$student; }
        public function get_user_activities_with_completion(int $userid): array { return array_flip(world::$activities); }
    }
    final class moodle_url {
        public function __construct(private string $path, private array $params) {}
        public function out(bool $escaped): string { return $this->path . '?' . http_build_query($this->params); }
    }
    function get_user_preferences(string $name, $default = null) { return world::$preferences[$name] ?? $default; }
    function set_user_preference(string $name, $value): void { world::$preferences[$name] = (string)$value; }
    $folder = sys_get_temp_dir() . '/ignite-certificate-standin';
    @mkdir($folder, 0700);
    file_put_contents($folder . '/completionlib.php', '<?php');
    $CFG = (object)['libdir' => $folder];
    $USER = (object)['id' => 7];
    $DB = new class {
        public function get_in_or_equal(array $ids): array { return ['IN (?)', $ids]; }
        public function get_records_select(string $table, string $where, array $params): array {
            return array_filter(world::$states, static fn(int $id): bool => in_array($id, array_slice($params, 1), true), ARRAY_FILTER_USE_KEY);
        }
        public function get_field(string $table, string $field, array $where) { return world::$rule ?: false; }
    };
    require PLUGIN . '/classes/milestone_eligibility.php';
    require PLUGIN . '/classes/certificate.php';
    use local_ignite\certificate;

    function check(bool $ok, string $message): void {
        if (!$ok) { fwrite(STDERR, "FAILED: $message\n"); exit(1); }
        echo "PASS $message\n";
    }
    /** A learner with these activities before them, each done in this state at this time. */
    function learner(array $activities, array $states): \stdClass {
        [world::$activities, world::$preferences, world::$rule, world::$student, world::$tracked] = [$activities, [], 0, true, true];
        world::$states = array_map(static fn(array $one): \stdClass => (object)['completionstate' => $one[0], 'timemodified' => $one[1]], $states);
        return (object)['id' => 31, 'fullname' => 'Introduction to the Stock Market and Investing'];
    }

    $course = learner([1, 2, 3], [1 => [1, 100], 2 => [2, 300], 3 => [1, 200]]);
    check(certificate::url($course) === '/local/ignite/certificate.php?id=31', 'everything done: there is a certificate');
    check(world::$preferences === ['local_ignite_certificate_31' => '300'], 'it is dated when the last activity was finished, and that is kept');
    world::$activities[] = 4;
    check(certificate::earned($course) === 300, 'a lesson added to the course later does not take it away');
    check(certificate::url(learner([1, 2, 3], [1 => [1, 100], 2 => [2, 300]])) === '' && world::$preferences === [], 'one activity left: no certificate, and nothing is noted');
    check(certificate::url(learner([1, 2], [1 => [1, 100], 2 => [3, 300]])) === '', 'a quiz that was failed is not done');
    check(certificate::url(learner([], [])) === '', 'a course with nothing to finish gives none');
    $course = learner([1, 2], [1 => [1, 100]]); world::$rule = 500;
    check(certificate::earned($course) === 500, 'a course with a rule of its own is finished when Moodle says so');
    $course = learner([1], [1 => [1, 100]]); world::$student = false;
    check(certificate::url($course) === '', 'staff get none');
    $course = learner([1], [1 => [1, 100]]);
    check(certificate::url($course, false) === '' && certificate::url($course) !== '', 'a card that already knows the course is unfinished does not look again');
    $course->id = 999999;
    check(certificate::url($course) === '', 'a course with no picture has no certificate');
    $course->id = 31; \local_ignite\access::$on = false;
    check(certificate::url($course) === '', 'switched off, nobody gets one');

    // The pictures and the fonts.
    $pictures = glob(PLUGIN . '/certificate/*.jpg');
    check(count($pictures) > 0, 'there are pictures');
    foreach ($pictures as $picture) {
        [$width, $height] = getimagesize($picture);
        check(ctype_digit(basename($picture, '.jpg')) && abs($width / $height - 6.6 / 8.5) < .001, basename($picture) . ' is named after a course and fills its part of the page');
    }
    $source = file_get_contents(PLUGIN . '/classes/certificate.php');
    preg_match_all("/'(ignite(?:title|head|semi|text|name))' => \\[/", $source, $fonts);
    check(count($fonts[1]) === 5, 'the certificate has five fonts');
    foreach ($fonts[1] as $font) {
        check(is_file(PLUGIN . "/certificate/fonts/$font.php") && is_file(PLUGIN . "/certificate/fonts/$font.z"), "$font is in the plugin");
    }
    $string = [];
    require PLUGIN . '/lang/en/local_ignite.php';
    foreach (['title', 'heading', 'awarded', 'for', 'grade', 'completed', 'founders', 'note', 'get', 'notyet'] as $word) {
        check(($string['certificate_' . $word] ?? '') !== '', "the words for “{$word}” are there");
    }
    echo "All certificate checks passed\n";
}
