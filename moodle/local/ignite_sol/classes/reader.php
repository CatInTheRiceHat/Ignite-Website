<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Turns what a student handed in (typed text, uploaded files, Google links) into text and pages that Sol can read. */
final class reader {
    /** The same limits the Sol service enforces, with room left for the rest of the request. */
    public const TEXT = 60000;
    public const FILES = 8;
    public const FILE_CHARS = 3600000;

    /** Pictures are made no larger than this on their long side: the model reads no more detail than that. */
    private const EDGE = 1568;
    /** A picture with more points than this is not opened: decoding it could use up the server's memory. */
    private const POINTS = 24000000;

    /** Spreadsheets are proper work that a person can open, and Sol cannot. */
    private const SHEETS = ['xlsx', 'xls', 'ods'];

    private const KINDS = ['txt' => 'text', 'text' => 'text', 'md' => 'text', 'csv' => 'text', 'htm' => 'html', 'html' => 'html',
        'docx' => 'office', 'odt' => 'office', 'pptx' => 'office', 'odp' => 'office', 'pdf' => 'pdf',
        'jpg' => 'image', 'jpeg' => 'image', 'png' => 'image', 'gif' => 'image', 'webp' => 'image'];

    /**
     * @param string[] $typed What the student typed: online text and submission comments.
     * @param array[] $files Each ['name' => string, 'size' => int, 'read' => callable(): string], and 'pdf' => callable(): string
     *     for the same file as pages, '' when it cannot be turned into pages.
     * @return array ['text' => string, 'files' => [['mediaType' => ..., 'data' => base64]], 'unread' => int, 'closed' => int,
     *     'ours' => int, 'substance' => bool]. unread counts files Sol could not read, closed counts links that are not shared,
     *     and ours counts the unread files that only Sol's own limits kept out: too large, or a spreadsheet.
     */
    public static function gather(array $typed, array $files): array {
        $parts = [];
        $attached = [];
        $unread = 0;
        $closed = 0;
        $ours = 0;
        $substance = false;
        $room = self::FILE_CHARS;
        $attach = static function (string $type, ?string $bytes) use (&$attached, &$room): bool {
            if ($bytes === null || $bytes === '') {
                return false;
            }
            $data = base64_encode($bytes);
            if (count($attached) >= self::FILES || strlen($data) > $room) {
                return false;
            }
            $room -= strlen($data);
            $attached[] = ['mediaType' => $type, 'data' => $data];
            return true;
        };
        foreach ($typed as $text) {
            $text = trim($text);
            if ($text !== '') {
                $parts[] = $text;
                // A pasted link on its own is not the work: the file behind it is.
                $substance = $substance || text::units(trim(preg_replace('~https?://\S+~', '', $text) ?? '')) >= 40;
            }
        }
        // Anything Sol cannot read as it is, such as an old Word file, a spreadsheet or an iPhone photo, is read as pages.
        $pages = static function (array $file, string $label) use (&$parts, &$substance, &$ours, $attach): bool {
            $bytes = isset($file['pdf']) ? (string)($file['pdf'])() : '';
            if ($bytes === '') {
                return false;
            }
            if ($attach('application/pdf', $bytes)) {
                $parts[] = "[$label is attached as pages.]";
                return $substance = true;
            }
            $ours++;
            return false;
        };
        foreach (array_values($files) as $index => $file) {
            $extension = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
            $kind = self::KINDS[$extension] ?? 'other';
            // Files are named by their place in the list: a student's own file name often holds their name.
            $label = 'File ' . ($index + 1);
            $large = (int)$file['size'] > 25 * 1024 * 1024;
            if ($kind === 'other' || $large) {
                $before = $ours;
                if (!$large && $pages($file, $label)) {
                    continue;
                }
                $unread++;
                $ours = $before + ($large || $ours > $before || in_array($extension, self::SHEETS, true) ? 1 : 0);
                continue;
            }
            $bytes = (string)($file['read'])();
            if ($kind === 'pdf' || $kind === 'image') {
                if ($attach($kind === 'pdf' ? 'application/pdf' : 'image/jpeg', $kind === 'pdf' ? $bytes : self::image($bytes))) {
                    $parts[] = "[$label is attached as " . ($kind === 'pdf' ? 'pages' : 'a picture') . '.]';
                    $substance = true;
                } else {
                    $unread++;
                    $ours += $bytes === '' ? 0 : 1;
                }
                continue;
            }
            $text = $kind === 'office' ? self::office($bytes, $extension)
                : ($kind === 'html' ? text::plain(self::utf8($bytes)) : self::utf8($bytes));
            if ($text === null || trim($text) === '') {
                // A document with only pictures in it has no words to take out, but its pages can be looked at.
                $unread += $pages($file, $label) ? 0 : 1;
                continue;
            }
            $parts[] = "[$label]\n" . trim($text);
            $substance = $substance || text::units(trim(preg_replace('~https?://\S+~', '', $text) ?? '')) >= 40;
        }
        // Work shared as a Google link, typed in or inside a file.
        foreach (array_slice(docs::links(implode("\n", $parts)), 0, 4) as $link) {
            $opened = docs::open($link);
            if ($opened['state'] === 'text' && $opened['text'] !== '') {
                $parts[] = "[Linked Google file]\n" . $opened['text'];
                $substance = true;
            } else if ($opened['state'] === 'file' && $attach($opened['type'] === 'application/pdf' ? 'application/pdf' : 'image/jpeg',
                    $opened['type'] === 'application/pdf' ? $opened['bytes'] : self::image($opened['bytes']))) {
                $parts[] = '[A linked file is attached.]';
                $substance = true;
            } else {
                $closed++;
            }
        }
        return ['text' => text::clip(implode("\n\n", $parts), self::TEXT), 'files' => $attached, 'unread' => $unread,
            'closed' => $closed, 'ours' => $ours, 'substance' => $substance];
    }

