<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Reads donations from Givebutter. A webhook only says that something happened to a donation. What happened is always
 * looked up with Givebutter's API and our own key, so nothing in a webhook, an address or a browser can make up a donation.
 */
final class givebutter {
    private const API = 'https://api.givebutter.com/v1/transactions';
    /** The campaign and its three extra questions, as Givebutter numbers them. Staff can change them in the settings. */
    public const DEFAULTS = ['givebuttercampaign' => 'QJKJUR', 'givebutterembers' => '475983', 'givebutterwall' => '475987', 'givebuttername' => '475988'];
    /** Givebutter gives up on a webhook after ten seconds, so the lookup inside one has less. */
    private const PATIENCE = 6;
    /** A page of donations at a time, and never more pages than this in one go. */
    private const PAGES = 40;

    /** A setting that may be left empty for its usual value. */
    public static function setting(string $name): string {
        return trim((string)get_config('local_ignite', $name)) ?: self::DEFAULTS[$name];
    }

    /** The API key or the webhook's signing secret. Both are kept encrypted. */
    private static function secret(string $name): string {
        $kept = (string)get_config('local_ignite', $name);
        return $kept === '' ? '' : trim(\core\encryption::decrypt($kept));
    }

    /** Whether staff have filled in both secrets. */
    public static function ready(): bool {
        return (string)get_config('local_ignite', 'givebutterkey') !== '' && (string)get_config('local_ignite', 'givebuttersecret') !== '';
    }

    /**
     * Whether a webhook comes from Givebutter. Its help centre says the Signature header holds the signing secret itself. Its
     * developer pages say X-Givebutter-Signature holds an HMAC of the body. Either proves the sender knows the secret.
     */
    public static function signed(string $body, array $headers): bool {
        $secret = self::secret('givebuttersecret');
        if ($secret === '') {
            return false;
        }
        $digest = hash_hmac('sha256', $body, $secret);
        foreach (['HTTP_SIGNATURE', 'HTTP_X_GIVEBUTTER_SIGNATURE'] as $name) {
            $given = trim((string)($headers[$name] ?? ''));
            if ($given !== '' && (hash_equals($secret, $given) || hash_equals($digest, strtolower(preg_replace('/^sha256=/i', '', $given))))) {
                return true;
            }
        }
        return false;
    }

    /** One donation by its id, as Givebutter has it now, or null when there is none. */
    public static function fetch(string $id): ?array {
        $found = self::call(self::API . '/' . rawurlencode($id));
        return $found === null ? null : (array)($found['data'] ?? $found);
    }

    /** Every donation that is new or has changed since a moment, or all of them. */
    public static function changed(int $since): \Generator {
        for ($page = 1, $last = 1; $page <= $last && $page <= self::PAGES; $page++) {
            $asked = ['page' => $page] + ($since > 0 ? ['updatedAfter' => gmdate('Y-m-d\TH:i:s\Z', $since)] : []);
            $found = self::call(self::API . '?' . http_build_query($asked)) ?? [];
            $last = (int)($found['meta']['last_page'] ?? 1);
            foreach ((array)($found['data'] ?? []) as $transaction) {
                if (is_array($transaction)) {
                    yield $transaction;
                }
            }
        }
    }

    /** An answer from the API, or null for "not found". Anything else that is not an answer is an error, to be tried again. */
    private static function call(string $url): ?array {
        global $CFG;
        require_once($CFG->libdir . '/filelib.php');
        $key = self::secret('givebutterkey');
        if ($key === '') {
            throw new \moodle_exception('gift_error_key', 'local_ignite');
        }
        $curl = new \curl();
        $curl->setHeader(['Authorization: Bearer ' . $key, 'Accept: application/json']);
        $body = $curl->get($url, [], ['CURLOPT_TIMEOUT' => self::PATIENCE, 'CURLOPT_CONNECTTIMEOUT' => self::PATIENCE,
            'CURLOPT_FOLLOWLOCATION' => 0]);
        $status = $curl->get_errno() ? 0 : (int)($curl->get_info()['http_code'] ?? 0);
        if ($status === 404) {
            return null;
        }
        $answer = $status === 200 ? json_decode((string)$body, true) : null;
        if (!is_array($answer)) {
            // The number only: an answer could hold a donor's details.
            throw new \moodle_exception('gift_error_api', 'local_ignite', '', $status);
        }
        return $answer;
    }

