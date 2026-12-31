<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/** What a provider said about an order. */
final class outcome {
    /** The gift card went out. */
    public const SENT = 'sent';
    /** The provider has the order and is working on it. */
    public const PENDING = 'pending';
    /** There is no gift card and there will be none from this order, for certain. */
    public const REFUSED = 'refused';
    /** Nothing was made, and the same order can be placed again later. */
    public const LATER = 'later';
    /** Nobody knows: no answer came, or one that cannot be read. A gift card may have gone out. */
    public const UNSURE = 'unsure';

    private function __construct(public readonly string $state, public readonly string $txn, public readonly string $problem,
            public readonly bool $settled) {
    }

    /** $settled: it has arrived, so there is nothing left to ask about. */
    public static function sent(string $txn, bool $settled = true): self {
        return new self(self::SENT, $txn, '', $settled);
    }

    public static function pending(string $txn): self {
        return new self(self::PENDING, $txn, '', false);
    }

    /** $txn: the order that came to nothing, if there was one. A new try then needs a new key. */
    public static function refused(string $problem, string $txn = ''): self {
        return new self(self::REFUSED, $txn, $problem, true);
    }

    public static function later(string $problem): self {
        return new self(self::LATER, '', $problem, false);
    }

    public static function unsure(string $problem): self {
        return new self(self::UNSURE, '', $problem, false);
    }
}