    /** The words in a Word, PowerPoint or OpenDocument file, or null when it cannot be opened. */
    public static function office(string $bytes, string $extension): ?string {
        if (!class_exists('ZipArchive')) {
            return null;
        }
        $path = tempnam(sys_get_temp_dir(), 'sol');
        try {
            file_put_contents($path, $bytes);
            $zip = new \ZipArchive();
            if ($zip->open($path) !== true) {
                return null;
            }
            $read = static function (string $name) use ($zip): string {
                $stat = $zip->statName($name);
                // A part that unpacks to more than this is not a student's essay.
                return $stat && $stat['size'] <= 20 * 1024 * 1024 ? (string)$zip->getFromName($name) : '';
            };
            if ($extension === 'docx') {
                $text = self::words($read('word/document.xml'), ['w:p'], ['w:tab' => "\t", 'w:br' => "\n"], ['w:instrText', 'w:delText']);
            } else if ($extension === 'pptx') {
                $slides = [];
                for ($index = 0; $index < $zip->numFiles; $index++) {
                    if (preg_match('~^ppt/slides/slide(\d+)\.xml$~D', (string)$zip->getNameIndex($index), $match)) {
                        $slides[(int)$match[1]] = $match[0];
                    }
                }
                ksort($slides);
                $text = '';
                foreach ($slides as $number => $name) {
                    $text .= "Slide $number\n" . self::words($read($name), ['a:p'], ['a:br' => "\n"], []) . "\n\n";
                }
            } else {
                $text = self::words($read('content.xml'), ['text:p', 'text:h'], ['text:tab' => "\t", 'text:line-break' => "\n"], []);
            }
            $zip->close();
            return trim($text);
        } catch (\Throwable $error) {
            return null;
        } finally {
            @unlink($path);
        }
    }

    /** A photo or picture as a JPEG small enough to send, turned the right way up. Null when it cannot be opened. */
    public static function image(string $bytes): ?string {
        if (!function_exists('imagecreatefromstring')) {
            return null;
        }
        $size = @getimagesizefromstring($bytes);
        if (!$size || $size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > self::POINTS) {
            return null;
        }
        $source = @imagecreatefromstring($bytes);
        if (!$source) {
            return null;
        }
        // A phone camera stores a sideways picture with a note saying how to turn it.
        if ($size[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $exif = @exif_read_data('data://image/jpeg;base64,' . base64_encode($bytes));
            $turn = [3 => 180, 6 => -90, 8 => 90][is_array($exif) ? (int)($exif['Orientation'] ?? 0) : 0] ?? 0;
            if ($turn && ($turned = imagerotate($source, $turn, 0))) {
                $source = $turned;
            }
        }
        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::EDGE / max($width, $height));
        $canvas = imagecreatetruecolor(max(1, (int)round($width * $scale)), max(1, (int)round($height * $scale)));
        // White behind see-through pictures, as paper would be.
        imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, imagesx($canvas), imagesy($canvas), $width, $height);
        ob_start();
        imagejpeg($canvas, null, 82);
        $jpeg = (string)ob_get_clean();
        return $jpeg === '' ? null : $jpeg;
    }

    private static function words(string $xml, array $blocks, array $marks, array $dropped): string {
        foreach ($dropped as $tag) {
            $xml = preg_replace('~<' . $tag . '\b[^>]*>.*?</' . $tag . '>~s', '', $xml) ?? $xml;
        }
        foreach ($marks as $tag => $with) {
            $xml = preg_replace('~<' . $tag . '\b[^>]*/?>~', $with, $xml) ?? $xml;
        }
        foreach ($blocks as $tag) {
            $xml = str_replace('</' . $tag . '>', "\n", $xml);
        }
        $text = html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8');
        return trim(preg_replace('~\n{3,}~', "\n\n", $text) ?? $text);
    }

    private static function utf8(string $bytes): string {
        $bytes = preg_replace('/^\xEF\xBB\xBF/', '', $bytes) ?? $bytes;
        return mb_check_encoding($bytes, 'UTF-8') ? $bytes : mb_convert_encoding($bytes, 'UTF-8', 'Windows-1252');
    }
}
