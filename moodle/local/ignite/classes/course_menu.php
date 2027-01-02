<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Short names in the course menu at the left: "Week 1" for "Week One: Marketing Fundamentals" and "Quiz" for
 * "Quiz: Marketing Fundamentals". The page each one opens has the whole title.
 *
 * Moodle's own scripts draw the menu from a list of the course they ask the server for. Only the names in that list are
 * changed, so the menu works as always. Whoever is editing a course sees the whole names, because they change them there.
 */
final class course_menu {
    private const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

    /**
     * The short names of activities that stand together, by the same keys. What comes before the colon is enough, unless
     * another one there starts the same way: then the title stays, and only the colon goes.
     */
    public static function short(array $names): array {
        $parts = array_map(static fn(string $name): array => preg_split('/\s*:\s+/u', trim($name), 2) + ['', ''], $names);
        $times = array_count_values(array_column($parts, 0));
        return array_map(static fn(array $part): string => match (true) {
            $part[1] === '' => $part[0],
            // An activity named after its week, in that week, goes by its title.
            (bool)preg_match('/^Week \w+$/', $part[0]) => $part[1],
            $times[$part[0]] > 1 => $part[0] . ' ' . $part[1],
            default => $part[0],
        }, $parts);
    }

    /** "Week One" with its number as a number: "Week 1". Anything else stays as it is. */
    public static function week(string $name): string {
        return preg_replace_callback('/^Week (' . implode('|', self::NUMBERS) . ')\b/',
            static fn(array $match): string => 'Week ' . (array_search($match[1], self::NUMBERS, true) + 1), $name);
    }

    /** Moodle's list of a course, with the short names in it. */
    public static function shorten(\stdClass $state): \stdClass {
        $sections = array_column($state->section, null, 'id');
        $cms = array_column($state->cm, null, 'id');
        // A subsection is listed among the activities of its week, and is named there.
        $weeks = array_filter($sections, static fn(\stdClass $section): bool => empty($section->component));
        foreach ($weeks as $week) {
            // The week's own title: up to the colon, whatever the other weeks are called.
            $week->title = self::week(preg_split('/\s*:\s+/u', trim($week->title), 2)[0]);
        }
        foreach ($sections as $section) {
            $listed = array_intersect_key($cms, array_flip($section->cmlist));
            foreach (self::short(array_map(static fn(\stdClass $cm): string => $cm->name, $listed)) as $id => $name) {
                $cms[$id]->name = $name;
                if ($inner = $sections[$cms[$id]->delegatesectionid ?? 0] ?? null) {
                    $inner->title = $name;
                }
            }
        }
        return $state;
    }

    /** Moodle's answer to the scripts of the menu, or the same answer untouched if anything about it is not as expected. */
    public static function answer(string $json): string {
        global $USER;
        if (!access::enabled('coursepages') || !empty($USER->editing)) {
            return $json;
        }
        try {
            return json_encode(self::shorten(json_decode($json, false, 512, JSON_THROW_ON_ERROR)), JSON_THROW_ON_ERROR);
        } catch (\Throwable $problem) {
            debugging('Ignite course menu: ' . $problem->getMessage(), DEBUG_DEVELOPER);
            return $json;
        }
    }
}
