<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

use local_ignite\giftcards\routes;

defined('MOODLE_INTERNAL') || die();

/** The staff side of Ignite Family Referrals: the settings, who takes part, what waits for a decision, and the money. */
final class family_desk {
    /** What staff can filter the gift cards by, and the states each has. */
    public const VIEWS = ['review' => ['review'], 'available' => ['available'], 'processing' => family_rewards::PROCESSING, 'fulfilled' => ['sent'],
        'failed' => ['failed'], 'rejected' => ['rejected']];
    private const PAGE = 50;
    /** The most friends a milestone can ask for, and the highest monthly limit. */
    private const MOST_FRIENDS = 100000;
    private const MOST_LIMIT = 100000;

    private static function say(string $key, $a = null): string {
        return get_string('familydesk_' . $key, 'local_ignite', $a);
    }

    private static function date(int $time): string {
        return $time > 0 ? (new \DateTime('@' . $time))->setTimezone(\core_date::get_user_timezone_object())->format('n/j/y, H:i') : '';
    }

    /** "$25" or "$25 and €10", and "$0" for nothing. */
    private static function money(array $sums): string {
        $parts = [];
        foreach (array_filter($sums) as $currency => $amount) {
            $parts[] = family_rewards::money($amount, $currency);
        }
        return $parts ? implode(' + ', $parts) : family_rewards::money(0, 'USD');
    }

    public static function data(string $view, string $search): array {
        $view = isset(self::VIEWS[$view]) ? $view : '';
        $url = new \moodle_url('/local/ignite/familydesk.php');
        return ['url' => $url->out(false), 'sesskey' => sesskey(), 'warnings' => self::warnings(), 'numbers' => self::numbers(),
            'rewards' => self::rewards($view), 'views' => self::views($view, $url), 'families' => self::families($search), 'search' => $search,
            'export' => (new \moodle_url($url, ['export' => 1, 'sesskey' => sesskey()]))->out(false),
            'provider' => (new \moodle_url('/admin/settings.php', ['section' => 'local_ignite'], 'admin-giftroute'))->out(false)] + self::settings();
    }

    /** What stands in the way of a gift card going out, in words. */
    private static function warnings(): array {
        if (!family::on()) {
            return [self::say('warn_off')];
        }
        if (!family_rewards::on()) {
            return [self::say('warn_nogifts')];
        }
        $route = routes::current();
        $found = [];
        if ($route === '') {
            $found[] = self::say('warn_route');
        } else if (!routes::get($route)->real()) {
            $found[] = self::say('warn_test', get_string('giftroute_' . str_replace('-', '_', $route), 'local_ignite'));
        }
        $limits = family_rewards::limits();
        // The limits are for a provider. Staff who buy by hand see for themselves what they spend.
        foreach ($route === '' ? [] : array_unique(array_column(family_rewards::milestones(), 'currency')) as $currency) {
            if (empty($limits[$currency])) {
                $found[] = self::say('warn_limit', $currency);
            } else if ($limits[$currency] <= (family_rewards::spent(family_rewards::month(time()))[$currency] ?? 0)) {
                $found[] = self::say('warn_reached', $currency);
            }
            if (!routes::get($route)->ready($currency)) {
                $found[] = self::say('warn_ready', $currency);
            }
        }
        return $found;
    }

    private static function numbers(): array {
        global $DB;
        $totals = referrals::totals();
        $states = $DB->get_records_sql_menu('SELECT state, COUNT(1) FROM {local_ignite_refreward} GROUP BY state');
        $count = static fn(array $of): string => number_format(array_sum(array_intersect_key($states, array_flip($of))));
        $parents = $DB->get_records_sql_menu('SELECT state, COUNT(1) FROM {local_ignite_refparent} GROUP BY state');
        $rows = ['qualified' => number_format($totals['qualified']), 'pending' => number_format($totals['pending']),
            'joined' => number_format($parents[family::JOINED] ?? 0),
            'available' => $count(['available']), 'processing' => $count(family_rewards::PROCESSING), 'fulfilled' => $count(['sent']), 'failed' => $count(['failed']),
            'month' => self::money(family_rewards::spent(family_rewards::month(time()))), 'spent' => self::money(family_rewards::sums(family_rewards::SPENT)),
            'owed' => self::money(family_rewards::sums(family_rewards::OWED))];
        return array_map(static fn(string $key, string $value): array => ['label' => self::say('n_' . $key), 'value' => $value], array_keys($rows), $rows);
    }

