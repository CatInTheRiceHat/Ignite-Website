<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Reads Google Docs, Slides and Sheets that are shared by link. Ignite's lessons and task sheets are Google files, and
 * students hand in their own copy. Only addresses built here from a file's ID are ever fetched.
 */
final class docs {
    /** @var callable|null Stands in for the network in tests: fn(string $url): array [status, content type, body]. */
    public static $transport = null;

    /** Larger files are not read. */
    private const MAX_BYTES = 3000000;

    /** The Google files a piece of text links to, each once: [['kind' => 'document', 'id' => '...'], ...]. */
    public static function links(string $text): array {
        $found = [];
        if (preg_match_all('~https?://(?:docs|drive)\.google\.com/(?:a/[\w.-]+/)?(document|presentation|spreadsheets|file)(?:/u/\d+)?/d/([A-Za-z0-9_-]{20,120})~i',
                $text, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $found[$match[2]] = ['kind' => strtolower($match[1]), 'id' => $match[2]];
            }
        }
        if (preg_match_all('~https?://drive\.google\.com/open\?(?:[\w=&%.-]*&)?id=([A-Za-z0-9_-]{20,120})~i', $text, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $found[$match[1]] ??= ['kind' => 'file', 'id' => $match[1]];
            }
        }
        return array_values($found);
    }

    /** Where Google hands out a file's content to anyone who has its link. */
    public static function address(string $kind, string $id): string {
        return match ($kind) {
            'document' => "https://docs.google.com/document/d/$id/export?format=txt",
            'presentation' => "https://docs.google.com/presentation/d/$id/export?format=txt",
            'spreadsheets' => "https://docs.google.com/spreadsheets/d/$id/export?format=csv",
            default => "https://drive.google.com/uc?export=download&id=$id",
        };
    }

    /**
     * Open one linked file. ['state' => 'text', 'text' => ...] for a document, ['state' => 'file', 'type' => ..., 'bytes' => ...]
     * for a PDF or picture kept in Drive, and ['state' => 'closed'] when it is not shared with everyone who has the link.
     */
    public static function open(array $link): array {
        try {
            [$status, $type, $body] = self::get(self::address($link['kind'], $link['id']));
        } catch (\Throwable $error) {
            return ['state' => 'closed'];
        }
        $type = strtolower(trim(explode(';', $type)[0]));
        if ($status !== 200 || $body === '' || strlen($body) > self::MAX_BYTES) {
            return ['state' => 'closed'];
        }
        if ($type === 'text/plain' || $type === 'text/csv') {
            return ['state' => 'text', 'text' => self::tidy($body)];
        }
        if (in_array($type, ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'], true)) {
            return ['state' => 'file', 'type' => $type, 'bytes' => $body];
        }
        // A sign-in page, or a kind of file Sol cannot read.
        return ['state' => 'closed'];
    }

    /** The text of a lesson or task sheet behind a link in the course, or '' when there is none to read. Kept for a few hours. */
    public static function lesson(string $url): string {
        $links = self::links($url);
        if (!$links || $links[0]['kind'] === 'file') {
            return '';
        }
        $cache = \cache::make('local_ignite_sol', 'docs');
        $key = md5($links[0]['kind'] . $links[0]['id']);
        $kept = $cache->get($key);
        // A file that could not be opened is tried again after ten minutes: someone may have fixed its sharing.
        if (is_array($kept) && ($kept['text'] !== '' || $kept['time'] > time() - 600)) {
            return $kept['text'];
        }
        $opened = self::open($links[0]);
        $text = $opened['state'] === 'text' ? text::clip($opened['text'], 20000) : '';
        $cache->set($key, ['text' => $text, 'time' => time()]);
        return $text;
    }

    private static function tidy(string $text): string {
        $text = mb_scrub(preg_replace('/^\xEF\xBB\xBF/', '', $text) ?? $text, 'UTF-8');
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        return trim(preg_replace('~\n{3,}~', "\n\n", $text) ?? $text);
    }

    private static function get(string $url): array {
        global $CFG;
        if (self::$transport) {
            return (self::$transport)($url);
        }
        require_once($CFG->libdir . '/filelib.php');
        // Moodle's own client: it refuses addresses on the site's blocked list at every redirect.
        $curl = new \curl();
        $body = $curl->get($url, [], ['CURLOPT_TIMEOUT' => 25, 'CURLOPT_CONNECTTIMEOUT' => 10, 'CURLOPT_FOLLOWLOCATION' => 1,
            'CURLOPT_MAXREDIRS' => 5, 'CURLOPT_MAXFILESIZE' => self::MAX_BYTES, 'CURLOPT_NOPROGRESS' => false,
            // Stop a download that turns out to be larger than Sol reads, such as a video kept in Drive.
            'CURLOPT_PROGRESSFUNCTION' => static fn($handle, $total, $now): int => $now > self::MAX_BYTES ? 1 : 0]);
        $info = $curl->get_info();
        $host = strtolower((string)parse_url((string)($info['url'] ?? ''), PHP_URL_HOST));
        // Google serves these from its own hosts. An answer from anywhere else is not the file that was asked for.
        if ($curl->get_errno() || !preg_match('~(^|\.)(google\.com|googleusercontent\.com)$~D', $host)) {
            return [0, '', ''];
        }
        return [(int)($info['http_code'] ?? 0), (string)($info['content_type'] ?? ''), (string)$body];
    }
}