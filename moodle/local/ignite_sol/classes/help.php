<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Local help for a student in trouble. The list is typed and checked by Ignite's safeguarding lead in the plugin
 * settings; Sol never writes a phone number itself.
 */
final class help {
    /** Child Helpline International's directory, offered to every student whatever their country. */
    public const DIRECTORY = 'https://childhelplineinternational.org/helplines/';

    /** A starting list only. The safeguarding lead confirms every line before Sol is switched on. */
    public const DEFAULT = "# One line for each service: COUNTRY CODE | Name | How to reach it | Note\n"
        . "# The country code is the two letters Moodle stores for the student's country. Lines starting with # are ignored.\n"
        . "BD | Child Helpline | Call 1098 | Free, any time\n"
        . "EG | Child Helpline | Call 16000 | Free, any time\n"
        . "IN | Childline India | Call 1098 | Free, any time\n"
        . "KE | Childline Kenya | Call 116 | Free, any time\n"
        . "NG | Cece Yara Child Helpline | Call 0800 800 8001 | Free, any time\n"
        . "NP | Child Helpline Nepal | Call 1098 | Free\n"
        . "PK | Ministry of Human Rights Helpline | Call 1099 |\n"
        . "PK | Child Protection and Welfare Bureau | Call 1121 | Punjab only\n"
        . "RW | Child Help Line | Call 116 | Free\n"
        . "TZ | National Child Helpline | Call 116 | Free\n"
        . "UG | Sauti Child Helpline | Call 116 | Free\n"
        . "US | 988 Suicide and Crisis Lifeline | Call or text 988 | Free, any time\n";

    /** The services by country code, and the numbers of the lines that could not be read. */
    public static function parse(string $text): array {
        $countries = [];
        $errors = [];
        foreach (preg_split('/\R/u', $text) ?: [] as $index => $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#') {
                continue;
            }
            $parts = array_map('trim', explode('|', $line));
            if (count($parts) < 3 || count($parts) > 4 || !preg_match('/^[A-Za-z]{2}$/D', $parts[0]) ||
                    $parts[1] === '' || $parts[2] === '') {
                $errors[] = $index + 1;
                continue;
            }
            $countries[strtoupper($parts[0])][] = ['name' => $parts[1], 'contact' => $parts[2], 'note' => $parts[3] ?? ''];
        }
        return ['countries' => $countries, 'errors' => $errors];
    }

    public static function for_country(string $text, string $country): array {
        return self::parse($text)['countries'][strtoupper(trim($country))] ?? [];
    }

    /** The list as the settings hold it. An emptied list stays empty: students then see the general advice only. */
    public static function configured(): string {
        $value = get_config('local_ignite_sol', 'helplines');
        return $value === false ? self::DEFAULT : (string)$value;
    }

    /** Where "Talk to a person" leads: the link from the settings, or Moodle's own contact page when none is set. */
    public static function human(): string {
        $human = trim((string)get_config('local_ignite_sol', 'humanhelp'));
        return preg_match('~^(https://|mailto:)\S+$~D', $human) ? $human
            : (new \moodle_url('/user/contactsitesupport.php'))->out(false);
    }

    /** The help card as plain text, for a notice. Services are listed only once an adult has confirmed the list. */
    public static function words(string $country): string {
        $lines = [get_string('ui_help_title', 'local_ignite_sol')];
        if (get_config('local_ignite_sol', 'helpconfirmed')) {
            foreach (self::for_country(self::configured(), $country) as $service) {
                $lines[] = $service['name'] . ': ' . $service['contact'] . ($service['note'] === '' ? '' : ' (' . $service['note'] . ')');
            }
        }
        $lines[] = get_string('ui_help_fallback', 'local_ignite_sol');
        $lines[] = get_string('ui_help_directory', 'local_ignite_sol') . ': ' . self::DIRECTORY;
        return implode("\n", $lines);
    }

    /** The services for the signed-in student's country. */
    public static function current(): array {
        global $USER;
        return self::for_country(self::configured(), (string)($USER->country ?? ''));
    }
}