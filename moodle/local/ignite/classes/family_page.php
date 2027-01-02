<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * What Ignite Family Referrals shows a parent. The numbers are the ones on the learner's own card, asked for at that moment.
 * Nothing here says who the friends or the learner are, or anything about the learner's courses.
 */
final class family_page {
    private static function say(string $key, $a = null): string {
        return get_string('family_' . $key, 'local_ignite', $a);
    }

    /** These name the parent's student or family. Somebody who takes part for themselves reads the one that ends in _own. */
    private const OWN = ['title', 'lead', 'embers1', 'embersleft', 'fuseembers', 'bombembers', 'everything', 'share', 'sharetext', 'link', 'a_count', 'a_claim',
        'q_embers', 'a_embers', 'adult', 'adulterror'];
    /** Only parents and college students have Embers to ask about. */
    private const EMBERS = ['q_embers', 'a_embers'];

    /** @return string[] the words of the page itself that depend on who reads it, by name */
    public static function words(?\stdClass $parent = null): array {
        $own = $parent && self::own($parent);
        $guest = $parent && family::guest((int)$parent->userid);
        $names = array_diff(self::OWN, ['embers1', 'embersleft', 'fuseembers', 'bombembers', 'everything']);
        return ['a_once' => self::say($guest ? 'a_once_guest' : 'a_once')] + array_combine($names, array_map(static fn(string $name): string =>
            $guest && in_array($name, self::EMBERS, true) ? '' : self::one($name, $own), $names));
    }

    /** Whether they take part for themselves: a college student, or somebody who isn't on Ignite. */
    private static function own(\stdClass $parent): bool {
        return family::guest((int)$parent->userid) || family::college((int)$parent->userid, $parent->email) !== '';
    }

    private static function one(string $key, bool $own, $a = null): string {
        return self::say($own && in_array($key, self::OWN, true) ? $key . '_own' : $key, $a);
    }

    /** A short date the American way, such as 9/23/26. */
    private static function date(int $time): string {
        return $time > 0 ? (new \DateTime('@' . $time))->setTimezone(\core_date::get_user_timezone_object())->format('n/j/y') : '';
    }

    public static function data(\stdClass $parent): array {
        global $DB;
        $account = family::account($parent->email) ?? $parent;
        $userid = (int)$account->userid;
        $own = self::own($account);
        [$qualified, $pending] = referrals::numbers($userid);
        $offered = family_rewards::on() ? family_rewards::milestones() : [];
        $mine = $DB->get_records('local_ignite_refreward', ['userid' => $userid], 'friends');
        $have = array_column($mine, null, 'friends');
        foreach ($offered as $friends => $one) {
            if ($friends <= $qualified && !isset($have[$friends])) {
                // Unlocked by a friend a moment ago, and the task has not been round yet.
                family_rewards::reached($userid);
                $mine = $DB->get_records('local_ignite_refreward', ['userid' => $userid], 'friends');
                $have = array_column($mine, null, 'friends');
                break;
            }
        }
        $guest = family::guest($userid);
        $rewards = self::cards($offered, $have) + self::embers($qualified, $guest ? [] : referrals::grants($userid), $own, $guest, !$own && family::siblings($userid));
        return self::progress($qualified, $offered, $have, $own, $guest) + self::fuse($qualified, $offered, $have, $own, $guest) + ['qualified' => number_format($qualified), 'pending' => number_format($pending),
            'link' => referrals::link(referrals::code($userid)), 'send' => self::send(referrals::link(referrals::code($userid)), $own, $guest, (bool)$offered), 'image' => self::image(referrals::link(referrals::code($userid)), referrals::code($userid)), 'code' => referrals::code($userid), 'key' => 'family-' . substr(hash('sha256', referrals::code($userid)), 0, 12), 'form' => family_links::form(), 'url' => family_links::url(),
            'words' => self::words($account), 'mail' => (bool)$parent->mail, 'hasrewards' => $rewards['hasgifts'] || $rewards['hasembers']] + $rewards;
    }

    /** How many courses the messages say are planned, and in how many languages they are. */
    private const PLANNED = 18;
    private const LANGUAGES = 15;

