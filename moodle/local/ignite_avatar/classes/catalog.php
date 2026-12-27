<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar;

defined('MOODLE_INTERNAL') || die();

/**
 * The accessories, read from art/accessories.json. That file is the only list of them: the editor, the painter and the
 * permission checks all ask here. To add one, add it there with its drawing and run scripts/build-avatar-art.mjs.
 */
final class catalog {
    public const SLOTS = ['headwear', 'eyewear'];
    /** Whose colours Sol has: those of the person's Campfire team, or his own. */
    public const SKINS = ['campfire', 'original'];
    public const FILE = __DIR__ . '/../art/accessories.json';
    private static ?array $config = null;

    public static function config(): array {
        return self::$config ??= json_decode(file_get_contents(self::FILE), true, 32, JSON_THROW_ON_ERROR);
    }

    /** What is behind Sol: Ignite's orange, or a light shade of the colour a team's Sol has, so that he stands out. */
    public static function background(string $team): string {
        return self::config()['backgrounds'][$team] ?? self::config()['background'];
    }

    /** One accessory of a slot, or nothing when the slot has no such accessory. */
    public static function find(string $slot, string $id): ?array {
        foreach (self::config()['items'] as $item) {
            if ($item['id'] === $id && $item['slot'] === $slot) {
                return $item;
            }
        }
        return null;
    }

    /** The hats that may be given to someone at random: "give" in the list keeps out what people should only choose themselves. */
    public static function givable(): array {
        return array_column(array_filter(self::config()['items'], static fn(array $item): bool =>
            $item['slot'] === 'headwear' && ($item['give'] ?? true) && empty($item['restricted'])), 'id');
    }

    /** Whether an account may wear an accessory. An accessory with a rule this code does not know is for nobody. */
    public static function allowed(array $item, int $userid): bool {
        return match ($item['restricted'] ?? '') {
            '' => true,
            'cofounder' => self::cofounder($userid),
            default => false,
        };
    }

    /**
     * Whether an account is one of the co-founders. The setting holds account ids, which only a site administrator can
     * change and which nobody can take on, unlike a name or a username. An empty setting means nobody.
     */
    public static function cofounder(int $userid): bool {
        $ids = array_filter(array_map('intval', explode(',', (string)get_config('local_ignite_avatar', 'cofounders'))));
        return $userid > 0 && in_array($userid, $ids, true);
    }

    /**
     * What someone chose, checked and put in its stored form: slot => ['id' => ..., 'colors' => [key => colour]].
     * Unknown accessories, colours an accessory does not have and accessories the account may not wear are refused.
     */
    public static function check(array $choices, int $userid): array {
        $look = [];
        foreach ($choices as $slot => $choice) {
            $id = (string)($choice['id'] ?? '');
            if ($id === '') {
                continue;
            }
            $item = in_array($slot, self::SLOTS, true) ? self::find($slot, $id) : null;
            if (!$item) {
                throw new \invalid_parameter_exception('Unknown accessory');
            }
            if (!self::allowed($item, $userid)) {
                throw new \moodle_exception('locked', 'local_ignite_avatar');
            }
            $look[$slot] = ['id' => $id, 'colors' => self::colors($item, $choice['colors'] ?? [])];
        }
        return $look;
    }

    /** Whether people may change an accessory's colours. Switched off, every accessory has its own, whatever was chosen before. */
    public static function recolor(): bool {
        return !empty(get_config('local_ignite_avatar', 'colors'));
    }

    /** The colours that differ from an accessory's own, in the order it lists them. */
    private static function colors(array $item, array $chosen): array {
        $known = array_column($item['colors'], 'default', 'key');
        $colors = [];
        foreach ($chosen as $key => $color) {
            if (!isset($known[$key]) || !is_string($color) || !preg_match('/^#[0-9a-f]{6}$/iD', $color)) {
                throw new \invalid_parameter_exception('Unknown colour');
            }
        }
        foreach (self::recolor() ? $known : [] as $key => $default) {
            $color = strtolower($chosen[$key] ?? $default);
            if ($color !== $default) {
                $colors[$key] = $color;
            }
        }
        return $colors;
    }

    /** Every colour of an accessory in a look, chosen or its own. */
    public static function palette(string $slot, array $choice): array {
        return $choice['colors'] + array_column(self::find($slot, $choice['id'])['colors'], 'default', 'key');
    }
}