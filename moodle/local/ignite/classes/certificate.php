<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The certificate someone gets for finishing a course with a passing grade: one landscape page (11 by 8.5 inches), drawn
 * afresh each time it is opened. The words are on the left. The course's picture is on the right and fades into the page.
 *
 * A course has a certificate once its picture is in certificate/, named after the course's id. The picture is the page
 * from 4.4 inches to its right edge, with the fade already in it.
 */
final class certificate {
    /**
     * When someone finished a course, kept as a user preference with the course's id at the end of its name. Work added to
     * the course afterwards does not take the certificate away. To take one back, delete the preference.
     */
    public const EARNED = 'local_ignite_certificate_';
    /** The grades a certificate shows. Below these it leaves the grade out. */
    private const SHOWN = ['A+', 'A', 'A-', 'B+', 'B', 'B-'];
    /** The grades that earn a certificate: 70% and up, the pass mark the courses' own quizzes and assignments have. */
    private const PASSING = [...self::SHOWN, 'C+', 'C', 'C-'];
    private const SIGNED = [['Austin Zhao', 'Cofounder, CEO'], ['Elaine Che', 'Cofounder, CPTO'], ['Michael Zhao', 'Cofounder, COO']];

    private const ORANGE = [240, 123, 42];
    private const DARK = [26, 26, 46];
    private const SOFT = [74, 74, 94];
    private const CREAM = [255, 248, 240];
    /** The page and the column of words on it, in points: 72 to an inch. */
    private const PAGE = [792, 612];
    private const LEFT = 36;
    private const WIDE = 288;
    /** The plugin's own fonts, each with how far it reaches above and below the line, as shares of its size. */
    private const FONTS = ['ignitetitle' => [1.19, .499], 'ignitehead' => [1.05, .35], 'ignitesemi' => [1.05, .35],
        'ignitetext' => [1.011, .353], 'ignitename' => [1.011, .353]];

    /** Whether this course has a certificate to earn. */
    public static function offered(int $courseid): bool {
        return access::enabled('certificates') && is_file(self::folder() . $courseid . '.jpg');
    }

    /** The address of the signed-in person's certificate, or '' without one. Pass false for a course known to be unfinished. */
    public static function url(\stdClass $course, bool $finished = true): string {
        return self::offered((int)$course->id) && self::earned($course, $finished) && self::passed((int)$course->id) !== ''
            ? (new \moodle_url('/local/ignite/certificate.php', ['id' => $course->id]))->out(false) : '';
    }

    /** When the signed-in person finished the course, or 0. The certificate also takes a passing grade, see passed. */
    public static function earned(\stdClass $course, bool $look = true): int {
        $when = (int)get_user_preferences(self::EARNED . $course->id, 0);
        if (!$when && $look && ($when = self::finished($course))) {
            set_user_preference(self::EARNED . $course->id, $when);
        }
        return $when;
    }

    /**
     * When the signed-in person finished the course, or 0. That is when everything in it they can see is done, or what
     * the course itself asks for where it has a rule of its own. Moodle can only tell what the signed-in person sees.
     */
    private static function finished(\stdClass $course): int {
        global $CFG, $DB, $USER;
        require_once($CFG->libdir . '/completionlib.php');
        $completion = new \completion_info($course);
        // Staff have nothing to finish.
        if (!$completion->is_enabled() || !$completion->is_tracked_user($USER->id)) {
            return 0;
        }
        if ($ids = array_keys($completion->get_user_activities_with_completion($USER->id))) {
            [$in, $params] = $DB->get_in_or_equal($ids);
            $times = [];
            foreach ($DB->get_records_select('course_modules_completion', "userid = ? AND coursemoduleid $in",
                    array_merge([$USER->id], $params), '', 'coursemoduleid, completionstate, timemodified') as $one) {
                if (milestone_eligibility::state_matches((int)$one->completionstate, 'complete')) {
                    $times[] = (int)$one->timemodified;
                }
            }
            if (count($times) === count($ids)) {
                return max($times);
            }
        }
        return (int)$DB->get_field('course_completions', 'timecompleted', ['userid' => $USER->id, 'course' => $course->id]);
    }