    /**
     * The ready-made messages and the addresses that open an app with them. Chats share one, and Facebook, X and email each have
     * their own. They say about the sender only what is true: a parent's child is on Ignite, a college student is there themselves,
     * and of anybody else we don't know. The open courses are counted each time, and without any there is no number. Whoever can earn
     * gift cards says so, because it is an advertisement then. The link has a line of its own, so that no app takes a full stop for a
     * part of it. A post on X has room for 280 characters, of which any link takes 23.
     */
    private static function send(string $link, bool $own, bool $guest, bool $gifts): array {
        $who = $guest ? 'guest' : ($own ? 'own' : 'parent');
        $school = $own && !$guest ? '_own' : '';
        $open = course_catalog::open();
        $a = (object)['open' => $open, 'planned' => self::PLANNED, 'languages' => self::LANGUAGES];
        $count = match (true) { $open === 0 => '0', $open === 1 => '1', $open >= self::PLANNED => 'all', default => '' };
        $now = $open ? self::say('send_open' . $count, $a) : '';
        $gift = $gifts ? self::say('send_gift') : '';
        $join = static fn(string ...$parts): string => implode("\n\n", array_filter($parts));
        $line = static fn(string ...$parts): string => implode(' ', array_filter($parts));

        $text = $join(self::say('send_' . $who), $line(self::say('send_courses' . $school, $a), $now), $gift) . "\n\n";
        $message = $text . $link;
        $facebook = $join(self::say('send_facebook_' . $who), self::say('send_facebook_courses' . $school, $a), $line($now, self::say('send_facebook_pace')), $gift, $link);
        $x = $join($line(self::say('send_x', $a), self::say('send_x_open' . $count, $a)), $gifts ? self::say('send_x_gift') : '', $link);
        $email = $join(self::say('send_email_hi'), self::say('send_email_' . $who), self::say('send_email_courses', $a), self::say('send_email_list'),
            $line($now, self::say('send_email_pace')), self::say('send_email_link') . "\n" . $link, $gift);
        $to = static fn(string $address, array $fields): string => $address . http_build_query($fields, '', '&', PHP_QUERY_RFC3986);
        return ['text' => $text, 'message' => $message, 'whatsapp' => $to('https://wa.me/?', ['text' => $message]),
            // Facebook takes the link alone, and shows the picture and words that refer.php gives it. The message is copied, to paste above it.
            'facebook' => $to('https://www.facebook.com/sharer/sharer.php?', ['u' => $link]), 'facebookmessage' => $facebook,
            'x' => $to('https://x.com/intent/post?', ['text' => $x]),
            // iPhones want the & and Androids the ?, and each skips the other's.
            'sms' => $to('sms:?&', ['body' => $message]),
            // Mail programs only know a line break by both of its characters.
            'email' => $to('mailto:?', ['subject' => self::say('send_subject'), 'body' => str_replace("\n", "\r\n", $email)])];
    }

    /**
     * What family.js writes on the two pictures to share: the words, the sharer's own code, its QR code as rows of modules, and the
     * same counts as in the messages. Without an open course there is no number for it, and once all are open nothing is planned.
     */
    private static function image(string $link, string $code): string {
        global $CFG;
        require_once($CFG->libdir . '/tcpdf/tcpdf_barcodes_2d.php');
        $open = course_catalog::open();
        $count = static fn(int $number, string $words): array => ['number' => $number, 'words' => self::say($words)];
        $counts = [$count(self::PLANNED, $open >= self::PLANNED ? 'image_openall' : 'image_planned')];
        if ($open && $open < self::PLANNED) {
            $counts[] = $count($open, 'image_open');
        }
        $counts[] = $count(self::LANGUAGES, 'image_languages');
        $qr = (new \TCPDF2DBarcode($link, 'QRCODE,M'))->getBarcodeArray();
        return json_encode(['title' => self::say('image_title'), 'free' => self::say('image_free'), 'lead' => self::say('image_lead'), 'scan' => self::say('image_scan'),
            'how' => self::say('image_code', $code), 'code' => $code, 'counts' => $counts, 'qr' => array_map('implode', $qr['bcode'])], JSON_THROW_ON_ERROR);
    }

