<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/**
 * Gift cards from Giftogram, written from its public API reference (developers.giftogram.com, read on 2026-12-30). It has not
 * talked to the real service yet: Ignite's access is still being applied for, so try the sandbox first.
 *
 * What it relies on, from that reference:
 * - The key goes in the Authorization header by itself. The sandbox has its own address, keys and campaigns.
 * - An order names a campaign, and the campaign sets the currency. The amount is a whole number.
 * - external_id is ours. Sending the same one again gives back the first order and never makes a second.
 */
final class giftogram implements provider {
    private const API = ['sandbox' => 'https://sandbox-api.giftogram.com/api/v1', 'production' => 'https://api.giftogram.com/api/v1'];
    private const PATIENCE = 20;
    /** Answers that say for certain that no order was made. Everything else but 200, 201 and 429 leaves it open. */
    private const NO = [400, 401, 402, 403, 404, 422];

    public function __construct(private readonly string $mode) {
        if (!isset(self::API[$mode])) {
            throw new \coding_exception('Giftogram has a sandbox and a production system');
        }
    }

    public function real(): bool {
        return $this->mode === 'production';
    }

    public function ready(string $currency): bool {
        return (string)$this->setting('key') !== '' && isset(self::campaigns($this->setting('campaigns'))[$currency]);
    }

    public function sender(): string {
        return 'Giftogram';
    }

    private function setting(string $name): string {
        return trim((string)get_config('local_ignite', 'giftogram' . $this->mode . $name));
    }

    /** The campaigns setting: one line for each currency, such as "USD f3f940c3-0281-448d-886d-4969b3596826". */
    public static function campaigns(string $text): array {
        $found = [];
        foreach (preg_split('/\R/', $text) as $line) {
            if (preg_match('/^\s*([A-Z]{3})\s*[=:]?\s*([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\s*$/i', $line, $part)) {
                $found[strtoupper($part[1])] = strtolower($part[2]);
            }
        }
        return $found;
    }

    public function send(order $order): outcome {
        $campaign = self::campaigns($this->setting('campaigns'))[$order->currency] ?? '';
        if ($campaign === '' || $order->email === '') {
            return outcome::refused('no campaign or recipient');
        }
        return $this->ask('/orders', $order, ['external_id' => $order->key, 'campaign_id' => $campaign, 'denomination' => $order->amount,
            'subject' => get_string('giftcard_subject', 'local_ignite'), 'message' => get_string('giftcard_message', 'local_ignite'),
            // The parent's name is not needed, so it is not handed on.
            'recipients' => [['email' => $order->email, 'name' => get_string('giftcard_recipient', 'local_ignite')]]]);
    }

    public function check(order $order): outcome {
        if ($order->txn !== '') {
            $said = $this->ask('/orders/' . rawurlencode($order->txn), $order);
            // An order that was there before is not gone because it cannot be found for a moment.
            return $said->state === outcome::REFUSED && $said->txn === '' ? outcome::unsure($said->problem) : $said;
        }
        // Without an order number the same external_id is sent again: Giftogram answers with the first order if there is one.
        return $order->email === '' ? outcome::unsure('no order number') : $this->send($order);
    }

    private function ask(string $path, order $order, ?array $body = null): outcome {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');
        try {
            $key = \core\encryption::decrypt($this->setting('key'));
        } catch (\Throwable $problem) {
            // Giftogram was not asked at all.
            return $body === null ? outcome::unsure('key') : outcome::later('key');
        }
        try {
            $curl = new \curl();
            $curl->setHeader(['Authorization: ' . $key, 'Accept: application/json', 'Content-Type: application/json']);
            $options = ['CURLOPT_TIMEOUT' => self::PATIENCE, 'CURLOPT_CONNECTTIMEOUT' => self::PATIENCE, 'CURLOPT_FOLLOWLOCATION' => 0];
            $answer = $body === null ? $curl->get($this->address() . $path, [], $options) :
                $curl->post($this->address() . $path, json_encode($body, JSON_THROW_ON_ERROR), $options);
            $status = $curl->get_errno() ? 0 : (int)($curl->get_info()['http_code'] ?? 0);
        } catch (\Throwable $problem) {
            return outcome::unsure(get_class($problem));
        }
        $said = json_decode((string)$answer, true);
        $said = is_array($said) ? $said : [];
        if ($status === 429) {
            // For a new order: nothing was made. For one that is known: nothing was learnt.
            return $body === null ? outcome::unsure('429') : outcome::later(self::problem($status, $said));
        }
        if (in_array($status, self::NO, true)) {
            return outcome::refused(self::problem($status, $said));
        }
        $data = (array)($said['data'] ?? []);
        $txn = (string)($data['order_id'] ?? '');
        if (!in_array($status, [200, 201], true) || !preg_match('/^[\w-]{1,100}$/', $txn) || ($data['external_id'] ?? '') !== $order->key) {
            return outcome::unsure(self::problem($status, $said));
        }
        return match (strtolower((string)($data['status'] ?? ''))) {
            'delivered' => outcome::sent($txn),
            'sent' => outcome::sent($txn, false),
            // Giftogram gives the money for a bounced gift back by itself.
            'bounced', 'cancelled' => outcome::refused('order ' . strtolower($data['status']), $txn),
            default => outcome::pending($txn),
        };
    }

    /** The status, and Giftogram's name for the problem. Never its message, which could repeat somebody's address. */
    private static function problem(int $status, array $said): string {
        $fields = is_array($said['errors'] ?? null) ? implode(' ', array_filter(array_keys($said['errors']), 'is_string')) : '';
        return trim(substr(preg_replace('/[^\w. ]/', '', $status . ' ' . (is_string($said['type'] ?? null) ? $said['type'] : '') . ' ' . $fields), 0, 200));
    }

    private function address(): string {
        global $CFG;
        // A stand-in for the sandbox, for tests. Production always has its own address.
        return $this->mode === 'sandbox' && !empty($CFG->ignite_giftcard_testing) && !empty($CFG->ignite_giftogram_sandbox) ?
            $CFG->ignite_giftogram_sandbox : self::API[$this->mode];
    }
}
