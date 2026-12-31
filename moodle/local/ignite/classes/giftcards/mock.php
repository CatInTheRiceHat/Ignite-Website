<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/**
 * A pretend provider for development. It sends nothing and costs nothing, but keeps a list of the gift cards it would have
 * made, so that a test can count them. The giftmock setting says how it behaves:
 *
 *   sent       every order goes out at once (the usual way)
 *   pending    the order is taken and goes out by the next time it is asked about
 *   refused    every order is turned down
 *   later      it is too busy to take an order
 *   lost       the gift card is made, but the answer never arrives
 *   dropped    the order never arrives, and neither does an answer
 */
final class mock implements provider {
    public function __construct(string $mode = '') {
    }

    public function real(): bool {
        return false;
    }

    public function ready(string $currency): bool {
        return true;
    }

    public function sender(): string {
        return get_string('giftroute_mock_sender', 'local_ignite');
    }

    public function send(order $order): outcome {
        return $this->place($order, (string)get_config('local_ignite', 'giftmock') ?: 'sent');
    }

    public function check(order $order): outcome {
        $orders = self::orders();
        $behaviour = (string)get_config('local_ignite', 'giftmock');
        if (!isset($orders[$order->key])) {
            // It never arrived. Like Giftogram, the same key can be sent again.
            return $this->place($order, $behaviour ?: 'sent');
        }
        if (in_array($behaviour, ['lost', 'dropped'], true)) {
            return outcome::unsure('mock: no answer');
        }
        return outcome::sent($orders[$order->key]['txn']);
    }

    private function place(order $order, string $behaviour): outcome {
        if ($behaviour === 'refused') {
            return outcome::refused('mock: turned down');
        }
        if ($behaviour === 'later') {
            return outcome::later('mock: too busy');
        }
        if ($behaviour === 'dropped') {
            return outcome::unsure('mock: no answer');
        }
        $txn = self::take($order);
        return match ($behaviour) {
            'lost' => outcome::unsure('mock: no answer'),
            'pending' => outcome::pending($txn),
            default => outcome::sent($txn),
        };
    }

    /** One gift card for each key, like the real thing. Returns its number. */
    private static function take(order $order): string {
        return \local_ignite\access::locked('giftmock', static function() use ($order): string {
            $orders = self::orders();
            $orders[$order->key] ??= ['txn' => 'mock-' . substr(sha1($order->key), 0, 12), 'amount' => $order->amount, 'currency' => $order->currency];
            set_config('giftmockorders', json_encode($orders), 'local_ignite');
            return $orders[$order->key]['txn'];
        });
    }

    /** Every gift card it would have made, by key. */
    public static function orders(): array {
        global $DB;
        // Read past the cache: a test asks from several processes at once.
        $kept = $DB->get_field('config_plugins', 'value', ['plugin' => 'local_ignite', 'name' => 'giftmockorders']);
        return json_decode((string)$kept, true) ?: [];
    }
}
