<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/** What a learner's saved Embers can be cashed in for, and the packages they have cashed in for. */
final class shop {
    /** Each tier's price in Embers and its prizes, cheapest tier first. A prize's code names its photo and its words. */
    public const TIERS = [
        'kindling' => [50, ['button-pin', 'sticky-notes', 'sticker']],
        'flame' => [100, ['enamel-pin', 'keychain', 'pen']],
        'blaze' => [250, ['pencil-pouch', 'notebook', 'sol-mate']],
        'bonfire' => [500, ['tote', 'baseball-cap']],
    ];
    /** Tiers with a prize still to be decided. It shows as a card with a question mark that nobody can pick. */
    private const UNDECIDED = ['bonfire'];
    /** Out of the box a package holds at least this many Embers of prizes, so nobody is mailed one small prize at a time. */
    public const DEFAULT_MINIMUM = 500;
    /**
     * Out of the box there is no wait between a learner's packages: the smallest package, the one package waiting at a time
     * and the monthly shipping day are the limits. Staff can set a number of days.
     */
    public const DEFAULT_WAIT = 0;
    /** The most of any one prize in a package. */
    public const MOST = 5;
    /** A package still waiting after this many days is cancelled, so that no address is kept for longer. */
    public const KEEP_DAYS = 30;
    /** A learner is told about a mailed or a cancelled package for this many days afterwards. */
    private const NEWS_DAYS = 30;
    /** The lines of a mailing address and the longest each may be. The country is picked from Moodle's own list. */
    public const LINES = ['name' => 100, 'line1' => 100, 'line2' => 100, 'city' => 60, 'region' => 60, 'postcode' => 20];
    /** Countries where every address has a state or province and a postal code. */
    private const ZONED = ['US', 'CA'];
    /** Reasons a package is refused that the Shop explains to the learner. */
    private const EXPLAINED = ['waiting', 'wait', 'empty', 'toomuch', 'toolittle', 'pretend'];
    private const DAY = 86400;

    /** Whether the orders table is there. The upgrade that adds it says so, and until then nothing reads or writes it. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'shoporders');
    }

    /** Whether learners can cash in. */
    public static function open(): bool {
        return access::enabled('shop') && access::enabled('shopcashin') && self::installed();
    }

    /** The limits staff set: the fewest Embers in a package, and the days between a learner's packages. Zero is no limit. */
    public static function rules(): array {
        $read = static function(string $name, int $default): int {
            $value = get_config('local_ignite', $name);
            return $value === false || $value === '' ? $default : max(0, (int)$value);
        };
        return ['minimum' => $read('shopminimum', self::DEFAULT_MINIMUM), 'wait' => $read('shopwait', self::DEFAULT_WAIT)];
    }

    /** Every prize's price in Embers, by its code. */
    public static function prices(): array {
        $prices = [];
        foreach (self::TIERS as [$price, $prizes]) {
            $prices += array_fill_keys($prizes, $price);
        }
        return $prices;
    }

    /** A package as the Shop's form sent it: how many of each real prize, never more than the most, zeros left out. */
    public static function basket(array $counts): array {
        $basket = [];
        foreach (array_keys(self::prices()) as $code) {
            $count = min(self::MOST, (int)($counts[$code] ?? 0));
            if ($count > 0) {
                $basket[$code] = $count;
            }
        }
        return $basket;
    }

    /** What a package costs in Embers. */
    public static function total(array $basket): int {
        $prices = self::prices();
        $total = 0;
        foreach ($basket as $code => $count) {
            $total += $prices[$code] * $count;
        }
        return $total;
    }

    /** A learner's packages, newest first. */
    public static function orders(int $userid): array {
        global $DB;
        return self::installed() ? array_values($DB->get_records('local_ignite_order', ['userid' => $userid], 'id DESC')) : [];
    }

    /** The Embers a learner's packages have used. A cancelled package gives its Embers back. */
    public static function spent(array $orders): int {
        return array_sum(array_map(static fn(\stdClass $order): int =>
            $order->status === 'cancelled' ? 0 : (int)$order->embers, $orders));
    }

