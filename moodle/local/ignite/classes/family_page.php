<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * What Ignite Family Referrals shows a parent. The numbers are the ones on the learner's own card, asked for at that moment.
 * Nothing here says who the friends are or anything about the learner's courses. A learner's first name is only used when one
 * parent has several children here and has to tell them apart.
 */
final class family_page {
    private static function say(string $key, $a = null): string {
        return get_string('family_' . $key, 'local_ignite', $a);
    }

    /** A short date the American way, such as 9/23/26. */
    private static function date(int $time): string {
        return $time > 0 ? (new \DateTime('@' . $time))->setTimezone(\core_date::get_user_timezone_object())->format('n/j/y') : '';
    }

    /** @param int $which the child to show, counted from 1 in the order they signed up */
    public static function data(\stdClass $parent, int $which): array {
        global $DB;
        $children = family::children($parent->email);
        $which = isset($children[$which - 1]) ? $which : 1;
        $userid = (int)$children[$which - 1]->userid;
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
        $data = self::progress($qualified, $offered, $have) + self::fuse($qualified, $offered, $have) + ['qualified' => number_format($qualified), 'pending' => number_format($pending),
            'link' => referrals::link(referrals::code($userid)), 'key' => 'family-' . substr(hash('sha256', referrals::code($userid)), 0, 12), 'form' => family_links::form(), 'url' => family_links::url(), 'child' => $which,
            'milestones' => self::milestones($qualified, $offered, $have), 'mail' => (bool)$parent->mail] + self::cards($offered, $have);
        if (count($children) > 1) {
            $names = $DB->get_records_list('user', 'id', array_column($children, 'userid'), '', 'id, firstname');
            foreach ($children as $i => $child) {
                $data['children'][] = ['name' => \local_ignite_emails\mail::name((string)$names[$child->userid]->firstname) ?: self::say('student', $i + 1),
                    'url' => (new \moodle_url(family_links::PAGE, ['child' => $i + 1]))->out(false), 'current' => $i + 1 === $which];
            }
        }
        return $data;
    }

    /**
     * The fuse, drawn by the script that draws the learner's, with a gift card on each bomb. Without gift cards the bombs are the
     * learner's own, with Embers. They stand evenly apart, so how far it has burnt is counted in bombs, as in referrals::view().
     */
    private static function fuse(int $count, array $offered, array $have): array {
        $words = [];
        foreach ($offered ? $offered + $have : referrals::MILESTONES as $friends => $one) {
            $one = $offered ? (array)($have[$friends] ?? $one) : $one;
            $words[$friends] = $offered ? family_rewards::money((int)$one['amount'], $one['currency']) : number_format($one);
        }
        ksort($words);
        $burnt = $before = 0;
        foreach ($words as $friends => $word) {
            $burnt += $offered && isset($have[$friends]) ? 1 : max(0, min(1, ($count - $before) / ($friends - $before)));
            $before = $friends;
        }
        $steps = array_map(number_format(...), array_keys($words));
        $last = array_pop($steps);
        return ['burnt' => round($burnt, 3), 'bombs' => count($words), 'marks' => implode(',', range(1, count($words))), 'labels' => implode('|', $words),
            'legend' => self::say($offered ? ($steps ? 'fusegifts' : 'fusegift') : 'fuseembers', (object)['steps' => implode(', ', $steps), 'last' => $last])];
    }

    /** The big number and its words: to the next gift card or, without one, to the learner's next Embers. */
    private static function progress(int $count, array $offered, array $have): array {
        foreach ($offered as $friends => $one) {
            if ($friends > $count && !isset($have[$friends])) {
                $left = $friends - $count;
                return ['goal' => number_format($friends), 'count' => number_format($count),
                    'message' => self::say($left === 1 ? 'left1' : ($left <= 3 ? 'leftfew' : 'left'), (object)['left' => number_format($left),
                        'gift' => family_rewards::money($one['amount'], $one['currency'])])];
            }
        }
        foreach (referrals::MILESTONES as $friends => $embers) {
            if ($friends > $count) {
                $left = $friends - $count;
                return ['goal' => number_format($friends), 'count' => number_format($count),
                    'message' => self::say($left === 1 ? 'embers1' : 'embersleft', (object)['left' => number_format($left), 'embers' => number_format($embers)])];
            }
        }
        return ['goal' => '', 'count' => number_format($count), 'message' => self::say('everything')];
    }

    /** Every milestone there is, the learner's Embers and the parent's gift card side by side. */
    private static function milestones(int $count, array $offered, array $have): array {
        $steps = array_unique([...array_keys(referrals::MILESTONES), ...array_keys($offered), ...array_keys($have)]);
        sort($steps);
        $rows = [];
        $next = false;
        foreach ($steps as $friends) {
            $gift = isset($have[$friends]) ? ['amount' => (int)$have[$friends]->amount, 'currency' => $have[$friends]->currency] : ($offered[$friends] ?? null);
            $reached = $friends <= $count;
            $rows[] = ['friends' => number_format($friends), 'one' => $friends === 1, 'reached' => $reached,
                'embers' => isset(referrals::MILESTONES[$friends]) ? number_format(referrals::MILESTONES[$friends]) : null,
                'gift' => $gift ? family_rewards::money($gift['amount'], $gift['currency']) : null,
                'state' => self::say($reached ? 'reached' : ($next ? 'later' : 'next'))];
            $next = $next || !$reached;
        }
        return $rows;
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
                'look' => ['sent' => 'green', 'available' => 'green', 'coming' => 'orange', 'rejected' => 'plain'][$state] ?? 'yellow',
                'state' => $ready ? '' : self::say('state_' . $state), 'rejected' => $state === 'rejected',
                'note' => match ($state) {
                    'coming', 'available', 'rejected' => '',
                    'sent' => self::say('note_sent', self::date((int)$one['timesent'])),
                    'failed' => self::say('note_failed'),
                    default => self::date((int)$one['timeclaimed'] ?: (int)$one['timecreated']),
                }];
        }
        return ['gifts' => $gifts, 'hasgifts' => (bool)$gifts, 'hasready' => in_array(true, array_column($gifts, 'ready'), true), 'offers' => (bool)$offered];
    }

    private static function friends(int $friends): string {
        return self::say($friends === 1 ? 'for1' : 'for', number_format($friends));
    }

    /** The claim page, for the link in the claim email. */
    public static function claim(\stdClass $reward, \stdClass $parent, string $token): array {
        return ['gift' => family_rewards::money((int)$reward->amount, $reward->currency), 'for' => self::friends((int)$reward->friends),
            'email' => $parent->email, 'token' => $token, 'url' => family_links::url()];
    }
}
