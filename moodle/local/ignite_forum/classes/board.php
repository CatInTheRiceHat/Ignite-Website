<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum;

defined('MOODLE_INTERNAL') || die();

/** The forum: who may come in, who sees which post, and what posting, changing, upvoting and deleting do. */
final class board {
    /** Characters in a title and in the words of a post or reply, at most. */
    public const TITLE = 120;
    public const MAX = 2000;
    /** A poll has at least two choices and at most this many, each this many characters at most. */
    public const CHOICES = 6;
    public const CHOICE = 80;
    /** Posts loaded at a time. */
    public const PAGE = 20;
    /** Posts and replies one student may write or change in an hour. Each one is a check by Sol. */
    public const HOURLY = 15;
    /**
     * The forum has two rooms that never see each other: high schoolers in one, college students in the other. The answer to
     * the Grade question on the account decides. "Adult" can no longer be picked, but older accounts still have it.
     */
    public const ROOMS = [
        'high' => ['9th Grade', '10th Grade', '11th Grade', '12th Grade'],
        'adult' => ['College Freshman', 'College Sophomore', 'College Junior', 'College Senior', 'College 5th Year or Later',
            'Master\'s Student', 'PhD Student', 'Adult (not in school)'],
    ];
    /**
     * Where everyone else is: middle schoolers, younger students and any other answer. It is no forum. They see the poll of
     * the week and vote in it, and nobody writes there, so that younger students and older ones never talk to each other.
     */
    public const YOUNG = 'young';
    /** The tags a post can carry, in the order the page shows them. Each has its name in the language file, as topic_ and the code. */
    public const TOPICS = ['lms', 'homework', 'wins', 'advice', 'random'];
    /** The orders the list can come in. */
    public const SORTS = ['new' => 'p.timecreated DESC, p.id DESC', 'top' => 'p.votes DESC, p.timecreated DESC, p.id DESC'];

    public static function enabled(): bool {
        return (bool)get_config('local_ignite_forum', 'enabled');
    }

    /** Staff see what is waiting or hidden, settle it, and are not checked themselves. */
    public static function staff(): bool {
        return isloggedin() && !isguestuser() && has_capability('local/ignite_forum:manage', \context_system::instance());
    }