    /**
     * Where a learner stands, from their packages newest first: the one still waiting to be mailed, the latest one that
     * was not cancelled, and when the wait after it ends. They can cash in once nothing is waiting and that wait is over.
     */
    public static function standing(array $orders, int $wait, int $now): array {
        $kept = array_values(array_filter($orders, static fn(\stdClass $order): bool => $order->status !== 'cancelled'));
        $waiting = array_values(array_filter($kept, static fn(\stdClass $order): bool => $order->status === 'placed'))[0] ?? null;
        $latest = $kept[0] ?? null;
        $next = $latest ? (int)$latest->timecreated + $wait * self::DAY : 0;
        return ['waiting' => $waiting, 'latest' => $latest, 'next' => $next, 'can' => !$waiting && $now >= $next];
    }

    /** Why a package cannot be cashed in, as the ending of the message that says so, or nothing when it can. */
    public static function refusal(array $basket, int $balance, array $standing, int $minimum): string {
        $total = self::total($basket);
        return match (true) {
            (bool)$standing['waiting'] => 'waiting',
            !$standing['can'] => 'wait',
            $total === 0 => 'empty',
            $total > $balance => 'toomuch',
            $total < $minimum => 'toolittle',
            default => '',
        };
    }

    /** Why the signed-in learner cannot cash in this package right now, or nothing when they can. */
    public static function problem(array $basket): string {
        $userid = access::learner('fuse');
        if (!self::open()) {
            return 'closed';
        }
        // A staff member's pretend XP is make-believe, so its Embers buy nothing.
        if (fuse::pretend() !== null) {
            return 'pretend';
        }
        $rules = self::rules();
        return self::refusal($basket, fuse::current()['balance'],
            self::standing(self::orders($userid), $rules['wait'], time()), $rules['minimum']);
    }

    /**
     * A mailing address as the form sent it: each line as plain text of a sensible length, and the names of the lines
     * that are needed and missing. The second address line is never needed; a state and a postal code are needed where
     * every address has them. A parent or guardian has to have ticked their box.
     */
    public static function address(array $lines, bool $guardian): array {
        $address = [];
        foreach (self::LINES as $line => $length) {
            $text = trim(preg_replace('/\s+/u', ' ', strip_tags((string)($lines[$line] ?? ''))) ?? '');
            $address[$line] = \core_text::substr($text, 0, $length);
        }
        $country = (string)($lines['country'] ?? '');
        $address['country'] = isset(self::countries()[$country]) ? $country : '';
        $optional = in_array($address['country'], self::ZONED, true) ? ['line2'] : ['line2', 'region', 'postcode'];
        $missing = [];
        foreach ($address as $line => $text) {
            if ($text === '' && !in_array($line, $optional, true)) {
                $missing[] = $line;
            }
        }
        if (!$guardian) {
            $missing[] = 'guardian';
        }
        return [$address, $missing];
    }

    /**
     * Cash in: the Embers are used, and the package waits for staff with its address. Everything is checked again under
     * the learner's own lock, so two clicks cannot order twice. Returns why it was refused, or nothing once it is ordered.
     */
    public static function place(array $basket, array $address): string {
        global $DB;
        $userid = access::learner('fuse');
        return access::locked('user:' . $userid, static function() use ($DB, $userid, $basket, $address): string {
            $why = self::problem($basket);
            if ($why === '') {
                $now = time();
                $DB->insert_record('local_ignite_order', (object)['userid' => $userid, 'items' => json_encode($basket),
                    'embers' => self::total($basket), 'status' => 'placed', 'address' => json_encode($address),
                    'timecreated' => $now, 'timemodified' => $now]);
            }
            return $why;
        });
    }

    /** Staff: the package has gone in the post, so its address is deleted. */
    public static function send(int $id): void {
        self::close($id, 'sent');
    }

    /** Staff: the package will not be mailed. The learner gets its Embers back and its address is deleted. */
    public static function cancel(int $id): void {
        self::close($id, 'cancelled');
    }

    private static function close(int $id, string $status): void {
        global $DB;
        access::administrator();
        require_sesskey();
        $userid = (int)$DB->get_field('local_ignite_order', 'userid', ['id' => $id], MUST_EXIST);
        access::locked('user:' . $userid, static function() use ($DB, $id, $status): void {
            // Only a package still waiting changes, so a second click on an old page does nothing.
            if ($DB->record_exists('local_ignite_order', ['id' => $id, 'status' => 'placed'])) {
                $DB->update_record('local_ignite_order', (object)['id' => $id, 'status' => $status, 'address' => null,
                    'timemodified' => time()]);
            }
        });
    }

