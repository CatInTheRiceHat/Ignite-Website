<?php
// Checks how donations from Givebutter are read, without a Moodle site: the plugin's own classes run against small stand-ins
// for the Moodle functions they call. Run with: php tests/ignite-gifts.php
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $config = ['givebuttersecret' => 'the-secret'];
    $checks = 0;

    function get_config(string $component, string $name) {
        global $config;
        return $config[$name] ?? false;
    }
    function fix_utf8(string $text): string {
        return mb_convert_encoding($text, 'UTF-8', 'UTF-8');
    }
    final class core_text {
        public static function strlen(string $text): int {
            return mb_strlen($text);
        }
        public static function substr(string $text, int $start, int $length): string {
            return mb_substr($text, $start, $length);
        }
        public static function strtolower(string $text): string {
            return mb_strtolower($text);
        }
    }
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        $checks++;
        fwrite(STDERR, "PASS $message\n");
    }
}

namespace core {
    /** Stand-in for Moodle's encryption: settings are read back as they were written. */
    final class encryption {
        public static function decrypt(string $text): string {
            return $text;
        }
    }
}

namespace {
    $plugin = __DIR__ . '/../moodle/local/ignite';
    require $plugin . '/classes/givebutter.php';
    require $plugin . '/classes/gifts.php';
    require $plugin . '/classes/supporters.php';
    use local_ignite\gifts;
    use local_ignite\givebutter;
    use local_ignite\supporters;

    /** A donation as Givebutter's API describes it, with some parts changed. */
    function donation(array $change = [], array $answers = []): array {
        $fields = [];
        foreach ($answers as $id => $value) {
            $fields[] = ['id' => count($fields) + 1, 'field_id' => $id, 'title' => 'Question', 'type' => 'checkbox', 'value' => $value];
        }
        return givebutter::read($change + ['id' => 'abc123', 'campaign_code' => 'QJKJUR', 'status' => 'succeeded', 'currency' => 'USD', 'email' => 'donor@example.com',
            'amount' => 25, 'donated' => 25, 'fee' => 1.03, 'fee_covered' => 0, 'is_offline' => false, 'custom_fields' => $fields,
            'utm_parameters' => ['utm_content' => str_repeat('a', 32)], 'transactions' => [['captured' => true, 'refunded' => false,
                'line_items' => [['type' => 'donation', 'subtype' => 'donation', 'total' => 25]]]]]);
    }

    // The four ways a donor can answer. Embers and the wall are asked for separately.
    foreach ([[false, false], [true, false], [false, true], [true, true]] as [$embers, $wall]) {
        $read = donation([], [475983 => $embers ? 'on' : 'off', 475987 => $wall ? 'on' : 'off', 475988 => $wall ? 'Maya O’Neil' : '']);
        check($read['embers'] === $embers && $read['wall'] === $wall && $read['paid'] === true,
            'Embers ' . ($embers ? 'yes' : 'no') . ' and the wall ' . ($wall ? 'yes' : 'no') . ' are read apart');
    }
    check(donation([], [475983 => 'perhaps', 475987 => 'off'])['embers'] === null, 'An answer that is neither yes nor no is left for staff');
    check(donation([], [1 => 'on'])['embers'] === null, 'If none of the questions are known, that is no silent no');

    // What was given, in cents, without fees and tips.
    check(donation()['cents'] === 2500, 'An amount is read in cents');
    check(donation(['amount' => 28.5, 'fee_covered' => 1.25])['cents'] === 2500, 'Fees and tips the donor covers do not count');
    // The numbers of the first real donation, 2026-12-30: $5, with Givebutter's fee taken out of it.
    $five = ['amount' => 5, 'fee' => 0.45, 'fee_covered' => 0, 'donated' => 4.55, 'payout' => 5, 'transactions' => [['captured' => true, 'refunded' => false,
        'line_items' => [['type' => 'donation', 'subtype' => 'donation', 'quantity' => 1, 'price' => 5, 'discount' => 0, 'total' => 5]]]]];
    check(donation($five)['cents'] === 500 && gifts::embers_for(donation($five)['cents']) === 50, 'A fee taken out of the gift does not cost the learner Embers');
    check(donation(['fee' => 1.03, 'donated' => 23.97])['cents'] === 2500, 'A fee taken out of the gift does not cost the donor a tier');
    check(donation(['fee' => 1.03, 'donated' => 13.97])['cents'] === 1500, 'What was given back does not count');
    check(array_map([gifts::class, 'embers_for'], [500, 1000, 2500, 5000, 10000, 1279, 5]) === [50, 100, 250, 500, 1000, 127, 0],
        'Every $1 gives 10 Embers, and part of an Ember is dropped');
    check(str_contains(file_get_contents(__DIR__ . '/../src/lib/donations.ts'), 'EMBERS_PER_DOLLAR = ' . gifts::EMBERS_PER_DOLLAR . ';'),
        'The website and the Hub promise the same number of Embers');