    /** The grade on someone's account. Only staff can change it once the account is made. */
    public static function grade(int $userid): string {
        global $DB;
        return trim((string)$DB->get_field_sql("SELECT d.data FROM {user_info_data} d
              JOIN {user_info_field} f ON f.id = d.fieldid
             WHERE f.shortname = :field AND d.userid = :userid", ['field' => 'grade', 'userid' => $userid]));
    }

    /** The room the signed-in person is in. Staff are in all of them: they get the one they ask for, or else the high school one. */
    public static function room(string $asked = ''): string {
        global $USER;
        if (self::staff()) {
            return isset(self::ROOMS[$asked]) || $asked === self::YOUNG ? $asked : 'high';
        }
        $grade = self::grade((int)$USER->id);
        foreach (self::ROOMS as $room => $grades) {
            if (in_array($grade, $grades, true)) {
                return $room;
            }
        }
        return self::YOUNG;
    }

    /** The room a post is in, or '' when there is no such post. */
    public static function room_of(int $id): string {
        global $DB;
        return $id ? (string)$DB->get_field('local_ignite_forum', 'room', ['id' => $id]) : '';
    }

    /** People come in by the grade on their account. Staff come in too. */
    public static function can_enter(): bool {
        return self::can_poll() && isset(self::ROOMS[self::room()]);
    }

    /** Everyone with an account can vote in the poll of the week. */
    public static function can_poll(): bool {
        return self::enabled() && isloggedin() && !isguestuser();
    }

    public static function require_enter(): void {
        if (!self::can_enter()) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
    }

    /** The three Campfire teams by code, with the flame that stands for each. */
    public static function teams(): array {
        global $OUTPUT;
        $teams = [];
        $ids = \local_ignite\campfire::ids();
        foreach (\local_ignite\campfire::ORDER as $code) {
            if (isset($ids[$code])) {
                $teams[$code] = ['id' => (int)$ids[$code], 'name' => \local_ignite\campfire::TEAMS[$code],
                    'flame' => $OUTPUT->image_url('campfire/' . $code . '-flame', 'local_ignite')->out(false)];
            }
        }
        return $teams;
    }

    /** The code of the team each of these people is in. People without a team are left out. */
    public static function team_of(array $userids): array {
        global $DB;
        $codes = array_column(array_map(static fn(string $code, array $team): array => [$team['id'], $code],
            array_keys(self::teams()), self::teams()), 1, 0);
        $found = [];
        foreach ($DB->get_records_list('local_ignite_member', 'userid', $userids, '', 'userid, houseid') as $row) {
            if (isset($codes[(int)$row->houseid])) {
                $found[(int)$row->userid] = $codes[(int)$row->houseid];
            }
        }
        return $found;
    }

    /**
     * Why the signed-in person can read but not write just now, or '' when they can write: 'locked' while a serious post
     * has waited too long for an adult, 'paused' while an adult has to look at their own posts, 'team' until they join one.
     */
    public static function standing(): string {
        global $USER;
        if (self::staff()) {
            return '';
        }
        if (guard::locked()) {
            return 'locked';
        }
        if (guard::paused((int)$USER->id) !== '') {
            return 'paused';
        }
        return self::team_of([(int)$USER->id]) ? '' : 'team';
    }

    /**
     * The condition for "this person may see the post". Everyone in its room sees what is visible. The writer also sees
     * their own while it waits or after it was sent back. Staff see everything.
     */
    private static function seen(string $alias, array &$params): string {
        global $USER;
        if (self::staff()) {
            return '1 = 1';
        }
        $n = count($params);
        $params["me$n"] = (int)$USER->id;
        $params["in$n"] = self::room();
        return "($alias.room = :in$n AND ($alias.state IN ('visible', 'deleted') OR $alias.userid = :me$n))";
    }

    /** One page of a room's posts, newest or most upvoted first, all of them or those with one tag. The pinned prompt is not among them. */
    public static function load(string $sort = 'new', string $topic = '', int $offset = 0, string $room = ''): array {
        global $DB;
        $params = ['room' => self::room($room)];
        $where = 'p.parent = 0 AND p.pinned = 0 AND p.room = :room AND ' . self::seen('p', $params);
        if (in_array($topic, self::TOPICS, true)) {
            $where .= ' AND p.topic = :topic';
            $params['topic'] = $topic;
        }
        // A deleted post is gone for everyone, and its replies with it.
        $where .= " AND p.state <> 'deleted'";
        $rows = $DB->get_records_sql("SELECT p.* FROM {local_ignite_forum} p WHERE $where ORDER BY "
            . (self::SORTS[$sort] ?? self::SORTS['new']), $params, max(0, $offset), self::PAGE + 1);
        $more = count($rows) > self::PAGE;
        return ['posts' => array_values(self::dress(array_slice($rows, 0, self::PAGE, true))), 'more' => $more];
    }

    /** A room's prompt of the week, or null when none is pinned. */
    public static function prompt(string $room = ''): ?array {
        global $DB;
        $params = ['room' => self::room($room)];
        $rows = $DB->get_records_sql("SELECT p.* FROM {local_ignite_forum} p
             WHERE p.parent = 0 AND p.pinned = 1 AND p.room = :room AND p.state <> 'deleted' AND " . self::seen('p', $params) . ' ORDER BY p.id DESC', $params, 0, 1);
        return $rows ? array_values(self::dress($rows))[0] : null;
    }

    /** The post a link points at, or the post that a linked reply is under. Null when this person may not see it. */
    public static function linked(int $id): ?array {
        global $DB;
        $row = $id ? $DB->get_record('local_ignite_forum', ['id' => $id]) : false;
        $top = $row && $row->parent ? (int)$row->parent : $id;
        $params = ['id' => $top];
        $rows = $row ? $DB->get_records_sql("SELECT p.* FROM {local_ignite_forum} p WHERE p.id = :id AND p.state <> 'deleted' AND "
            . self::seen('p', $params), $params) : [];
        return $rows ? array_values(self::dress($rows))[0] : null;
    }

    /** The replies to one post that this person may see, oldest first. */
    public static function replies(int $id): array {
        global $DB;
        if (!self::linked($id)) {
            return [];
        }
        $params = ['parent' => $id];
        return array_values(self::dress($DB->get_records_sql('SELECT p.* FROM {local_ignite_forum} p
             WHERE p.parent = :parent AND ' . self::seen('p', $params) . ' ORDER BY p.timecreated, p.id', $params)));
    }

    /** Posts as the page script shows them: with the writer's name, picture and team, and what this person may do. */
    private static function dress(array $rows): array {
        global $DB, $USER;
        if (!$rows) {
            return [];
        }
        $me = (int)$USER->id;
        $staff = self::staff();
        $standing = self::standing();
        $canreport = !(int)(guard::member($me)->noreport ?? 0);
        $userids = array_values(array_unique(array_filter(array_map(static fn(\stdClass $row): int => (int)$row->userid, $rows))));
        $authors = $userids ? $DB->get_records_list('user', 'id', $userids, '',
            implode(', ', array_merge(\core_user\fields::get_picture_fields(), ['username']))) : [];
        $members = $userids ? $DB->get_records_list('local_ignite_forum_member', 'userid', $userids, '', 'userid, nophoto') : [];
        $teams = $userids ? self::team_of($userids) : [];
        $tags = self::tags();
        [$in, $params] = $DB->get_in_or_equal(array_keys($rows), SQL_PARAMS_NAMED, 'p');
        $voted = $DB->get_records_select_menu('local_ignite_forum_vote', "userid = :me AND postid $in", $params + ['me' => $me], '', 'postid, id');
        [$in, $params] = $DB->get_in_or_equal(array_keys($rows), SQL_PARAMS_NAMED, 'p');
        $counts = $DB->get_records_sql_menu("SELECT p.parent, COUNT(1) FROM {local_ignite_forum} p
             WHERE p.parent $in AND p.state <> 'deleted' AND " . self::seen('p', $params) . ' GROUP BY p.parent', $params);
        $polls = self::polls(array_keys($rows));
        $picked = $picks = [];
        if ($polls) {
            $copies = array_map(static fn(int $id): array => self::copies($rows[$id]), array_combine(array_keys($polls), array_keys($polls)));
            $all = self::polls(array_values(array_unique(array_merge(...array_values($copies)))));
            [$in, $params] = $DB->get_in_or_equal(array_keys($all), SQL_PARAMS_NAMED, 'p');
            $picked = $DB->get_records_select_menu('local_ignite_forum_choice', "userid = :me AND postid $in", $params + ['me' => $me], '', 'postid, optionid');
            $picks = $DB->get_records_sql_menu("SELECT c.optionid, COUNT(1) FROM {local_ignite_forum_choice} c WHERE c.postid $in GROUP BY c.optionid", $params);
            // The poll of the week is one poll for everyone: a vote in another room counts here too, for the choice with the same words.
            $pool = $mine = [];
            foreach ($copies as $id => $ids) {
                $own = array_flip($polls[$id]);
                foreach ($ids as $copy) {
                    foreach ($all[$copy] ?? [] as $option => $words) {
                        if (isset($own[$words])) {
                            $pool[$own[$words]] = ($pool[$own[$words]] ?? 0) + (int)($picks[$option] ?? 0);
                            if ((int)($picked[$copy] ?? 0) === $option) {
                                $mine[$id] = $own[$words];
                            }
                        }
                    }
                }
            }
            [$picks, $picked] = [$pool, $mine];
        }
        $dressed = [];
        foreach ($rows as $id => $row) {
            $gone = $row->state === 'deleted';
            $author = $authors[$row->userid] ?? null;
            $mine = !$gone && (int)$row->userid === $me;
            // Where there is only the poll, voting in it is all there is to do.
            $forum = $row->room !== self::YOUNG;
            $tag = !$gone && $author ? ($tags[mb_strtolower((string)$author->username, 'UTF-8')] ?? '') : '';
            $dressed[$id] = [
                'id' => (int)$row->id,
                'parent' => (int)$row->parent,
                'state' => (string)$row->state,
                'title' => $gone ? '' : (string)$row->title,
                'content' => $gone ? '' : (string)$row->content,
                'topic' => $gone ? '' : (string)$row->topic,
                // Only the writer and staff are ever given a post that is not visible, so only they read why.
                'reason' => in_array($row->state, ['hidden', 'review'], true) ? (string)$row->reason : '',
                'author' => $gone ? '' : ($author ? fullname($author) : get_string('someone', 'local_ignite_forum')),
                // Someone with no photo of their own gets their initials, and so does someone whose photo was reported.
                'picture' => !$gone && $author && (int)$author->picture > 0 && empty($members[$row->userid]->nophoto) ? self::picture($author) : '',
                'initials' => !$gone && $author ? \core_user::get_initials($author) : '',
                // Staff carry their own tag, such as Co-Founder, or the Ignite Team tag. Everyone else carries their team.
                'tag' => $gone ? '' : ($tag !== '' ? $tag : ((int)$row->staff ? get_string('team_tag', 'local_ignite_forum') : '')),
                'team' => $gone || (int)$row->staff ? '' : ($teams[(int)$row->userid] ?? ''),
                'pinned' => (bool)$row->pinned,
                'mine' => $mine,
                'time' => (int)$row->timecreated,
                'date' => userdate($row->timecreated, get_string('strftimedatetimeshort', 'langconfig')),
                'votes' => (int)$row->votes,
                'voted' => isset($voted[$row->id]),
                'replies' => (int)($counts[$row->id] ?? 0),
                'canvote' => $forum && !$mine && $row->state === 'visible' && in_array($standing, ['', 'team'], true),
                'canreply' => $forum && !$row->parent && $row->state === 'visible' && $standing === '',
                'canreport' => $forum && !$mine && !$staff && $canreport && $row->state === 'visible',
                // What an adult has to look at stays as it is until they have.
                'candelete' => !$gone && ($staff || ($mine && $row->state !== 'review')),
                'canedit' => $mine && $standing === '' && in_array($row->state, ['visible', 'hidden'], true),
                'canpin' => $staff && !$row->parent && $row->state === 'visible' && ($row->pinned || isset($polls[$id])),
                'edited' => !$gone && (int)$row->timeedited > 0,
            ] + self::poll($polls[$id] ?? [], $picks, (int)($picked[$id] ?? 0), $row->state === 'visible' && in_array($standing, ['', 'team'], true), $mine || $staff);
        }
        return $dressed;
    }

    /** The choices of the polls on these posts, in order: the words of each choice by its ID, by post. A post without a poll is left out. */
    public static function polls(array $postids): array {
        global $DB;
        $polls = [];
        foreach ($postids ? $DB->get_records_list('local_ignite_forum_option', 'postid', $postids, 'postid, place, id') : [] as $option) {
            $polls[(int)$option->postid][(int)$option->id] = (string)$option->words;
        }
        return $polls;
    }

    /**
     * The IDs of a post and its copies. Only the poll of the week has copies, one in each room: written by the same person
     * in the same moment, with the same title.
     */
    private static function copies(\stdClass $post): array {
        global $DB;
        $ids = [(int)$post->id];
        if (!(int)$post->parent && (int)$post->staff && (int)$post->userid) {
            $same = $DB->get_records('local_ignite_forum', ['userid' => (int)$post->userid, 'timecreated' => (int)$post->timecreated, 'parent' => 0, 'staff' => 1], 'id', 'id, room, title');
            foreach ($same as $one) {
                if ($one->room !== $post->room && $one->title === $post->title) {
                    $ids[] = (int)$one->id;
                }
            }
        }
        return $ids;
    }

    /**
     * A poll as the page shows it. How the votes fall is sent only to those who may know: someone who has voted or cannot
     * vote, the writer and staff. Who picked what is never sent to anyone.
     */
    private static function poll(array $options, array $picks, int $picked, bool $canpick, bool $insider): array {
        $picked = isset($options[$picked]) ? $picked : 0;
        $counted = $options && ($picked || !$canpick || $insider);
        $poll = [];
        $total = 0;
        foreach ($options as $id => $words) {
            $votes = (int)($picks[$id] ?? 0);
            $total += $votes;
            $poll[] = ['id' => $id, 'words' => $words, 'votes' => $counted ? $votes : 0];
        }
        return ['poll' => $poll, 'pollvotes' => $total, 'picked' => $picked, 'canpick' => $options && $canpick, 'counted' => $counted];
    }

    /** A post as one piece of text, for Sol and for a notice: its title, its words and the choices of its poll. */
    public static function text(\stdClass $post): string {
        $poll = self::polls([(int)$post->id])[(int)$post->id] ?? [];
        return trim($post->title . "\n\n" . $post->content) . ($poll ? "\n\n" . get_string('poll_choices', 'local_ignite_forum') . "\n- " . implode("\n- ", $poll) : '');
    }

    /** People with a tag of their own, by username. The list is kept in the comments plugin's settings, so it is the same everywhere. */
    private static function tags(): array {
        return class_exists(\local_ignite_comments\thread::class) ? \local_ignite_comments\thread::tags() : [];
    }

    /** Whether someone is a co-founder: their name carries that tag, which only staff can give. */
    public static function founder(int $userid): bool {
        global $DB;
        $username = $userid ? (string)$DB->get_field('user', 'username', ['id' => $userid]) : '';
        return $username !== '' && strcasecmp(self::tags()[mb_strtolower($username, 'UTF-8')] ?? '', 'Co-Founder') === 0;
    }

    public static function picture(\stdClass $user): string {
        global $PAGE;
        $picture = new \user_picture($user);
        $picture->size = 100;
        return $picture->get_url($PAGE)->out(false);
    }

    /** Plain text: Unix line ends, no control characters, no run of empty lines. */
    public static function clean(string $text): string {
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = preg_replace('/[^\P{Cc}\n\t]+/u', '', $text) ?? '';
        $text = preg_replace('/\n{3,}/', "\n\n", $text) ?? $text;
        return trim($text);
    }

    /** The title and words as they will be saved, after a status: ok, notitle, empty or toolong. A post needs a title, a reply needs words. */
    private static function words(bool $reply, string $title, string $content): array {
        $title = $reply ? '' : trim(preg_replace('/\s+/u', ' ', self::clean($title)) ?? '');
        $content = self::clean($content);
        $status = !$reply && $title === '' ? 'notitle' : ($reply && $content === '' ? 'empty' :
            (mb_strlen($title, 'UTF-8') > self::TITLE || mb_strlen($content, 'UTF-8') > self::MAX ? 'toolong' : 'ok'));
        return [$status, $title, $content];
    }

    /** The choices of a poll as they will be saved, after a status: ok, pollfew, pollsame or toolong. Empty ones are left out, and none at all is no poll. */
    private static function choices(array $options): array {
        $options = array_values(array_filter(array_map(static fn($one): string => trim(preg_replace('/\s+/u', ' ', self::clean((string)$one)) ?? ''), $options),
            static fn(string $one): bool => $one !== ''));
        $different = array_unique(array_map(static fn(string $one): string => mb_strtolower($one, 'UTF-8'), $options));
        $long = array_filter($options, static fn(string $one): bool => mb_strlen($one, 'UTF-8') > self::CHOICE);
        $status = count($options) === 1 ? 'pollfew' : ($long || count($options) > self::CHOICES ? 'toolong' : (count($different) < count($options) ? 'pollsame' : 'ok'));
        return [$status, $options];
    }

    /** Give a post these choices in place of the ones it had. Votes for the old ones go with them. */
    private static function set_poll(int $postid, array $options): void {
        global $DB;
        $DB->delete_records('local_ignite_forum_choice', ['postid' => $postid]);
        $DB->delete_records('local_ignite_forum_option', ['postid' => $postid]);
        foreach ($options as $place => $words) {
            $DB->insert_record('local_ignite_forum_option', (object)['postid' => $postid, 'place' => $place, 'words' => $words]);
        }
    }

    /** One post, for something the signed-in person is about to do with it. A post in the other room is not there for them. */
    public static function find(int $id): \stdClass {
        global $DB;
        $post = $DB->get_record('local_ignite_forum', ['id' => $id]);
        if (!$post || (!self::staff() && $post->room !== self::room())) {
            throw new \moodle_exception('gone', 'local_ignite_forum');
        }
        return $post;
    }

    /** How much one person wrote in the last hour: each new post or reply, and each change to one. */
    private static function written(int $userid, int $now): int {
        global $DB;
        $params = ['userid' => $userid, 'since' => $now - HOURSECS];
        return $DB->count_records_select('local_ignite_forum', 'userid = :userid AND timecreated > :since', $params)
            + (int)array_sum($DB->get_fieldset_select('local_ignite_forum', 'edits', 'userid = :userid AND timeedited > :since', $params));
    }

    /**
     * Write a post, or a reply when $parentid names a post. The answer carries a status the page has words for: ok (with
     * the new post), notitle, notopic, empty, toolong, pollfew, pollsame, limited, gone, locked, paused or team. Only staff
     * choose the $room. $options are the choices of a poll; a reply has none.
     */
    public static function post(int $parentid, string $title, string $content, bool $pin = false, string $topic = '', string $room = '', array $options = []): array {
        global $DB, $USER;
        self::require_enter();
        if (($standing = self::standing()) !== '') {
            return ['status' => $standing];
        }
        [$status, $title, $content] = self::words($parentid > 0, $title, $content);
        if ($status !== 'ok') {
            return ['status' => $status];
        }
        [$status, $options] = self::choices($parentid ? [] : $options);
        if ($status !== 'ok') {
            return ['status' => $status];
        }
        $topic = !$parentid && in_array($topic, self::TOPICS, true) ? $topic : null;
        // Staff may leave the tag out, since the week's prompt needs none.
        if (!$parentid && $topic === null && !self::staff()) {
            return ['status' => 'notopic'];
        }
        $now = time();
        $staff = self::staff();
        // What is pinned for the week is always a poll.
        if ($staff && $pin && !$parentid && !$options) {
            return ['status' => 'pollfew'];
        }
        $room = self::room($room);
        // Replies go one level deep, under a post everyone in the room can see, and stay in that post's room.
        if ($parentid) {
            $parent = $DB->get_record('local_ignite_forum', ['id' => $parentid, 'parent' => 0, 'state' => 'visible'], 'id, room');
            if (!$parent || $parent->room === self::YOUNG || (!$staff && $parent->room !== $room)) {
                return ['status' => 'gone'];
            }
            $room = $parent->room;
        }
        if (!$staff && self::written((int)$USER->id, $now) >= self::HOURLY) {
            return ['status' => 'limited'];
        }
        // Saved and queued together, so a post never waits for a check that nobody asked for.
        $transaction = $DB->start_delegated_transaction();
        $id = (int)$DB->insert_record('local_ignite_forum', $row = (object)['userid' => (int)$USER->id, 'parent' => $parentid, 'room' => $room,
            'title' => $parentid ? null : $title, 'topic' => $topic, 'content' => $content, 'state' => $staff ? 'visible' : 'held', 'reason' => null,
            'staff' => (int)$staff, 'pinned' => 0, 'votes' => 0, 'timecreated' => $now, 'timemodified' => $now, 'timeedited' => 0, 'edits' => 0]);
        self::set_poll($id, $options);
        if (!$staff) {
            check::queue(self::find($id));
        } else if ($pin && !$parentid) {
            self::pin(self::find($id), true);
            // Everyone gets the poll of the week. Each room has a copy of its own, so nobody reads the other room's replies, but the votes are counted as one.
            foreach (array_diff([...array_keys(self::ROOMS), self::YOUNG], [$room]) as $other) {
                $row->room = $other;
                $copy = (int)$DB->insert_record('local_ignite_forum', $row);
                self::set_poll($copy, $options);
                self::pin(self::find($copy), true);
            }
        }
        $transaction->allow_commit();
        if ($staff) {
            notify::reply(self::find($id));
        }
        return ['status' => 'ok', 'post' => self::dress([$id => self::find($id)])[$id]];
    }

    /**
     * Change the words of your own post. Sol reads a student's new words before anyone else sees them, so the post waits
     * again, and from then on it says that it was edited. Upvotes and replies stay. With no tag given, the post keeps its own.
     * $options are the choices its poll has from now on, or none for no poll. New choices start the poll's votes over.
     * A change to the poll of the week changes it in every room.
     */
    public static function edit(\stdClass $post, string $title, string $content, string $topic = '', array $options = []): array {
        global $DB, $USER;
        self::require_enter();
        // A post that Sol or an adult is still reading is left alone, so that no words go out unread.
        if ((int)$post->userid !== (int)$USER->id || !in_array($post->state, ['visible', 'hidden'], true)) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        if (($standing = self::standing()) !== '') {
            return ['status' => $standing];
        }
        [$status, $title, $content] = self::words((int)$post->parent > 0, $title, $content);
        if ($status !== 'ok') {
            return ['status' => $status];
        }
        [$status, $options] = self::choices((int)$post->parent ? [] : $options);
        if ($status !== 'ok') {
            return ['status' => $status];
        }
        $id = (int)$post->id;
        $samepoll = $options === array_values(self::polls([$id])[$id] ?? []);
        $copies = self::staff() ? self::copies($post) : [$id];
        if (!$options && !$samepoll && array_filter($copies, static fn(int $one): bool => (bool)$DB->get_field('local_ignite_forum', 'pinned', ['id' => $one]))) {
            return ['status' => 'pollfew'];
        }
        $topic = !(int)$post->parent && in_array($topic, self::TOPICS, true) ? $topic : $post->topic;
        // Saved with the same words: nothing is checked again and nothing says "Edited". A tag is not the writer's own words, so it changes at once.
        if ($samepoll && $title === (string)$post->title && $content === (string)$post->content) {
            foreach ($copies as $one) {
                $DB->set_field('local_ignite_forum', 'topic', $topic, ['id' => $one]);
            }
            $post->topic = $topic;
            return ['status' => 'ok', 'post' => self::dress([$id => $post])[$id]];
        }
        $now = time();
        $staff = self::staff();
        if (!$staff && self::written((int)$USER->id, $now) >= self::HOURLY) {
            return ['status' => 'limited'];
        }
        // Changes are counted in runs: an hour without one starts the count again.
        $run = (int)$post->timeedited > $now - HOURSECS ? (int)$post->edits : 0;
        $transaction = $DB->start_delegated_transaction();
        $DB->update_record('local_ignite_forum', (object)['id' => $id, 'title' => $post->parent ? null : $title, 'topic' => $topic, 'content' => $content,
            'state' => $staff ? 'visible' : 'held', 'reason' => null, 'timemodified' => $now, 'timeedited' => $now, 'edits' => $run + 1]);
        foreach (array_diff($copies, [$id]) as $one) {
            $DB->update_record('local_ignite_forum', (object)['id' => $one, 'title' => $title, 'topic' => $topic, 'content' => $content, 'timemodified' => $now, 'timeedited' => $now]);
        }
        foreach ($samepoll ? [] : $copies as $one) {
            self::set_poll($one, $options);
        }
        if (!$staff) {
            check::queue(self::find($id));
        }
        $transaction->allow_commit();
        return ['status' => 'ok', 'post' => self::dress([$id => self::find($id)])[$id]];
    }

    /** Pin a post with a poll as its room's poll of the week, in place of the one before, or unpin it. */
    public static function pin(\stdClass $post, bool $on): void {
        global $DB;
        if (!self::staff() || (int)$post->parent || $post->state !== 'visible' || ($on && !self::polls([(int)$post->id]))) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        $DB->set_field('local_ignite_forum', 'pinned', 0, ['pinned' => 1, 'room' => $post->room]);
        if ($on) {
            $DB->set_field('local_ignite_forum', 'pinned', 1, ['id' => $post->id]);
        }
    }

    /** Upvote someone else's post, or take the upvote back. */
    public static function vote(\stdClass $post, bool $on): array {
        global $DB, $USER;
        self::require_enter();
        if ($post->state !== 'visible' || (int)$post->userid === (int)$USER->id || !in_array(self::standing(), ['', 'team'], true)) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        $mine = ['postid' => (int)$post->id, 'userid' => (int)$USER->id];
        if (!$on) {
            $DB->delete_records('local_ignite_forum_vote', $mine);
        } else if (!$DB->record_exists('local_ignite_forum_vote', $mine)) {
            try {
                $DB->insert_record('local_ignite_forum_vote', (object)($mine + ['timecreated' => time()]));
            } catch (\dml_exception $error) {
                // Pressed twice at once: the first press already counted.
                $on = true;
            }
        }
        return ['votes' => self::recount((int)$post->id), 'voted' => $on];
    }

    /** Vote in a post's poll, or move the vote to another choice. Everyone has one vote, the writer too. */
    public static function pick(\stdClass $post, int $optionid): array {
        global $DB, $USER;
        if (!self::can_poll() || $post->state !== 'visible' || !in_array(self::standing(), ['', 'team'], true)
                || !$DB->record_exists('local_ignite_forum_option', ['id' => $optionid, 'postid' => (int)$post->id])) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        // One vote each, also for someone who can see the poll in more than one room.
        foreach (array_diff(self::copies($post), [(int)$post->id]) as $copy) {
            $DB->delete_records('local_ignite_forum_choice', ['postid' => $copy, 'userid' => (int)$USER->id]);
        }
        $mine = ['postid' => (int)$post->id, 'userid' => (int)$USER->id];
        if (!$DB->record_exists('local_ignite_forum_choice', $mine)) {
            try {
                $DB->insert_record('local_ignite_forum_choice', (object)($mine + ['optionid' => $optionid, 'timecreated' => time()]));
            } catch (\dml_exception $error) {
                // Pressed twice at once: the first press made the row, and this one settles what it says.
                $DB->set_field('local_ignite_forum_choice', 'optionid', $optionid, $mine);
            }
        } else {
            $DB->set_field('local_ignite_forum_choice', 'optionid', $optionid, $mine);
        }
        return array_intersect_key(self::dress([(int)$post->id => $post])[(int)$post->id], array_flip(['poll', 'pollvotes', 'picked', 'canpick', 'counted']));
    }

    private static function recount(int $id): int {
        global $DB;
        $votes = $DB->count_records('local_ignite_forum_vote', ['postid' => $id]);
        $DB->set_field('local_ignite_forum', 'votes', $votes, ['id' => $id]);
        return $votes;
    }

    /** Delete your own post, or anyone's for staff. 'kept' says an empty row stays in the database because others replied. Nobody sees it. */
    public static function remove(\stdClass $post): array {
        global $USER;
        self::require_enter();
        $mine = (int)$post->userid === (int)$USER->id && $post->state !== 'review';
        if ($post->state === 'deleted' || !($mine || self::staff())) {
            throw new \moodle_exception('notavailable', 'local_ignite_forum');
        }
        return ['kept' => self::erase($post)];
    }

    /**
     * Take a post away for good. One that has replies leaves an empty place with no name and no words, so that the
     * replies keep their thread. Returns whether such a place was left.
     */
    public static function erase(\stdClass $post): bool {
        global $DB, $USER;
        $DB->delete_records('local_ignite_forum_vote', ['postid' => $post->id]);
        self::set_poll((int)$post->id, []);
        foreach ($DB->get_records('local_ignite_forum_flag', ['postid' => $post->id, 'timesettled' => 0], '', 'id') as $flag) {
            $DB->update_record('local_ignite_forum_flag', (object)['id' => $flag->id, 'timesettled' => time(), 'settledby' => (int)($USER->id ?? 0)]);
        }
        if (!(int)$post->parent && $DB->record_exists('local_ignite_forum', ['parent' => $post->id])) {
            $DB->update_record('local_ignite_forum', (object)['id' => $post->id, 'userid' => 0, 'title' => null, 'topic' => null, 'content' => null, 'reason' => null,
                'state' => 'deleted', 'staff' => 0, 'pinned' => 0, 'votes' => 0, 'timemodified' => time(), 'timeedited' => 0, 'edits' => 0]);
            return true;
        }
        $DB->delete_records('local_ignite_forum', ['id' => $post->id]);
        // The last reply under an empty place takes the place with it.
        if ((int)$post->parent && !$DB->record_exists('local_ignite_forum', ['parent' => $post->parent])) {
            $DB->delete_records('local_ignite_forum', ['id' => $post->parent, 'state' => 'deleted']);
        }
        return false;
    }

    /** Where the signed-in person's own posts stand, for the page that is waiting to hear about a check. */
    public static function states(array $ids): array {
        global $DB, $USER;
        $ids = array_slice(array_unique(array_filter(array_map('intval', $ids))), 0, 50);
        $posts = [];
        if ($ids) {
            [$in, $params] = $DB->get_in_or_equal($ids, SQL_PARAMS_NAMED, 'p');
            $rows = $DB->get_records_select('local_ignite_forum', "id $in AND userid = :me", $params + ['me' => (int)$USER->id], 'id');
            $posts = array_values(self::dress($rows));
        }
        // A check can also pause its writer, so the page hears about that at the same time.
        return ['posts' => $posts, 'standing' => self::standing()];
    }

    /** Everything one person wrote, upvoted, voted for and was noted for. */
    public static function erase_user(int $userid): void {
        global $DB;
        $upvoted = $DB->get_fieldset_select('local_ignite_forum_vote', 'postid', 'userid = :userid', ['userid' => $userid]);
        $DB->delete_records('local_ignite_forum_vote', ['userid' => $userid]);
        $DB->delete_records('local_ignite_forum_choice', ['userid' => $userid]);
        foreach ($upvoted as $id) {
            self::recount((int)$id);
        }
        // Replies first, so that a post answered only by its own writer goes entirely.
        foreach ($DB->get_records('local_ignite_forum', ['userid' => $userid], 'parent DESC, id DESC') as $post) {
            self::erase($post);
        }
        $DB->delete_records('local_ignite_forum_flag', ['userid' => $userid]);
        $DB->set_field('local_ignite_forum_flag', 'byid', 0, ['byid' => $userid]);
        $DB->delete_records('local_ignite_forum_member', ['userid' => $userid]);
    }

    public static function user_deleted(\core\event\user_deleted $event): void {
        self::erase_user((int)$event->objectid);
    }
}