    /**
     * Once a day. A package still waiting after KEEP_DAYS is cancelled: its address is deleted and the learner gets the
     * Embers back. No address is left on a package that is no longer waiting. Returns how many were cancelled.
     */
    public static function tidy(int $now): int {
        global $DB;
        if (!self::installed()) {
            return 0;
        }
        $late = $DB->get_records_select('local_ignite_order', 'status = ? AND timecreated < ?',
            ['placed', $now - self::KEEP_DAYS * self::DAY], 'id', 'id');
        foreach ($late as $order) {
            $DB->update_record('local_ignite_order', (object)['id' => $order->id, 'status' => 'cancelled', 'address' => null,
                'timemodified' => $now]);
        }
        $DB->set_field_select('local_ignite_order', 'address', null, 'status <> ? AND address IS NOT NULL', ['placed']);
        return count($late);
    }

    /**
     * The Shop page for the signed-in learner. $problem is why the package they just tried was refused, if one was, and $gift
     * is what happened to the gift code they just typed, if they did.
     */
    public static function data(string $problem = '', string $gift = ''): array {
        global $DB, $OUTPUT;
        $userid = access::learner('fuse');
        $now = time();
        $balance = fuse::current()['balance'];
        $open = self::open();
        $rules = self::rules();
        $orders = $open ? self::orders($userid) : [];
        $standing = self::standing($orders, $rules['wait'], $now);
        // The least a package can come to: the limit staff set, and never less than the cheapest prize.
        $least = max($rules['minimum'], min(self::prices()));
        $pretending = $open && fuse::pretend() !== null;
        // A learner fills a package only while one of theirs could go through.
        $picking = $open && !$pretending && $standing['can'] && $balance >= $least;
        $tiers = [];
        foreach (self::TIERS as $code => [$price, $prizes]) {
            $several = count($prizes) > 1;
            $tier = ['name' => get_string('shop_tier_' . $code, 'local_ignite'), 'price' => $price,
                'saved' => min($balance, $price),
                'pricelabel' => get_string($several ? 'shop_priceeach' : 'shop_price', 'local_ignite', $price),
                'progresslabel' => get_string('shop_progress', 'local_ignite', get_string('shop_tier_' . $code, 'local_ignite')),
                'status' => $balance >= $price ? get_string($several ? 'shop_enoughone' : 'shop_enough', 'local_ignite') :
                    get_string('shop_togo', 'local_ignite', $price - $balance),
                'prizes' => [], 'undecided' => in_array($code, self::UNDECIDED, true)];
            foreach ($prizes as $prize) {
                $name = self::name($prize);
                $tier['prizes'][] = ['name' => $name,
                    'description' => get_string('shop_prize_' . str_replace('-', '', $prize) . '_desc', 'local_ignite'),
                    'photo' => $OUTPUT->image_url('shop/' . $prize, 'local_ignite')->out(false),
                    // While the learner is filling a package, each prize they can afford has a "how many" box.
                    'pick' => $picking && $price <= $balance ? ['code' => $prize, 'price' => $price,
                        'most' => min(self::MOST, intdiv($balance, $price)),
                        'label' => get_string('shop_howmany', 'local_ignite'),
                        'which' => get_string('shop_howmany_of', 'local_ignite', $name),
                        'fewer' => get_string('shop_fewer', 'local_ignite', $name),
                        'more' => get_string('shop_more', 'local_ignite', $name)] : null];
            }
            $tiers[] = $tier;
        }
        $limits = ($rules['minimum'] ? 'm' : '') . ($rules['wait'] ? 'w' : '');
        $context = \context_system::instance();
        $waiting = self::installed() && has_capability('moodle/site:config', $context) &&
            has_capability('local/ignite:configure', $context) ? $DB->count_records('local_ignite_order', ['status' => 'placed']) : null;
        return ['balance' => $balance, 'tiers' => $tiers, 'ember' => $OUTPUT->image_url('ember', 'local_ignite')->out(false),
            'saved' => get_string($balance === 1 ? 'shop_saved1' : 'shop_saved', 'local_ignite'),
            // Staff are shown how many packages are waiting for them, while cashing in is open or one is still to be mailed.
            'desk' => $waiting === null || (!$open && !$waiting) ? null : ['url' => (new \moodle_url('/local/ignite/orders.php'))->out(false),
                'label' => get_string($waiting === 1 ? 'shop_desk1' : 'shop_desk', 'local_ignite', $waiting)],
            'pretending' => $pretending ? get_string('shop_error_pretend', 'local_ignite') : '',
            'problem' => $open && in_array($problem, self::EXPLAINED, true) ? get_string('shop_error_' . $problem, 'local_ignite') : '',
            'notice' => $open ? self::notice($orders, $standing, $now) : null,
            'gift' => gifts::box($userid, $gift),
            'rules' => $open && $limits !== '' ? get_string('shop_rules_' . $limits, 'local_ignite', (object)$rules) : '',
            'basket' => !$picking ? null : ['url' => (new \moodle_url('/local/ignite/checkout.php'))->out(false),
                'sesskey' => sesskey(), 'balance' => $balance, 'minimum' => $rules['minimum'],
                'of' => get_string('shop_basket_of', 'local_ignite', $balance),
                'empty' => get_string('shop_basket_empty', 'local_ignite'),
                'toolittle' => get_string('shop_basket_toolittle', 'local_ignite', '{n}'),
                'toomuch' => get_string('shop_basket_toomuch', 'local_ignite'),
                'ready' => get_string('shop_basket_ready', 'local_ignite', '{n}')]];
    }