    private static function views(string $view, \moodle_url $url): array {
        $list = [['label' => self::say('view_all'), 'url' => (new \moodle_url($url, null, 'rewards'))->out(false), 'current' => $view === '']];
        foreach (array_keys(self::VIEWS) as $name) {
            $list[] = ['label' => self::say('view_' . $name), 'url' => (new \moodle_url($url, ['view' => $name], 'rewards'))->out(false), 'current' => $view === $name];
        }
        return $list;
    }

    /** The gift cards, the ones that wait for staff first. */
    private static function rewards(string $view): array {
        global $DB;
        $hand = family_rewards::by_hand();
        [$in, $params] = $view === '' ? ['', []] : $DB->get_in_or_equal([...self::VIEWS[$view], ...($hand && $view === 'review' ? ['approved'] : [])]);
        $rows = $DB->get_records_sql('SELECT w.*, u.firstname, u.lastname, u.deleted FROM {local_ignite_refreward} w LEFT JOIN {user} u ON u.id = w.userid ' .
            ($in ? "WHERE w.state $in " : '') . "ORDER BY CASE WHEN w.state IN ('review', 'unsure', 'failed'" . ($hand ? ", 'approved'" : '') . ") THEN 0 ELSE 1 END, w.timemodified DESC, w.id DESC", $params, 0, self::PAGE);
        $list = [];
        foreach ($rows as $row) {
            $actions = match ($row->state) {
                'review' => ['approve', 'reject'],
                'approved' => $hand ? ['bought', 'reject'] : ['reject'],
                'rejected' => $row->email || !$row->timeclaimed ? ['approve'] : [],
                'failed' => $row->email ? ['retry', 'reject'] : ['reject'],
                'pending', 'unsure' => ['look', 'lost'],
                default => [],
            };
            $buy = $hand && $row->state === 'approved';
            $gift = family_rewards::money((int)$row->amount, $row->currency);
            $list[] = ['id' => $row->id, 'gift' => $gift, 'friends' => number_format($row->friends),
                'student' => self::student($row), 'email' => (string)($row->email ?? ($row->userid > 0 ? family::of((int)$row->userid)?->email : '')), 'state' => self::say('state_' . ($buy ? 'buy' : $row->state)), 'attention' => $buy || in_array($row->state, ['review', 'unsure', 'failed'], true),
                'grade' => self::grade((int)$row->userid, (string)$row->email), 'flags' => family_signals::words(explode(',', (string)$row->flags)), 'problem' => $buy ? '' : self::problem((string)$row->problem),
                'claimed' => self::date((int)$row->timeclaimed), 'sent' => self::date((int)$row->timesent), 'route' => $row->route ? get_string('giftroute_' . str_replace('-', '_', $row->route), 'local_ignite') : '',
                'txn' => (string)$row->txn, 'key' => (string)$row->requestkey,
                'found' => in_array($row->state, ['pending', 'unsure'], true),
                'actions' => array_map(static fn(string $do): array => ['do' => $do, 'label' => self::say('do_' . $do), 'main' => in_array($do, ['approve', 'retry', 'bought'], true),
                    'confirm' => in_array($do, ['approve', 'retry', 'lost', 'reject', 'bought'], true) ? self::say('sure_' . $do, ['gift' => $gift, 'email' => (string)$row->email]) : null], $actions)];
        }
        return $list;
    }

    /** Why a gift card has not gone out, in words. A provider's own code stays as it is. */
    private static function problem(string $problem): string {
        return in_array($problem, ['route', 'limit'], true) ? self::say('problem_' . $problem) : $problem;
    }

    private static function student(\stdClass $row): array {
        if (family::guest((int)$row->userid)) {
            $staff = family::staff((int)$row->userid);
            return $staff ? ['name' => self::say('staff', trim($staff->firstname . ' ' . $staff->lastname)),
                'url' => (new \moodle_url('/user/profile.php', ['id' => $staff->id]))->out(false)] : ['name' => self::say('guest'), 'url' => null];
        }
        return $row->userid > 0 && $row->firstname !== null && !$row->deleted ? ['name' => trim($row->firstname . ' ' . $row->lastname),
            'url' => (new \moodle_url('/user/profile.php', ['id' => $row->userid]))->out(false)] : ['name' => self::say('erased'), 'url' => null];
    }

    /** A college student who takes part with their own address, and the grade they chose. Nothing for a parent's address. */
    private static function grade(int $userid, string $email): string {
        $email = $email === '' && $userid > 0 ? (string)family::of($userid)?->email : $email;
        $grade = $userid > 0 ? family::college($userid, $email) : '';
        return $grade === '' ? '' : self::say('college', $grade);
    }

