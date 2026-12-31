<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The course worksheets are Google files, and each has a translated copy for every language in the language menu.
 * documents.json names the copies: {"ID of the English file": {"es": "ID of its Spanish copy", ...}}. A learner gets the
 * English file when there is no copy in their language.
 */
final class documents {
    /**
     * Every version of one worksheet, ['en' => address, 'es' => address, ...], or [] for an address that is not one of ours.
     * A slideshow in the list is a template to fill in, so its addresses ask at once whether to make a copy.
     */
    public static function versions(string $address, ?array $copies = null): array {
        if (!preg_match('~^https://docs\.google\.com/(document|presentation)/d/([\w-]{20,})(?:/|$)~', $address, $match)) {
            return [];
        }
        $copies ??= json_decode((string)@file_get_contents(dirname(__DIR__) . '/documents.json'), true) ?: [];
        if (empty($copies[$match[2]])) {
            return [];
        }
        $end = $match[1] === 'presentation' ? '/copy' : '/edit?usp=sharing';
        return array_map(static fn(string $id): string => "https://docs.google.com/{$match[1]}/d/$id$end",
            ['en' => $match[2]] + $copies[$match[2]]);
    }
}