    /** The address page for a package: what is in it, and the form a parent or guardian fills in. */
    public static function checkout(array $basket, array $address, array $missing): array {
        global $CFG, $OUTPUT, $USER;
        access::learner('fuse');
        $prices = self::prices();
        $items = [];
        $counts = [];
        foreach ($basket as $code => $count) {
            $items[] = ['line' => get_string('shop_item', 'local_ignite', (object)['count' => $count, 'name' => self::name($code)]),
                'embers' => get_string('fuse_embers', 'local_ignite', $prices[$code] * $count)];
            $counts[] = ['code' => $code, 'count' => $count];
        }
        $total = self::total($basket);
        $wrong = get_string('shop_to_missing', 'local_ignite');
        $autocomplete = ['name' => 'name', 'line1' => 'address-line1', 'line2' => 'address-line2', 'city' => 'address-level2',
            'region' => 'address-level1', 'postcode' => 'postal-code'];
        $lines = [];
        foreach (self::LINES as $line => $length) {
            $lines[] = ['line' => $line, 'label' => get_string('shop_to_' . $line, 'local_ignite'),
                'value' => $address[$line] ?? '', 'length' => $length, 'autocomplete' => $autocomplete[$line],
                'needed' => in_array($line, ['name', 'line1', 'city'], true),
                'error' => in_array($line, $missing, true) ? $wrong : ''];
        }
        // The country starts on the one in the learner's profile, or the site's own.
        $chosen = ($address['country'] ?? '') ?: (($USER->country ?? '') ?: ($CFG->country ?? ''));
        $countries = [];
        foreach (self::countries() as $code => $name) {
            $countries[] = ['code' => $code, 'name' => $name, 'chosen' => $code === $chosen];
        }
        return ['items' => $items, 'counts' => $counts, 'lines' => $lines, 'countries' => $countries,
            'total' => get_string('shop_checkout_total', 'local_ignite',
                (object)['total' => $total, 'left' => fuse::current()['balance'] - $total]),
            'countryerror' => in_array('country', $missing, true) ? $wrong : '',
            'guardianerror' => in_array('guardian', $missing, true) ? get_string('shop_to_guardianmissing', 'local_ignite') : '',
            'button' => get_string('shop_checkout_send', 'local_ignite', $total), 'sesskey' => sesskey(),
            'url' => (new \moodle_url('/local/ignite/checkout.php'))->out(false),
            'shopurl' => (new \moodle_url('/local/ignite/shop.php'))->out(false),
            'ember' => $OUTPUT->image_url('ember', 'local_ignite')->out(false)];
    }

