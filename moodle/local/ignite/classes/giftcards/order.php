<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/** One gift card, as a provider needs to know it. It says nothing about the student. */
final class order {
    /**
     * @param string $key our own number for this gift card. It is saved before the provider is first asked and is the same each
     *     time, so that a provider can tell a second try from a second gift card
     * @param int $amount whole dollars, or whatever the currency is
     * @param string $txn the provider's own number, once it has given one
     */
    public function __construct(public readonly string $key, public readonly int $amount, public readonly string $currency,
            public readonly string $email, public readonly string $txn = '') {
    }
}
