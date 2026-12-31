<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/** The ways a gift card can be sent, and the one in use. None is in use until staff choose one. */
final class routes {
    /** The name in the giftroute setting, the provider, and which of its two systems. */
    private const ALL = ['mock' => [mock::class, ''], 'giftogram-sandbox' => [giftogram::class, 'sandbox'],
        'giftogram-production' => [giftogram::class, 'production']];

    public static function get(string $name): ?provider {
        [$class, $mode] = self::ALL[$name] ?? [null, ''];
        return $class ? new $class($mode) : null;
    }

    /**
     * Whether a way may be used on this site. Real gift cards need the giftreal setting, which staff tick by itself before they
     * can choose one. A practice provider sends nothing, but parents would be told that their gift card is on its way, so
     * practice needs $CFG->ignite_giftcard_testing = true in config.php. No page can switch that on.
     */
    public static function allowed(string $name): bool {
        global $CFG;
        $provider = self::get($name);
        return $provider !== null && (bool)($provider->real() ? get_config('local_ignite', 'giftreal') : $CFG->ignite_giftcard_testing ?? false);
    }

    /** @return string[] the names that may be chosen on this site */
    public static function choices(): array {
        return array_values(array_filter(array_keys(self::ALL), [self::class, 'allowed']));
    }

    /** The name of the way in use, or nothing. */
    public static function current(): string {
        $name = (string)get_config('local_ignite', 'giftroute');
        return self::allowed($name) ? $name : '';
    }
}