    /**
     * The fuse, drawn by the script that draws the learner's, with a gift card on each bomb, and under it the referrals it takes and
     * what they come to together, and then the learner's Embers. Without gift cards the bombs are the learner's own, with Embers. They stand evenly apart, so how far it has burnt is counted in bombs, as in referrals::view().
     */
    private static function fuse(int $count, array $offered, array $have, bool $own, bool $guest): array {
        $all = $offered ? $offered + $have : referrals::MILESTONES;
        ksort($all);
        $words = $totals = $currencies = [];
        $sum = 0;
        foreach ($all as $friends => $one) {
            $one = $offered ? (array)($have[$friends] ?? $one) : ['amount' => $one, 'currency' => ''];
            $say = static fn(int $amount): string => $offered ? family_rewards::money($amount, $one['currency']) : number_format($amount);
            $words[$friends] = $say((int)$one['amount']);
            // A gift card that was turned down is not part of what they get.
            $sum += ($one['state'] ?? '') === 'rejected' ? 0 : (int)$one['amount'];
            $totals[] = $say($sum);
            $currencies[$one['currency']] = true;
        }
        // Dollars and euros have no sum. While there are no gift cards, a guest's bombs say how many referrals they take.
        $totals = count($currencies) > 1 || ($guest && !$offered) ? [] : $totals;
        $words = $guest && !$offered ? array_combine(array_keys($words), array_map('number_format', array_keys($words))) : $words;
        $burnt = $before = 0;
        foreach ($words as $friends => $word) {
            $burnt += $offered && isset($have[$friends]) ? 1 : max(0, min(1, ($count - $before) / ($friends - $before)));
            $before = $friends;
        }
        $bombs = count($words);
        // The learner's own Embers stand under the gift cards, as far as their milestones go. A guest has none.
        $embers = $offered && !$guest ? array_map(static fn(int $friends): string => isset(referrals::MILESTONES[$friends]) ?
            get_string('fuse_embers', 'local_ignite', number_format(referrals::MILESTONES[$friends])) : '', array_keys($words)) : [];
        $legend = match (true) {
            $guest && !$offered => self::say('fusepaused'),
            !$offered => self::one('fuseembers', $own, end($totals)),
            $bombs === 1 => self::say('fusegift', number_format(array_key_last($words))),
            !$totals => self::say('fusegifts'),
            default => self::say('fusegiftstotal', end($totals)),
        };
        return ['burnt' => round($burnt, 3), 'bombs' => $bombs, 'marks' => implode(',', range(1, $bombs)), 'labels' => implode('|', $words),
            'steps' => implode('|', array_map(static fn(int $friends): string => number_format($friends) . ' ' . self::say($friends === 1 ? 'referral' : 'referrals'), array_keys($words))),
            'totals' => implode('|', array_map(static fn(string $total): string => self::say('fusesum', $total), $totals)),
            'embers' => implode('|', $embers),
            // Up to five always fit on a computer's screen.
            'legend' => $legend . (array_filter($embers) ? ' ' . self::one('bombembers', $own) : '') . ($bombs > 5 ? ' ' . self::say('fusescroll') : '')];
    }

    /** The big number and its words: to the next gift card or, without one, to the learner's next Embers. */
    private static function progress(int $count, array $offered, array $have, bool $own, bool $guest): array {
        foreach ($offered as $friends => $one) {
            if ($friends > $count && !isset($have[$friends])) {
                $left = $friends - $count;
                return ['goal' => number_format($friends), 'count' => number_format($count),
                    'message' => self::say($left === 1 ? 'left1' : ($left <= 3 ? 'leftfew' : 'left'), (object)['left' => number_format($left),
                        'gift' => family_rewards::money($one['amount'], $one['currency'])])];
            }
        }
        foreach ($guest ? [] : referrals::MILESTONES as $friends => $embers) {
            if ($friends > $count) {
                $left = $friends - $count;
                return ['goal' => number_format($friends), 'count' => number_format($count),
                    'message' => self::one($left === 1 ? 'embers1' : 'embersleft', $own, (object)['left' => number_format($left), 'embers' => number_format($embers)])];
            }
        }
        return ['goal' => '', 'count' => number_format($count), 'message' => $guest && !$offered ? '' : self::one('everything', $own)];
    }

