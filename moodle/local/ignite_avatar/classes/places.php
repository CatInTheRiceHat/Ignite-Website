<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar;

use core_external\external_single_structure;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

/** Where a person meets their Sol: his page, the button beside their name on their profile and the card on the Edit profile form. */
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
            $items[] = ['id' => $item['id'], 'slot' => $item['slot'], 'name' => $item['name'], 'frame' => $item['frame'] ?? 'bare', 'head' => $item['head'] ?? '',
                'colors' => $item['colors'], 'locked' => !catalog::allowed($item, $userid),
                // Where the drawing sits, for its thumbnail.
                'box' => [round($config['stage'][0] + $left * $scale), round($config['stage'][1] + $top * $scale),
                    round((max($box[0] + $box[2], $back[0] + $back[2]) - $left) * $scale),
                    round((max($box[1] + $box[3], $back[1] + $back[3]) - $top) * $scale)]];
        }
        // A photo to go back to: the one put aside, or the one that saving would put aside.
        $photo = $current['active'] ? $current['photo'] : (int)$USER->picture > 0;
        $look = array_map(static fn(array $choice): array => ['id' => $choice['id'], 'colors' => (object)$choice['colors']], $current['look']);
        // For someone in no team there is nothing to choose.
        $skins = $team === avatar::NOTEAM ? [] : [['id' => 'original', 'name' => get_string('skin_original', 'local_ignite_avatar')],
            ['id' => 'campfire', 'name' => ucfirst($team)]];
        $strings = [];
        foreach (['none', 'locked_short', 'colors_reset', 'color_default', 'color_custom', 'colors_none', 'colors_pick', 'saving', 'saved',
                'savefailed', 'removed', 'preview_plain', 'preview_wearing', 'and'] as $name) {
            $strings[$name] = get_string($name, 'local_ignite_avatar');
        }
        return [
            'config' => json_encode(['items' => $items, 'slots' => array_column($config['slots'], 'id'), 'frames' => $config['frames'], 'swatches' => $config['swatches'], 'recolor' => catalog::recolor(),
                'sols' => array_map(static fn(string $name): string => $OUTPUT->image_url("sol-$name", 'local_ignite_avatar')->out(false),
                    ['campfire' => $team, 'original' => avatar::NOTEAM]),
                'skins' => $skins, 'skin' => $current['skin'],
                'pictures' => (new \moodle_url('/local/ignite_avatar/build/pictures'))->out(false), 'backgrounds' => ['campfire' => catalog::background($team), 'original' => catalog::background(avatar::NOTEAM)], 'look' => (object)$look, 'active' => $current['active'], 'photo' => $photo,
                'strings' => $strings], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT),
            'skins' => $skins !== [],
            'tabs' => count($config['slots']) > 1,
            'slots' => array_map(static fn(array $slot): array => $slot + ['first' => $slot['id'] === 'headwear'], $config['slots']),
            'cancelurl' => (new \moodle_url($from === 'edit' ? '/user/edit.php' : '/user/profile.php'))->out(false),
            'back' => $photo && $current['active'],
        ];
    }

    /** The picture for a card: the person's own Sol, or a plain one in their team's colours before they have dressed him. */
    private static function card(string $from): array {
        global $OUTPUT, $USER;
        $current = avatar::current((int)$USER->id);
        return ['plain' => !$current['active'], 'background' => catalog::background(avatar::team((int)$USER->id)), 'picture' => $current['active'] ? self::pictures()['large'] :
                $OUTPUT->image_url('sol-' . avatar::team((int)$USER->id), 'local_ignite_avatar')->out(false),
            'text' => get_string($current['active'] ? 'card_active' : 'card_start', 'local_ignite_avatar'),
            'url' => self::url($from)->out(false)];
    }

    /**
     * Someone with no picture is shown as a plain Sol instead of their initials. styles.css does that on pages with this class.
     * On a person's own profile, the way to the editor is in the header, across from their picture and name.
     */
    public static function defaults(\core\hook\output\before_http_headers $hook): void {
        global $USER;
        if (!avatar::enabled()) {
            return;
        }
        $page = $hook->renderer->get_page();
        $page->add_body_class('ignite-sol-default');
        if ($page->pagetype === 'user-profile' && $page->context instanceof \context_user &&
                (int)$page->context->instanceid === (int)$USER->id && avatar::available()) {
            $page->add_header_action(\html_writer::link(self::url(), get_string('customize_long', 'local_ignite_avatar'),
                ['class' => 'ignite-sol-button']));
        }
    }

    /** On a person's own Edit profile form, Sol comes first in the User picture section. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT, $PAGE, $USER;
        if ($PAGE->pagetype !== 'user-edit' || !avatar::available() || optional_param('id', (int)$USER->id, PARAM_INT) !== (int)$USER->id) {
            return;
        }
        $hook->add_html($OUTPUT->render_from_template('local_ignite_avatar/card', self::card('edit')));
        $PAGE->requires->js_init_code("(() => { const card = document.querySelector('.ignite-sol-card'); " .
            "const place = document.querySelector('#id_moodle_picture .fcontainer, #id_moodle_picturecontainer'); " .
            "if (card && place) { place.prepend(card); } })();", true);
    }
}