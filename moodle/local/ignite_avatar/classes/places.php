<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar;

use core_external\external_single_structure;
use core_external\external_value;
use core_user\output\myprofile\category;
use core_user\output\myprofile\node;
use core_user\output\myprofile\tree;

defined('MOODLE_INTERNAL') || die();

/** Where a person meets their Sol: his page, the card on their profile and the line on the Edit profile form. */
final class places {
    public static function url(string $from = ''): \moodle_url {
        return new \moodle_url('/local/ignite_avatar/index.php', $from === '' ? [] : ['from' => $from]);
    }

    public static function require_available(): void {
        if (!avatar::available()) {
            throw new \moodle_exception('notavailable', 'local_ignite_avatar');
        }
    }

    /** The signed-in person's picture as Moodle shows it now. Empty addresses mean their initials are shown. */
    public static function pictures(): array {
        global $PAGE, $USER;
        $urls = ['large' => '', 'small' => ''];
        if ((int)$USER->picture > 0) {
            foreach (['large' => 512, 'small' => 35] as $name => $size) {
                $picture = new \user_picture($USER);
                $picture->size = $size;
                $urls[$name] = $picture->get_url($PAGE)->out(false);
            }
        }
        return $urls + ['initials' => \core_user::get_initials($USER)];
    }

    public static function pictures_structure(): external_single_structure {
        return new external_single_structure([
            'large' => new external_value(PARAM_RAW, 'Address of the large picture, or empty'),
            'small' => new external_value(PARAM_RAW, 'Address of the small picture, or empty'),
            'initials' => new external_value(PARAM_RAW, 'The person\'s initials, as plain text'),
        ]);
    }

    /** Everything the editor needs. A restricted accessory is listed for everyone and marked locked for those who may not wear it. */
    public static function editor(string $from): array {
        global $OUTPUT, $USER;
        $config = catalog::config();
        $userid = (int)$USER->id;
        $team = avatar::team($userid);
        $current = avatar::current($userid);
        $boxes = json_decode(file_get_contents(__DIR__ . '/../build/maps.json'), true)['layers'];
        $scale = $config['stage'][2] / json_decode(file_get_contents(__DIR__ . '/../build/maps.json'), true)['pixels'];
        $items = [];
        foreach ($config['items'] as $item) {
            $box = $boxes[$item['id'] . '-front'] ?? $boxes[$item['id'] . '-front-' . $team];
            $back = $boxes[$item['id'] . '-back'] ?? $box;
            $left = min($box[0], $back[0]);
            $top = min($box[1], $back[1]);
            $items[] = ['id' => $item['id'], 'slot' => $item['slot'], 'name' => $item['name'], 'frame' => $item['frame'] ?? 'bare',
                'colors' => $item['colors'], 'locked' => !catalog::allowed($item, $userid),
                // Where the drawing sits, for its thumbnail.
                'box' => [round($config['stage'][0] + $left * $scale), round($config['stage'][1] + $top * $scale),
                    round((max($box[0] + $box[2], $back[0] + $back[2]) - $left) * $scale),
                    round((max($box[1] + $box[3], $back[1] + $back[3]) - $top) * $scale)]];
        }
        $look = array_map(static fn(array $choice): array => ['id' => $choice['id'], 'colors' => (object)$choice['colors']], $current['look']);
        $strings = [];
        foreach (['none', 'locked_short', 'colors_reset', 'color_default', 'color_custom', 'colors_none', 'colors_pick', 'saving', 'saved',
                'savefailed', 'removed', 'preview_plain', 'preview_wearing', 'and'] as $name) {
            $strings[$name] = get_string($name, 'local_ignite_avatar');
        }
        return [
            'config' => json_encode(['items' => $items, 'frames' => $config['frames'], 'swatches' => $config['swatches'],
                'sol' => $OUTPUT->image_url("sol-$team", 'local_ignite_avatar')->out(false),
                'background' => $config['teams'][$team]['background'], 'look' => (object)$look, 'active' => $current['active'],
                'strings' => $strings], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT),
            'slots' => array_map(static fn(array $slot): array => $slot + ['first' => $slot['id'] === 'headwear'], $config['slots']),
            'cancelurl' => (new \moodle_url($from === 'edit' ? '/user/edit.php' : '/user/profile.php'))->out(false),
            'active' => $current['active'],
            'back' => get_string($current['photo'] ? 'remove_photo' : 'remove_initials', 'local_ignite_avatar'),
        ];
    }

    /** The picture for a card: the person's own Sol, or a plain one in their team's colours before they have dressed him. */
    private static function card(string $from): array {
        global $OUTPUT, $USER;
        $current = avatar::current((int)$USER->id);
        return ['plain' => !$current['active'], 'picture' => $current['active'] ? self::pictures()['large'] :
                $OUTPUT->image_url('sol-' . avatar::team((int)$USER->id), 'local_ignite_avatar')->out(false),
            'text' => get_string($current['active'] ? 'card_active' : 'card_start', 'local_ignite_avatar'),
            'url' => self::url($from)->out(false)];
    }

    /** The card sits with the others on a person's own profile, straight after Ignite's level and badge panels. */
    public static function profile(tree $tree, bool $own, ?\stdClass $course): void {
        global $OUTPUT;
        if (!$own || ($course && (int)$course->id !== SITEID) || !avatar::available()) {
            return;
        }
        $after = null;
        foreach (['ignitelevel', 'ignitebadges'] as $name) {
            $after = isset($tree->categories[$name]) ? $name : $after;
        }
        $tree->add_category(new category('ignitesol', get_string('card_title', 'local_ignite_avatar'), $after));
        $tree->add_node(new node('ignitesol', 'ignitesol', '', null, null,
            $OUTPUT->render_from_template('local_ignite_avatar/card', self::card('') + ['button' => false])));
        $tree->add_node(new node('ignitesol', 'ignitesoledit', get_string('customize', 'local_ignite_avatar'), null,
            self::url(), null, null, 'ignite-profile-action'));
    }

    /** On a person's own Edit profile form, Sol comes first in the User picture section. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT, $PAGE, $USER;
        if ($PAGE->pagetype !== 'user-edit' || !avatar::available() || optional_param('id', (int)$USER->id, PARAM_INT) !== (int)$USER->id) {
            return;
        }
        $hook->add_html($OUTPUT->render_from_template('local_ignite_avatar/card', self::card('edit') + ['button' => true]));
        $PAGE->requires->js_init_code("(() => { const card = document.querySelector('.ignite-sol-card'); " .
            "const place = document.querySelector('#id_moodle_picture .fcontainer, #id_moodle_picturecontainer'); " .
            "if (card && place) { place.prepend(card); } })();", true);
    }
}