    /** For Moodle's background tasks: note everyone who has finished a course through something they did since this moment. */
    public static function look(int $since): void {
        global $DB;
        $recent = $DB->get_recordset_sql('SELECT DISTINCT cc.userid, cm.course
              FROM {course_modules_completion} cc JOIN {course_modules} cm ON cm.id = cc.coursemoduleid
              JOIN {user} u ON u.id = cc.userid AND u.deleted = 0 AND u.suspended = 0
             WHERE cc.timemodified >= ? AND cc.completionstate IN (1, 2) ORDER BY cc.userid, cm.course', [$since]);
        foreach ($recent as $one) {
            if (self::offered((int)$one->course) && !get_user_preferences(self::EARNED . $one->course, null, (int)$one->userid)) {
                \core\cron::setup_user(\core_user::get_user($one->userid));
                self::earned(get_course($one->course));
            }
        }
        $recent->close();
        \core\cron::setup_user();
    }

    /**
     * The signed-in person's letter for a course when it is a passing one, or ''. Looked up each time, so a better grade
     * later on still brings the certificate. Work waiting for its grade can change the letter, so nobody has passed until then.
     */
    private static function passed(int $courseid): string {
        global $USER;
        $letter = self::graded($courseid, (int)$USER->id) ? self::letter($courseid) : '';
        return in_array($letter, self::PASSING, true) ? $letter : '';
    }

    /** Whether everything the person handed in for a course has its grade. */
    private static function graded(int $courseid, int $userid): bool {
        global $DB;
        return !$DB->record_exists_sql("SELECT 'x' FROM {assign_submission} s JOIN {assign} a ON a.id = s.assignment
              LEFT JOIN {assign_grades} g ON g.assignment = s.assignment AND g.userid = s.userid AND g.attemptnumber = s.attemptnumber
             WHERE a.course = ? AND s.userid = ? AND s.latest = 1 AND s.status = 'submitted' AND a.grade <> 0
                   AND (g.grade IS NULL OR g.grade < 0)", [$courseid, $userid]);
    }

    /** The signed-in person's certificate as a file, a name and its content, or nothing when they have not earned it. */
    public static function file(\stdClass $course): array {
        global $USER;
        if (!self::offered((int)$course->id) || !($when = self::earned($course)) || !($grade = self::passed((int)$course->id))) {
            return [];
        }
        $title = dashboard::plain($course->fullname);
        return ['name' => clean_filename('Ignite Certificate - ' . str_replace('&', 'and', $title) . '.pdf'),
            'content' => self::draw(self::folder() . $course->id . '.jpg', trim(fullname($USER)), $title,
                in_array($grade, self::SHOWN, true) ? $grade : '', userdate($when, '%B %d, %Y'))];
    }

    /** The signed-in person's letter for a course, worked out as the Grades page does. */
    private static function letter(int $courseid): string {
        global $CFG, $USER;
        require_once($CFG->libdir . '/gradelib.php');
        require_once($CFG->dirroot . '/grade/lib.php');
        require_once($CFG->dirroot . '/grade/report/overview/lib.php');
        $report = new \grade_report_overview((int)$USER->id, new \grade_plugin_return(['type' => 'report', 'plugin' => 'overview',
            'courseid' => SITEID, 'userid' => (int)$USER->id]), \context_course::instance(SITEID));
        $row = ($report->studentcourseids ? $report->setup_courses_data(true) : [])[$courseid] ?? null;
        return $row ? trim((string)grade_format_gradevalue($row['finalgrade'], $row['courseitem'], true, GRADE_DISPLAY_TYPE_LETTER)) : '';
    }

    private static function folder(): string {
        return dirname(__DIR__) . '/certificate/';
    }

    /** The page itself, as a PDF. Without a grade, only the date is shown. */
    public static function draw(string $picture, string $name, string $course, string $grade, string $date): string {
        global $CFG;
        require_once($CFG->libdir . '/pdflib.php');
        $pdf = new class('L', 'pt', 'LETTER') extends \pdf {
            public function __construct(...$options) {
                parent::__construct(...$options);
                $this->tcpdflink = false;
            }
        };
        $pdf->SetTitle(get_string('certificate_title', 'local_ignite') . ': ' . $course);
        $pdf->SetAuthor('Ignite Education');
        $pdf->setPrintHeader(false);
        $pdf->setPrintFooter(false);
        $pdf->SetMargins(0, 0, 0);
        $pdf->SetCellPadding(0);
        $pdf->SetAutoPageBreak(false);
        foreach (array_keys(self::FONTS) as $font) {
            $pdf->AddFont($font, '', self::folder() . 'fonts/' . $font . '.php');
        }
        $pdf->AddPage();
        [$width, $height] = self::PAGE;
        $pdf->Rect(0, 0, $width, $height, 'F', [], self::CREAM);
        $pdf->Image($picture, 316.8, 0, $width - 316.8, $height, 'JPG');
        $pdf->Image(self::folder() . 'logo.png', self::LEFT, 36, 126, 0, 'PNG');

        $words = static fn(string $id): string => get_string('certificate_' . $id, 'local_ignite');
        $top = 90.94;
        foreach (explode('|', $words('heading')) as $line) {
            $top = self::line($pdf, 'ignitetitle', 35, 1.1, self::DARK, self::LEFT, $top, $line);
        }
        $top = self::line($pdf, 'ignitetext', 15, 1.4, self::SOFT, self::LEFT, $top + 15.84, $words('awarded')) + 2.16;

        // What stands under the name, measured first, so that a long name can be made to fit above it.
        $titles = self::even($pdf, 'ignitehead', 19, $course);
        $notes = self::wrap($pdf, 'ignitetext', 13.5, $words('note'), self::WIDE);
        $under = 7.2 + 21 + 2.88 + 24.13 * count($titles) + 12.96 + 40.76 + 12.96 + 20.36 + 18.9 * count($notes);
        [$font, $size, $lines] = self::name($pdf, $name, 538.84 - 36 - $under - $top);
        foreach ($lines as $line) {
            $top = self::line($pdf, $font, $size, 1.15, self::ORANGE, self::LEFT, $top, $line);
        }
        $top = self::line($pdf, 'ignitetext', 15, 1.4, self::SOFT, self::LEFT, $top + 7.2, $words('for')) + 2.88;
        foreach ($titles as $line) {
            $top = self::line($pdf, 'ignitehead', 19, 1.27, self::DARK, self::LEFT, $top, $line);
        }
        $top += 12.96;
        $left = self::LEFT;
        foreach (['grade' => $grade, 'completed' => $date] as $fact => $value) {
            if ($value !== '') {
                $next = self::line($pdf, 'ignitetext', 12.5, 1.4, self::SOFT, $left, $top, $words($fact));
                self::line($pdf, 'ignitehead', 16.5, 1.409, self::DARK, $left, $next, $value);
                $left += 28.8 + max($pdf->GetStringWidth($words($fact), 'ignitetext', '', 12.5), $pdf->GetStringWidth($value, 'ignitehead', '', 16.5));
            }
        }
        $top = self::line($pdf, 'ignitesemi', 13, 1.4, self::DARK, self::LEFT, $top + 40.76 + 12.96, $words('founders')) + 2.16;
        foreach ($notes as $line) {
            $top = self::line($pdf, 'ignitetext', 13.5, 1.4, self::SOFT, self::LEFT, $top, $line);
        }
        foreach (self::SIGNED as $index => [$person, $role]) {
            $left = self::LEFT + 99.84 * $index;
            $pdf->Rect($left, 538.84, 88.32, 1.5, 'F', [], self::DARK);
            self::line($pdf, 'ignitesemi', 11, 1.35, self::DARK, $left, 544.65, $person);
            self::line($pdf, 'ignitetext', 10, 1.35, self::SOFT, $left, 561.4, $role);
        }
        return $pdf->Output('', 'S');
    }

    /** One line of text whose box starts at $top, as a browser would place it. Returns where the next line's box starts. */
    private static function line(\pdf $pdf, string $font, float $size, float $leading, array $colour, float $left, float $top, string $text): float {
        [$above, $below] = self::FONTS[$font] ?? [.9, .3];
        $pdf->SetFont($font, isset(self::FONTS[$font]) ? '' : 'B', $size);
        $pdf->SetTextColor(...$colour);
        $pdf->Text($left, $top + $size * ($leading + $above - $below) / 2, $text, false, false, true, 0, 0, 'L', false, '', 0, false, 'L');
        return $top + $size * $leading;
    }

    /** The text in lines no wider than this. A word wider than that has a line of its own. */
    private static function wrap(\pdf $pdf, string $font, float $size, string $text, float $wide): array {
        $lines = [];
        foreach (preg_split('/\s+/u', trim($text)) as $word) {
            $last = count($lines) - 1;
            if ($last >= 0 && $pdf->GetStringWidth($lines[$last] . ' ' . $word, $font, isset(self::FONTS[$font]) ? '' : 'B', $size) <= $wide) {
                $lines[$last] .= ' ' . $word;
            } else {
                $lines[] = $word;
            }
        }
        return $lines;
    }

    /** The text in as few lines as it needs, with the lines as even in length as they can be. */
    private static function even(\pdf $pdf, string $font, float $size, string $text): array {
        $best = self::wrap($pdf, $font, $size, $text, self::WIDE + 2);
        for ($wide = self::WIDE + 2; $wide > 60; $wide -= 4) {
            $lines = self::wrap($pdf, $font, $size, $text, $wide);
            if (count($lines) > count($best) || max(array_map(fn($line) => $pdf->GetStringWidth($line, $font, '', $size), $lines)) > $wide) {
                break;
            }
            $best = $lines;
        }
        return $best;
    }

    /** The font, size and lines for a name. It gets smaller until it fits on one line, and a very long one takes more lines. */
    private static function name(\pdf $pdf, string $name, float $room): array {
        $name = trim(preg_replace('/\s+/u', ' ', class_exists('Normalizer') ? (\Normalizer::normalize($name) ?: $name) : $name));
        // The title's letters are Western only. A name with any other letter is set whole in a font that has them all.
        $font = 'ignitetitle';
        foreach (['ignitetitle', 'ignitename', 'freesans', 'freeserif'] as $try) {
            $font = $try;
            foreach (array_unique(mb_str_split($name)) as $letter) {
                if ($letter !== ' ' && !$pdf->isCharDefined($letter, $try, isset(self::FONTS[$try]) ? '' : 'B')) {
                    continue 2;
                }
            }
            break;
        }
        $style = isset(self::FONTS[$font]) ? '' : 'B';
        for ($size = 32; $size >= 22; $size--) {
            if ($pdf->GetStringWidth($name, $font, $style, $size) <= self::WIDE + 2) {
                return [$font, $size, [$name]];
            }
        }
        for ($size = 27; $size > 14; $size--) {
            $lines = self::wrap($pdf, $font, $size, $name, self::WIDE + 2);
            if (count($lines) * $size * 1.15 <= $room &&
                    max(array_map(fn($line) => $pdf->GetStringWidth($line, $font, $style, $size), $lines)) <= self::WIDE + 2) {
                return [$font, $size, $lines];
            }
        }
        return [$font, 14, self::wrap($pdf, $font, 14, $name, self::WIDE + 2)];
    }
}
