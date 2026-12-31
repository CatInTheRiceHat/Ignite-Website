<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\giftcards;

defined('MOODLE_INTERNAL') || die();

/**
 * A company that sends gift cards by email. To connect another one, write a class with these methods and add it to
 * routes::ALL. Nothing else in Ignite knows which provider is used.
 */
interface provider {
    /** Whether its gift cards cost real money. */
    public function real(): bool;

    /** Whether it has everything it needs to send a gift card in this currency. */
    public function ready(string $currency): bool;

    /** Who the gift card's own email comes from, for the parent to look out for. */
    public function sender(): string;

    /** Send a gift card. It never throws: whatever is not certain is outcome::unsure(). */
    public function send(order $order): outcome;

    /**
     * What has become of an order that was placed before. It must never make a second gift card for the same key, however
     * often it is called and whatever happened to the first try.
     */
    public function check(order $order): outcome;
}