    /** Staff: the packages waiting to be mailed, oldest first, each with its address; and the latest fifty sent or cancelled. */
    public static function desk(): array {
        global $DB;
        access::administrator();
        $waiting = [];
        $closed = [];
        if (self::installed()) {
            $waiting = $DB->get_records('local_ignite_order', ['status' => 'placed'], 'timecreated, id');
            $closed = $DB->get_records_select('local_ignite_order', 'status <> ?', ['placed'], 'timemodified DESC, id DESC', '*', 0, 50);
        }
        $users = $waiting || $closed
            ? $DB->get_records_list('user', 'id', array_unique(array_column($waiting + $closed, 'userid'))) : [];
        $countries = self::countries();
        $row = static function(\stdClass $order) use ($users, $countries): array {
            $user = $users[$order->userid] ?? null;
            $to = json_decode((string)$order->address, true) ?: [];
            $place = trim(implode(', ', array_filter([$to['city'] ?? '', $to['region'] ?? ''])) . ' ' . ($to['postcode'] ?? ''));
            return ['id' => (int)$order->id, 'learner' => $user ? fullname($user) : get_string('shop_desk_gone', 'local_ignite'),
                'username' => $user->username ?? '',
                'profile' => (new \moodle_url('/user/profile.php', ['id' => $order->userid]))->out(false),
                'ordered' => self::day((int)$order->timecreated), 'closed' => self::day((int)$order->timemodified),
                'items' => self::lines($order), 'embers' => get_string('fuse_embers', 'local_ignite', (int)$order->embers),
                'address' => !$to ? [] : array_values(array_filter([$to['name'] ?? '', $to['line1'] ?? '', $to['line2'] ?? '',
                    $place, $countries[$to['country'] ?? ''] ?? ($to['country'] ?? '')])),
                'deletes' => get_string('shop_desk_deletes', 'local_ignite',
                    self::day((int)$order->timecreated + self::KEEP_DAYS * self::DAY)),
                'status' => get_string('shop_desk_' . $order->status, 'local_ignite')];
        };
        return ['open' => self::open(), 'intro' => get_string('shop_desk_intro', 'local_ignite', self::KEEP_DAYS),
            'waiting' => array_values(array_map($row, $waiting)), 'haswaiting' => (bool)$waiting,
            'closed' => array_values(array_map($row, $closed)), 'hasclosed' => (bool)$closed,
            'sesskey' => sesskey(), 'url' => (new \moodle_url('/local/ignite/orders.php'))->out(false)];
    }

    /** What to tell a learner about their latest package: ordered and waiting, mailed, or cancelled with its Embers back. */
    private static function notice(array $orders, array $standing, int $now): ?array {
        $newest = $orders[0] ?? null;
        if ($standing['waiting']) {
            [$what, $order, $when] = ['ordered', $standing['waiting'], (int)$standing['waiting']->timecreated];
        } else if ($newest && $newest->status === 'cancelled' && $now - (int)$newest->timemodified < self::NEWS_DAYS * self::DAY) {
            [$what, $order, $when] = ['cancelled', $newest, (int)$newest->timemodified];
        } else if (!$standing['can'] || ($standing['latest'] && $now - (int)$standing['latest']->timemodified < self::NEWS_DAYS * self::DAY)) {
            // Mailed: said while the learner waits out any wait, and for a month after mailing even when there is none.
            [$what, $order, $when] = ['sent', $standing['latest'], (int)$standing['latest']->timemodified];
        } else {
            return null;
        }
        return ['title' => get_string('shop_' . $what . '_title', 'local_ignite'),
            'text' => get_string('shop_' . $what, 'local_ignite', (object)['items' => implode(', ', self::lines($order)),
                'embers' => (int)$order->embers, 'date' => self::day($when)]),
            // When the next package can be filled: after the wait, and never while one is still waiting.
            'next' => $now < $standing['next'] ? get_string('shop_next', 'local_ignite', self::day($standing['next'])) :
                ($standing['waiting'] ? get_string('shop_nextaftersent', 'local_ignite') : '')];
    }

    /** A package's prizes, one line each: "2 × Stick Around Sol Sticker". */
    private static function lines(\stdClass $order): array {
        $lines = [];
        foreach (self::basket(json_decode((string)$order->items, true) ?: []) as $code => $count) {
            $lines[] = get_string('shop_item', 'local_ignite', (object)['count' => $count, 'name' => self::name($code)]);
        }
        return $lines;
    }

    private static function name(string $code): string {
        return get_string('shop_prize_' . str_replace('-', '', $code), 'local_ignite');
    }

    /** A day as people read it, in the reader's own time zone: December 5, 2026. */
    private static function day(int $time): string {
        return userdate($time, '%B %d, %Y');
    }

    private static function countries(): array {
        return get_string_manager()->get_list_of_countries(true);
    }
}
