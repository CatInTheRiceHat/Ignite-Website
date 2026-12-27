<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar;

defined('MOODLE_INTERNAL') || die();

/**
 * Draws a Sol as a picture. The server has no SVG program, so scripts/build-avatar-art.mjs splits each drawing into its
 * fixed colours and the share of each chosen colour in every pixel. Laying colours over each other is a weighted sum,
 * so adding those up gives the same picture the editor shows, in any colours.
 */
final class painter {
    /** Moodle's own names for a profile picture's sizes. The two small ones are twice Moodle's size, for sharp screens. */
    public const SIZES = ['f1' => 200, 'f2' => 70, 'f3' => 512];
    private static ?array $maps = null;
    private static array $drawn = [];

    private static function maps(): array {
        return self::$maps ??= json_decode(file_get_contents(__DIR__ . '/../build/maps.json'), true, 16, JSON_THROW_ON_ERROR);
    }

    /** What changes when the artwork or the list of accessories does, so that older pictures can be told apart. */
    public static function version(): string {
        return self::maps()['art'] . sha1_file(catalog::FILE) . json_encode(self::SIZES);
    }

    /** The three files of a profile picture, as PNG data by name. Kept for a while, because many people wear the same. */
    public static function files(string $team, array $look): array {
        self::$drawn = count(self::$drawn) < 100 ? self::$drawn : [];
        return self::$drawn[json_encode([$team, $look])] ??= self::paint($team, $look);
    }

    private static function paint(string $team, array $look): array {
        $config = catalog::config();
        $pixels = self::maps()['pixels'];
        // Taller than the drawings: the view of a Sol without a tall hat reaches below them.
        $canvas = imagecreatetruecolor($pixels, (int)ceil($pixels * 1.2));
        imagefill($canvas, 0, 0, hexdec(substr(catalog::background($team), 1)));
        $hat = isset($look['headwear']) ? catalog::find('headwear', $look['headwear']['id']) : null;
        if (isset($look['headwear'])) {
            self::lay($canvas, 'headwear', 'back', $look['headwear'], $team);
        }
        // An accessory's "head" is the outline his flame is cut to under it.
        $sol = self::open("sol-$team" . (empty($hat['head']) ? '' : "-{$hat['head']}"));
        imagecopy($canvas, $sol, 0, 0, 0, 0, $pixels, $pixels);
        foreach (['eyewear', 'headwear'] as $slot) {
            if (isset($look[$slot])) {
                self::lay($canvas, $slot, 'front', $look[$slot], $team);
            }
        }
        [$x, $y, $size] = $config['frames'][$hat['frame'] ?? 'bare'];
        [$left, $top, $stage] = $config['stage'];
        $scale = $pixels / $stage;
        $files = [];
        foreach (self::SIZES as $name => $side) {
            $picture = imagecreatetruecolor($side, $side);
            imagecopyresampled($picture, $canvas, 0, 0, (int)round(($x - $left) * $scale), (int)round(($y - $top) * $scale),
                $side, $side, (int)round($size * $scale), (int)round($size * $scale));
            ob_start();
            imagepng($picture, null, 9);
            $files[$name . '.png'] = ob_get_clean();
        }
        return $files;
    }

    private static function open(string $name): \GdImage {
        $image = imagecreatefrompng(__DIR__ . "/../build/maps/$name.png");
        if (!$image) {
            throw new \coding_exception("Missing artwork: $name");
        }
        return $image;
    }

    /** Lay one layer of an accessory on the picture: its fixed colours, plus each chosen colour times its share. */
    private static function lay(\GdImage $canvas, string $slot, string $layer, array $choice, string $team): void {
        $boxes = self::maps()['layers'];
        $name = $choice['id'] . '-' . $layer;
        // An accessory that shows Sol himself has a layer for each team.
        $name = isset($boxes[$name]) ? $name : $name . '-' . $team;
        if (!isset($boxes[$name])) {
            return;
        }
        [$left, $top, $width, $height] = $boxes[$name];
        $map = self::open($name);
        $palette = catalog::palette($slot, $choice);
        [$r1, $g1, $b1] = sscanf($palette['c1'] ?? '#000000', '#%02x%02x%02x');
        [$r2, $g2, $b2] = sscanf($palette['c2'] ?? '#000000', '#%02x%02x%02x');
        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $share = imagecolorat($map, $x + $width, $y);
                $covered = $share & 255;
                if (!$covered) {
                    continue;
                }
                $one = $share >> 16 & 255;
                $two = $share >> 8 & 255;
                $fixed = imagecolorat($map, $x, $y);
                $below = imagecolorat($canvas, $x + $left, $y + $top);
                $clear = 255 - $covered;
                $red = min(255, ($fixed >> 16 & 255) + (int)(($r1 * $one + $r2 * $two + ($below >> 16 & 255) * $clear) / 255 + .5));
                $green = min(255, ($fixed >> 8 & 255) + (int)(($g1 * $one + $g2 * $two + ($below >> 8 & 255) * $clear) / 255 + .5));
                $blue = min(255, ($fixed & 255) + (int)(($b1 * $one + $b2 * $two + ($below & 255) * $clear) / 255 + .5));
                imagesetpixel($canvas, $x + $left, $y + $top, $red << 16 | $green << 8 | $blue);
            }
        }
    }
}