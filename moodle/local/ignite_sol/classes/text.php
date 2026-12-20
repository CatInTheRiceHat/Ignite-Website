<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Plain-text helpers with no Moodle calls. */
final class text {
    /** Length the way the Sol service counts it: UTF-16 units, as JavaScript does. */
    public static function units(string $text): int {
        return intdiv(strlen(mb_convert_encoding($text, 'UTF-16LE', 'UTF-8')), 2);
    }

    /** Trim, then cut to at most $max units without splitting a character. */
    public static function clip(string $text, int $max): string {
        $text = trim($text);
        if (self::units($text) <= $max) {
            return $text;
        }
        $cut = mb_substr($text, 0, $max, 'UTF-8');
        while (($over = self::units($cut) - $max) > 0) {
            $cut = mb_substr($cut, 0, mb_strlen($cut, 'UTF-8') - (int)ceil($over / 2), 'UTF-8');
        }
        return rtrim($cut);
    }

    /** The readable text of stored lesson HTML: no markup, scripts, styles or hidden editor source. */
    public static function plain(string $html): string {
        $html = preg_replace('~<(script|style|svg|iframe|noscript)\b[^>]*>.*?</\1\s*>~is', ' ', $html) ?? $html;
        $html = preg_replace('~<!--.*?-->~s', ' ', $html) ?? $html;
        // The end of a block is a line break, so headings, paragraphs and list items stay apart.
        $html = preg_replace('~<(br|hr|/p|/div|/li|/h[1-6]|/tr|/blockquote|/pre|/section|/article|/table|/ul|/ol|/dt|/dd)\b[^>]*>~i', "\n", $html) ?? $html;
        $html = preg_replace('~</(td|th)\s*>~i', ' ', $html) ?? $html;
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = str_replace("\u{00A0}", ' ', $text);
        $text = preg_replace('~[ \t\r\f]+~u', ' ', $text) ?? $text;
        $text = preg_replace('~ ?\n ?~u', "\n", $text) ?? $text;
        $text = preg_replace('~\n{3,}~u', "\n\n", $text) ?? $text;
        return trim($text);
    }

    /** Lesson text cut to the limit, with a line saying so, so that Sol knows the page goes on. */
    public static function lesson(string $text, int $max): string {
        $note = "\n[The lesson continues beyond this point.]";
        return self::units($text) <= $max ? $text : self::clip($text, $max - self::units($note)) . $note;
    }
}
