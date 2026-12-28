<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Talks to the Sol service on the Ignite website (api/mentor.ts), which holds the Claude API key. */
final class client {
    /** The same limits the service enforces (server/sol/mentor.ts). */
    public const LIMITS = ['message' => 2000, 'selection' => 2000, 'draft' => 12000, 'content' => 12000,
        'rubric' => 4000, 'label' => 200, 'history' => 8, 'historyunits' => 8000, 'workcontent' => 24000, 'progress' => progress::MAX];

    /** @var callable|null Stands in for the network in tests: fn(string $url, string $body, bool $post): array [status, body]. */
    public static $transport = null;

    public static function sign(string $secret, int $time, string $payload): string {
        return hash_hmac('sha256', $time . '.' . $payload, $secret);
    }

    /** The request body: the payload as a string, the time, and a signature over both. */
    public static function envelope(array $payload, string $secret, int $time): string {
        $flags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE;
        $json = json_encode($payload, $flags);
        return json_encode(['t' => $time, 'payload' => $json, 'sig' => self::sign($secret, $time, $json)], $flags);
    }

    /** One question to Sol. Throws when the service cannot be reached or its answer is not what we expect. */
    public static function ask(array $payload): array {
        $secret = (string)get_config('local_ignite_sol', 'secret');
        [$status, $body] = self::send((string)get_config('local_ignite_sol', 'backendurl'),
            self::envelope($payload, $secret, time()), true);
        if ($status !== 200) {
            throw new \RuntimeException('The Sol service answered ' . $status);
        }
        return self::reply($body);
    }

    /** Whether the service says it is set up. */
    public static function available(): bool {
        try {
            [$status, $body] = self::send((string)get_config('local_ignite_sol', 'backendurl'), '', false);
            $data = json_decode($body, true);
            return $status === 200 && is_array($data) && ($data['available'] ?? false) === true;
        } catch (\Throwable $error) {
            return false;
        }
    }

    /** Read the service's answer field by field. Anything unexpected is a failure and is never shown to a student. */
    public static function reply(string $body): array {
        $data = json_decode($body, true);
        $verdict = $data['verdict'] ?? '';
        if (!is_array($data) || !in_array($data['status'] ?? null, ['ok', 'refused'], true) ||
                !in_array($verdict, ['', 'complete', 'revise', 'person', 'approve', 'answer', 'skip'], true) ||
                !in_array($data['concern'] ?? null, ['none', 'support', 'urgent'], true) ||
                !is_string($data['answer'] ?? null)) {
            throw new \RuntimeException('The Sol service sent an answer that could not be read');
        }
        $feedback = null;
        if (is_array($data['feedback'] ?? null)) {
            foreach (['strength', 'improve', 'question'] as $part) {
                // Work that Sol hands to a person may come without feedback.
                if (!is_string($data['feedback'][$part] ?? null) || (trim($data['feedback'][$part]) === '' && $verdict !== 'person')) {
                    throw new \RuntimeException('The Sol service sent feedback that could not be read');
                }
                $feedback[$part] = trim($data['feedback'][$part]);
            }
        }
        if ($data['status'] === 'ok' && $verdict === '' && !$feedback && trim($data['answer']) === '') {
            throw new \RuntimeException('The Sol service sent an empty answer');
        }
        $usage = is_array($data['usage'] ?? null) ? $data['usage'] : [];
        return [
            'status' => $data['status'],
            'answer' => trim($data['answer']),
            'feedback' => $feedback,
            'concern' => $data['concern'],
            'verdict' => $verdict,
            // What a high school forum post was stopped for, when it pauses its writer at once. Empty from an older service.
            'flag' => in_array($data['flag'] ?? '', ['contact', 'photos', 'sexual'], true) ? $data['flag'] : '',
            // Whether a comment under a lesson is unhappy with Sol or with AI. False from an older service.
            'aboutai' => ($data['aboutAi'] ?? false) === true,
            // Sentences a chatbot left in handed-in work. Empty from an older service. proof::quotes() looks for each one in the work.
            'signs' => array_slice(array_values(array_filter(is_array($data['signs'] ?? null) ? $data['signs'] : [],
                static fn($sign): bool => is_string($sign) && trim($sign) !== '')), 0, 3),
            'model' => substr((string)($data['model'] ?? ''), 0, 60),
            'inputtokens' => max(0, (int)($usage['input'] ?? 0) + (int)($usage['cacheRead'] ?? 0) + (int)($usage['cacheWrite'] ?? 0)),
            'outputtokens' => max(0, (int)($usage['output'] ?? 0)),
            'costmicros' => max(0, (int)($data['costMicros'] ?? 0)),
        ];
    }

    private static function send(string $url, string $body, bool $post): array {
        global $CFG;
        if (self::$transport) {
            return (self::$transport)($url, $body, $post);
        }
        require_once($CFG->libdir . '/filelib.php');
        $curl = new \curl();
        if ($post) {
            $curl->setHeader(['Content-Type: application/json']);
            // The service gives up after 60 seconds, so waiting longer cannot help.
            $response = $curl->post($url, $body, ['CURLOPT_TIMEOUT' => 58, 'CURLOPT_CONNECTTIMEOUT' => 10]);
        } else {
            $response = $curl->get($url, [], ['CURLOPT_TIMEOUT' => 10, 'CURLOPT_CONNECTTIMEOUT' => 5]);
        }
        $info = $curl->get_info();
        return [$curl->get_errno() ? 0 : (int)($info['http_code'] ?? 0), (string)$response];
    }
}