    /**
     * What Ignite needs from a donation, out of all that Givebutter says about it. The cents are what was given to Ignite:
     * the smallest of the ways Givebutter states it, so a covered fee or a tip to Givebutter never counts.
     */
    public static function read(array $transaction): array {
        $status = strtolower((string)($transaction['status'] ?? ''));
        $parts = array_filter((array)($transaction['transactions'] ?? []), 'is_array');
        $refunded = str_contains($status, 'refund');
        $captured = true;
        $given = [];
        foreach ($parts as $part) {
            $refunded = $refunded || self::yes($part['refunded'] ?? false) === true;
            $captured = $captured && self::yes($part['captured'] ?? true) !== false;
            foreach (array_filter((array)($part['line_items'] ?? []), 'is_array') as $line) {
                if (($line['type'] ?? '') === 'donation' && ($line['subtype'] ?? '') === 'donation') {
                    $given[] = self::cents($line['total'] ?? null);
                }
            }
        }
        // "Donated" is what is left after a card fee the donor did not cover. The gift is what the donor gave, so that fee counts.
        $fee = max(0, self::cents($transaction['fee'] ?? null) - self::cents($transaction['fee_covered'] ?? null));
        $stated = [self::cents($transaction['donated'] ?? null) + $fee, self::cents($transaction['amount'] ?? null)];
        $answers = [];
        foreach (array_filter((array)($transaction['custom_fields'] ?? []), 'is_array') as $field) {
            $answers[(string)($field['field_id'] ?? $field['id'] ?? '')] = $field['value'] ?? '';
        }
        // Answers to questions we do not know mean the settings name the wrong ones: that is no "no".
        $lost = $answers && !array_intersect(array_map(self::setting(...), array_keys(self::DEFAULTS)), array_map('strval', array_keys($answers)));
        $labels = $transaction['utm_parameters'] ?? [];
        $labels = is_string($labels) ? json_decode($labels, true) : $labels;
        $name = $answers[self::setting('givebuttername')] ?? '';
        return [
            'id' => (string)($transaction['id'] ?? ''),
            'campaign' => (string)($transaction['campaign_code'] ?? ''),
            'paid' => $status === 'succeeded' && $captured && !$refunded && strtoupper((string)($transaction['currency'] ?? '')) === 'USD' &&
                self::yes($transaction['is_offline'] ?? false) !== true,
            'refunded' => $refunded,
            'cents' => max(0, min([...$stated, ...($given ? [array_sum($given)] : [])])),
            // True, false, or null for an answer that is not understood.
            'embers' => $lost ? null : self::yes($answers[self::setting('givebutterembers')] ?? false),
            'wall' => $lost ? null : self::yes($answers[self::setting('givebutterwall')] ?? false),
            'name' => is_string($name) ? $name : '',
            'reference' => is_array($labels) && is_string($labels['utm_content'] ?? null) ? $labels['utm_content'] : '',
            'email' => trim((string)($transaction['email'] ?? '')),
        ];
    }

    private static function cents($amount): int {
        return is_numeric($amount) ? (int)round((float)$amount * 100) : 0;
    }

    /** A yes or a no, however Givebutter spells it, or null when it is neither. */
    private static function yes($value): ?bool {
        if (is_array($value)) {
            $value = count($value) > 1 ? '?' : (string)reset($value);
        }
        return match (strtolower(trim(is_bool($value) ? ($value ? '1' : '0') : (string)$value))) {
            '1', 'true', 'yes', 'on', 'checked' => true,
            '', '0', 'false', 'no', 'off', 'unchecked', 'null' => false,
            default => null,
        };
    }
}
