<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum;

defined('MOODLE_INTERNAL') || die();

/** Notices: to a writer about their own post, and to the adults about what waits for them. */
final class notify {
    /** Tell the writer of a post that someone replied, once the reply can be seen. */
    public static function reply(\stdClass $reply): void {
        global $DB;
        $post = $reply->parent ? $DB->get_record('local_ignite_forum', ['id' => $reply->parent, 'state' => 'visible']) : false;
        if (!$post || (int)$post->userid === (int)$reply->userid) {
            return;
        }
        $writer = $DB->get_record('user', ['id' => $reply->userid]);
        $detail = ['name' => $writer ? fullname($writer) : get_string('someone', 'local_ignite_forum'), 'title' => (string)$post->title];
        self::send((int)$post->userid, 'reply', get_string('notice_reply', 'local_ignite_forum', (object)$detail),
            get_string('notice_reply', 'local_ignite_forum', (object)$detail), self::link((int)$reply->id));
    }

    /** Tell someone what happened to their own post, or to their place here. $words is what Sol said, when it said something. */
    public static function mine(int $userid, string $what, int $postid, string $words = ''): void {
        self::send($userid, 'mine', get_string('notice_' . $what, 'local_ignite_forum'),
            trim(get_string('notice_' . $what . '_body', 'local_ignite_forum') . "\n\n" . $words), self::link($postid));
    }

    private static function link(int $postid): \moodle_url {
        return new \moodle_url('/local/ignite_forum/index.php', $postid ? ['post' => $postid] : []);
    }

    /** The adult who handles Sol's safety alerts, and the people named in the settings. They get the serious ones by email. */
    private static function named(): array {
        $people = [];
        $lead = class_exists(\local_ignite_sol\access::class) ? \local_ignite_sol\access::lead() : null;
        if ($lead) {
            $people[(int)$lead->id] = (int)$lead->id;
        }
        foreach (preg_split('/\R/u', (string)get_config('local_ignite_forum', 'adults')) ?: [] as $username) {
            $user = trim($username) === '' ? null : \core_user::get_user_by_username(\core_text::strtolower(trim($username)));
            if ($user && !$user->deleted && !$user->suspended) {
                $people[(int)$user->id] = (int)$user->id;
            }
        }
        return $people;
    }

    /** Tell the adults that something waits. Everyone who can settle it gets the bell. The named ones also get an email when it is serious. */
    public static function waiting(string $kind, \stdClass $post): void {
        global $DB;
        $serious = in_array($kind, guard::CLOCK, true);
        $writer = $DB->get_record('user', ['id' => $post->userid]);
        $detail = (object)['name' => $writer ? fullname($writer) : get_string('someone', 'local_ignite_forum'),
            'what' => get_string('kind_' . $kind, 'local_ignite_forum'), 'words' => trim($post->title . "\n\n" . $post->content)];
        $key = $serious ? 'notice_serious' : 'notice_waiting';
        self::adults($serious, get_string($key, 'local_ignite_forum'), get_string($key . '_body', 'local_ignite_forum', $detail));
    }

    /** Remind them about something serious nobody has looked at, or say that the forum has locked itself over it. */
    public static function remind(bool $locked, int $hours): void {
        $key = $locked ? 'notice_locked' : 'notice_remind';
        self::adults(true, get_string($key, 'local_ignite_forum'), get_string($key . '_body', 'local_ignite_forum', $hours));
    }

    private static function adults(bool $serious, string $subject, string $body): void {
        $url = new \moodle_url('/local/ignite_forum/desk.php');
        $named = self::named();
        $everyone = $named;
        foreach (get_users_by_capability(\context_system::instance(), 'local/ignite_forum:manage', 'u.id') as $user) {
            $everyone[(int)$user->id] = (int)$user->id;
        }
        $email = $serious && get_config('local_ignite_forum', 'emails');
        foreach ($everyone as $userid) {
            self::send($userid, $email && isset($named[$userid]) ? 'serious' : 'waiting', $subject, $body, $url);
        }
    }

    private static function send(int $userid, string $name, string $subject, string $body, \moodle_url $url): void {
        $user = $userid ? \core_user::get_user($userid) : null;
        if (!$user || $user->deleted || $user->suspended) {
            return;
        }
        $message = new \core\message\message();
        $message->component = 'local_ignite_forum';
        $message->name = $name;
        $message->courseid = SITEID;
        $message->notification = 1;
        $message->userfrom = \core_user::get_noreply_user();
        $message->userto = $user;
        $message->subject = $subject;
        $message->smallmessage = $subject;
        $message->fullmessage = $body;
        $message->fullmessageformat = FORMAT_PLAIN;
        // Escaped, because a post's words can be in it.
        $message->fullmessagehtml = nl2br(s($body));
        $message->contexturl = $url->out(false);
        $message->contexturlname = get_string('open', 'local_ignite_forum');
        try {
            message_send($message);
        } catch (\Throwable $error) {
            // What was decided is already saved, and shows on the staff page.
            error_log('Ignite forum: could not send a ' . $name . ' notice.');
        }
    }
}