    // What does not count as paid.
    foreach (['failed' => ['status' => 'failed'], 'pending' => ['status' => 'pending'], 'refunded' => ['status' => 'refunded'],
            'foreign' => ['currency' => 'EUR'], 'offline' => ['is_offline' => true]] as $kind => $change) {
        check(donation($change)['paid'] === false, "A $kind donation is not paid");
    }

    // Who may call the webhook.
    check(givebutter::signed('{}', ['HTTP_SIGNATURE' => 'the-secret']) && givebutter::signed('{}', ['HTTP_X_GIVEBUTTER_SIGNATURE' => hash_hmac('sha256', '{}', 'the-secret')]),
        'Both of the signatures Givebutter describes are taken');
    check(!givebutter::signed('{}', []) && !givebutter::signed('{}', ['HTTP_SIGNATURE' => 'other']) &&
        !givebutter::signed('{ }', ['HTTP_X_GIVEBUTTER_SIGNATURE' => hash_hmac('sha256', '{}', 'the-secret')]), 'No signature, a wrong one and a changed body are refused');
    $config['givebuttersecret'] = '';
    check(!givebutter::signed('{}', ['HTTP_SIGNATURE' => '']), 'Without a secret nobody is let in');

    // Names for the Wall of Supporters.
    foreach (['Ishita Shah', 'José & Ana Muñoz', '李小龙', 'Jean-Luc Picard Jr.', 'Nazir Ahmed', 'Class of 2027'] as $name) {
        check(supporters::fine(supporters::tidy($name)), "$name goes up by itself");
    }
    foreach (['f.u.c.k', 'Sh1t', 'a@b.com', 'buy now www.spam.com', 'Call 555-123-4567', 'X', str_repeat('ab ', 30)] as $name) {
        check(!supporters::fine(supporters::tidy($name)), substr($name, 0, 20) . ' waits for staff');
    }
    check(supporters::tidy("  <b>Bob</b>\n Smith\u{202E} ") === 'Bob Smith', 'Tags, line breaks and hidden characters are taken out');
    // The same amounts as DONATION_AMOUNTS on the website.
    foreach ([100 => 'Ember', 500 => 'Ember', 999 => 'Ember', 1000 => 'Flare', 2500 => 'Solaris', 4999 => 'Solaris', 5000 => 'Cobalt', 10000 => 'Nova', 250000 => 'Nova'] as $cents => $tier) {
        check(supporters::tier($cents) === $tier, "$cents cents is $tier");
    }

    // The box on the Shop: the page does not move when a code is redeemed, mistakes are red, and confetti falls only for Embers.
    $plugin = dirname(__DIR__) . '/moodle/local/ignite/';
    [$shop, $css, $script] = array_map(static fn(string $file): string => file_get_contents($plugin . $file), ['templates/shop.mustache', 'shop.css', 'shop-gift.js']);
    check(!str_contains(file_get_contents($plugin . 'redeem.php'), "'gift-code'"), 'Redeeming does not jump down to the box');
    check(str_contains($shop, '{{#added}} data-added{{/added}}') && str_contains($shop, '{{#problem}} ignite-shop__gift-said--problem{{/problem}}'),
        'The box says whether Embers were added or something was wrong');
    check(str_contains($css, '.ignite-shop__gift-said--problem { color: #b3261e; }') && str_contains($css, 'input[aria-invalid="true"] { border-color: #b3261e; }'),
        'A code that does not work is said in red');
    check(str_contains($script, 'prefers-reduced-motion') && substr_count($script, 'confetti();') === 2, 'Confetti keeps still for people who ask for less motion');

    fwrite(STDOUT, "$checks checks passed\n");
}