    /** Every gift card there is, each with where it stands: to redeem, being looked at, redeemed or not reached yet. */
    private static function cards(array $offered, array $have): array {
        $steps = array_keys($offered + $have);
        sort($steps);
        $gifts = [];
        foreach ($steps as $friends) {
            $one = (array)($have[$friends] ?? $offered[$friends]);
            $state = $one['state'] ?? 'coming';
            $ready = $state === 'available';
            if ($ready && !family_rewards::on()) {
                continue;
            }
            $gifts[] = ['gift' => family_rewards::money((int)$one['amount'], $one['currency']), 'friends' => $friends, 'ready' => $ready,
                'needs' => number_format($friends) . ' ' . self::say($friends === 1 ? 'referral' : 'referrals'),
                'look' => ['sent' => 'green', 'available' => 'green', 'coming' => 'orange', 'rejected' => 'plain'][$state] ?? 'yellow',
                'state' => $ready ? '' : self::say('state_' . $state), 'rejected' => $state === 'rejected',
                'note' => match ($state) {
                    'coming', 'available', 'rejected' => '',
                    'sent' => self::say('note_sent', self::date((int)$one['timesent'])),
                    'failed' => self::say('note_failed'),
                    default => self::date((int)$one['timeclaimed'] ?: (int)$one['timecreated']),
                }];
        }
        // Side by side they look like a choice of one. Dollars and euros have no sum, and one that was turned down can't be earned.
        $all = $have + $offered;
        $states = array_map(static fn($one): string => ((array)$one)['state'] ?? 'coming', $all);
        $currencies = array_unique(array_column($all, 'currency'));
        $total = count($currencies) === 1 ? family_rewards::money((int)array_sum(array_column($all, 'amount')), reset($currencies)) : '';
        $more = count($all) > 1 && in_array('coming', $states, true) && !in_array('rejected', $states, true);
        return ['giftsall' => !$more ? '' : ($total === '' ? self::say('giftsall') : self::say('giftsalltotal', $total)),
            'gifts' => $gifts, 'hasgifts' => (bool)$gifts, 'hasready' => in_array(true, array_column($gifts, 'ready'), true), 'offers' => (bool)$offered];
    }

    /**
     * The learner's Embers at each milestone, under the gift cards: to redeem, redeemed or not reached yet.
     * Somebody without an account has none.
     */
    private static function embers(int $count, array $given, bool $own, bool $guest, bool $each): array {
        $who = $own ? '_own' : ($each ? '_each' : '');
        $steps = [];
        foreach ($guest ? [] : referrals::MILESTONES as $friends => $embers) {
            $had = isset($given[$friends]);
            $steps[] = ['amount' => number_format($given[$friends] ?? $embers), 'friends' => $friends, 'ready' => $friends <= $count && !$had, 'needs' => number_format($friends) . ' ' . self::say($friends === 1 ? 'referral' : 'referrals'),
                'look' => $had || $friends <= $count ? 'green' : 'orange', 'state' => self::say($had ? 'state_sent' : 'state_coming')];
        }
        return ['hasembers' => (bool)$steps, 'embersteps' => $steps, 'emberstitle' => $steps ? self::say('embersbox' . $who) : '',
            'emberstext' => $steps ? self::say('embersboxtext' . $who, number_format(array_sum(referrals::MILESTONES))) : ''];
    }

    private static function friends(int $friends): string {
        return self::say($friends === 1 ? 'for1' : 'for', number_format($friends));
    }

    /** The claim page, for the link in the claim email. */
    public static function claim(\stdClass $reward, \stdClass $parent, string $token): array {
        return ['gift' => family_rewards::money((int)$reward->amount, $reward->currency), 'for' => self::friends((int)$reward->friends),
            'email' => $parent->email, 'token' => $token, 'url' => family_links::url(), 'words' => self::words($parent)];
    }
}