    /** The parents who take part, latest first, with what looks unusual about the family's friends. */
    private static function families(string $search): array {
        global $DB;
        $where = '';
        $params = [];
        if ($search !== '') {
            $like = '%' . $DB->sql_like_escape($search) . '%';
            $where = 'AND (' . $DB->sql_like('p.email', '?', false) . ' OR ' . $DB->sql_like($DB->sql_concat('u.firstname', "' '", 'u.lastname'), '?', false) . ')';
            $params = [$like, $like];
        }
        $rows = $DB->get_records_sql("SELECT p.*, u.firstname, u.lastname, u.deleted FROM {local_ignite_refparent} p LEFT JOIN {user} u ON u.id = p.userid
            WHERE COALESCE(u.deleted, 0) = 0 $where ORDER BY p.timemodified DESC, p.id DESC", $params, 0, self::PAGE);
        $list = [];
        foreach ($rows as $row) {
            [$qualified, $pending] = referrals::numbers((int)$row->userid);
            $current = family::current($row);
            $list[] = ['id' => $row->id, 'student' => self::student($row), 'email' => $row->email, 'grade' => self::grade((int)$row->userid, $row->email), 'qualified' => number_format($qualified), 'pending' => number_format($pending),
                'state' => self::say(!$current ? 'p_old' : ($row->state === family::JOINED && !$row->mail ? 'p_quiet' : 'p_joined')),
                'flags' => $qualified ? family_signals::words(family_signals::of((int)$row->userid, 0, $row->email)) : [],
                'canresend' => $current, 'canrevoke' => $row->state === family::JOINED, 'resend' => self::say('do_resend')];
        }
        return $list;
    }

    // What staff can do.

    /** Send a parent their private link again. Returns what happened, for a message. */
    public static function resend(int $id): string {
        global $DB;
        access::administrator();
        require_sesskey();
        $parent = $DB->get_record('local_ignite_refparent', ['id' => $id], '*', MUST_EXIST);
        if (!family::on() || !family::current($parent)) {
            return 'off';
        }
        if ($parent->state === family::JOINED) {
            if (family_links::busy($id)) {
                return 'wait';
            }
            family_mail::queue('access', $id);
            return 'sent';
        }
        if (family::guest((int)$parent->userid)) {
            family::join($parent);
            return 'sent';
        }
        return family::ask($DB->get_record('user', ['id' => $parent->userid], '*', MUST_EXIST), $parent->email);
    }

    /** End every private link of this parent at once. They can ask for a new one on the page. */
    public static function revoke(int $id): void {
        global $DB;
        access::administrator();
        require_sesskey();
        $parent = $DB->get_record('local_ignite_refparent', ['id' => $id], '*', MUST_EXIST);
        foreach ($DB->get_fieldset('local_ignite_refparent', 'id', ['email' => $parent->email]) as $same) {
            family_links::end((int)$same);
        }
    }

    /** The settings as the form shows them, with two empty rows for new milestones. */
    private static function settings(): array {
        $limits = family_rewards::limits();
        $rows = array_values(family_rewards::milestones(true));
        for ($i = 0; $i < 2; $i++) {
            $rows[] = ['friends' => '', 'amount' => '', 'currency' => 'USD', 'on' => true];
        }
        $list = [];
        foreach ($rows as $i => $row) {
            $list[] = ['i' => $i, 'n' => $i + 1, 'friends' => $row['friends'], 'amount' => $row['amount'], 'on' => $row['on'],
                'currencies' => array_map(static fn(string $code): array => ['code' => $code, 'chosen' => $code === $row['currency']], array_keys(family_rewards::CURRENCIES))];
        }
        return ['familyreferrals' => access::enabled('familyreferrals'), 'giftcards' => access::enabled('giftcards'), 'giftreview' => family_rewards::reviewed(),
            'familyopen' => (bool)get_config('local_ignite', 'familyopen'), 'familyauto' => (bool)get_config('local_ignite', 'familyauto'), 'mostfriends' => self::MOST_FRIENDS, 'mostamount' => family_rewards::MOST, 'mostlimit' => self::MOST_LIMIT,
            'milestones' => $list, 'limits' => array_map(static fn(string $code): array => ['code' => $code, 'value' => $limits[$code] ?? 0], array_keys(family_rewards::CURRENCIES))];
    }

    /**
     * Save the form. $milestones has a row each with friends, amount, currency and on; a row without friends is left out. Returns
     * the name of a problem, or nothing when it is saved. Nothing is saved when there is a problem.
     */
    public static function save(array $switches, array $milestones, array $limits): string {
        access::administrator();
        require_sesskey();
        $list = [];
        foreach ($milestones as $row) {
            $friends = trim((string)($row['friends'] ?? ''));
            $amount = trim((string)($row['amount'] ?? ''));
            if ($friends === '' && $amount === '') {
                continue;
            }
            if (!preg_match('/^[1-9][0-9]{0,5}$/', $friends) || $friends > self::MOST_FRIENDS) {
                return 'friends';
            }
            if (!preg_match('/^[1-9][0-9]{0,5}$/', $amount) || $amount > family_rewards::MOST) {
                return 'amount';
            }
            if (!isset(family_rewards::CURRENCIES[$row['currency'] ?? ''])) {
                return 'currency';
            }
            if (isset($list[(int)$friends])) {
                return 'twice';
            }
            $list[(int)$friends] = ['friends' => (int)$friends, 'amount' => (int)$amount, 'currency' => $row['currency'], 'on' => !empty($row['on'])];
        }
        ksort($list);
        $most = [];
        foreach (array_keys(family_rewards::CURRENCIES) as $code) {
            $value = trim((string)($limits[$code] ?? '')) ?: '0';
            if (!preg_match('/^[0-9]{1,6}$/', $value) || $value > self::MOST_LIMIT) {
                return 'limit';
            }
            $most += (int)$value ? [$code => (int)$value] : [];
        }
        $values = ['giftmilestones' => json_encode(array_values($list)), 'giftlimits' => json_encode($most)];
        foreach (['familyreferrals', 'familyopen', 'giftcards', 'giftreview', 'familyauto'] as $name) {
            $values[$name] = empty($switches[$name]) ? '0' : '1';
        }
        foreach ($values as $name => $value) {
            $old = get_config('local_ignite', $name);
            if ($old !== $value) {
                set_config($name, $value, 'local_ignite');
                // Moodle's own list of setting changes says who changed it.
                add_to_config_log($name, $old === false ? null : $old, $value, 'local_ignite');
            }
        }
        return '';
    }

    /** Every gift card there ever was, as a spreadsheet. */
    public static function export(): never {
        global $CFG, $DB;
        access::administrator();
        require_sesskey();
        require_once($CFG->libdir . '/csvlib.class.php');
        $csv = new \csv_export_writer();
        $csv->set_filename('ignite-gift-cards');
        $csv->add_data(array_map([self::class, 'say'], ['csv_id', 'csv_studentid', 'csv_student', 'csv_friends', 'csv_amount', 'csv_currency', 'csv_state', 'csv_flags', 'csv_email',
            'csv_unlocked', 'csv_claimed', 'csv_approvedby', 'csv_approved', 'csv_provider', 'csv_key', 'csv_txn', 'csv_ordered', 'csv_sent', 'csv_problem']));
        $rows = $DB->get_recordset_sql('SELECT w.*, u.firstname, u.lastname, u.deleted, s.firstname AS stafffirst, s.lastname AS stafflast FROM {local_ignite_refreward} w
            LEFT JOIN {user} u ON u.id = w.userid LEFT JOIN {user} s ON s.id = w.approvedby ORDER BY w.id');
        $time = static fn($value): string => $value > 0 ? gmdate('Y-m-d H:i:s', (int)$value) : '';
        foreach ($rows as $row) {
            $csv->add_data(array_map([self::class, 'cell'], [$row->id, $row->userid > 0 && !family::guest((int)$row->userid) ? $row->userid : '', self::student($row)['name'], $row->friends, $row->amount, $row->currency, $row->state,
                implode('; ', family_signals::words(explode(',', (string)$row->flags))), $row->email, $time($row->timecreated), $time($row->timeclaimed),
                trim($row->stafffirst . ' ' . $row->stafflast), $time($row->timeapproved), $row->route, $row->requestkey, $row->txn, $time($row->timespent), $time($row->timesent), self::problem((string)$row->problem)]));
        }
        $rows->close();
        $csv->download_file();
    }

    /** A name somebody typed must not become a formula when the file is opened as a spreadsheet. */
    public static function cell($value): string {
        $value = (string)$value;
        return preg_match('/^[\s]*[=+\-@]/', $value) || preg_match('/^[\t\r\n]/', $value) ? "'" . $value : $value;
    }
}
