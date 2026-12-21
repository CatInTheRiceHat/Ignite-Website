<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

use core_user\output\myprofile\category;
use core_user\output\myprofile\node;
use core_user\output\myprofile\tree;

defined('MOODLE_INTERNAL') || die();

/**
 * A learner's own profile page. Their level and badge collection come first, and the sections of Moodle's profile
 * that a learner has no use for are left out. Someone else's profile keeps Moodle's sections, so staff lose no tools.
 */
final class profile {
    /** Moodle's sections that leave a learner's own profile: odds and ends, reports and login times. */
    public const OWN = ['miscellaneous', 'reports', 'loginactivity'];
    /** The section that leaves every profile: the mobile app's download link and sign-in code. */
    public const EVERY = ['mobile'];

    /** Called for each profile page, after Moodle and its other plugins have added their sections. */
    public static function extend(tree $tree, bool $own, ?\stdClass $course): void {
        global $OUTPUT;
        if (!access::enabled() || !isloggedin() || isguestuser() ||
                !has_capability('local/ignite:use', \context_system::instance())) {
            return;
        }
        // Only a learner's own full profile is rebuilt. Their profile inside a course keeps Moodle's sections.
        if (!$own || ($course && (int)$course->id !== SITEID)) {
            self::reshape($tree, self::EVERY, []);
            return;
        }
        $fuse = access::enabled('fuse') ? fuse::current() : null;
        $drop = array_merge(self::EVERY, self::OWN);
        $lead = ['ignitelevel'];
        $tree->add_category(new category('ignitelevel', get_string('profile_level', 'local_ignite'), null,
            'ignite-profile ignite-profile--level'));
        $tree->add_node(new node('ignitelevel', 'ignitelevel', '', null, null,
            $OUTPUT->render_from_template('local_ignite/profile_level', self::level($fuse))));
        if ($shelf = self::shelf($fuse)) {
            $lead[] = 'ignitebadges';
            $tree->add_category(new category('ignitebadges', get_string('profile_badges', 'local_ignite'), null,
                'ignite-profile ignite-profile--badges'));
            $tree->add_node(new node('ignitebadges', 'ignitebadges', '', null, null,
                $OUTPUT->render_from_template('local_ignite/profile_badges', $shelf)));
            if ($shelf['native']) {
                // The collection already holds the badges Moodle would list again under its own heading.
                $drop[] = 'badges';
            }
        }
        self::reshape($tree, $drop, $lead);
    }

    /** The learner's level and how far into it they are, with the Embers they have saved and the team they learn for. */
    public static function level(?array $fuse): array {
        global $OUTPUT;
        $progress = xp::profile_current();
        $progress->left = $progress->levelstep - $progress->withinlevel;
        $chips = [];
        if ($fuse) {
            $chips[] = ['icon' => $fuse['ember'], 'value' => $fuse['embers'],
                'label' => get_string('fuse_spend', 'local_ignite'), 'url' => $fuse['shopurl']];
        }
        if (access::enabled('houses')) {
            $house = houses::get_current();
            $code = $house ? array_search((int)$house->id, campfire::ids(), true) : false;
            $chips[] = [
                'icon' => $code === false ? '' : $OUTPUT->image_url('campfire/' . $code . '-medal', 'local_ignite')->out(false),
                'value' => $house ? (campfire::TEAMS[$code] ?? $house->name) : get_string('profile_noteam', 'local_ignite'),
                'label' => get_string($house ? 'profile_team' : 'profile_chooseteam', 'local_ignite'),
                'url' => (new \moodle_url(access::enabled('passport') ? '/local/ignite/passport.php' :
                    '/local/ignite/choosehearth.php'))->out(false)];
        }
        return ['name' => get_string('navlevel', 'local_ignite', $progress->level),
            'level' => $progress->level, 'nextlevel' => $progress->nextlevel,
            'withinlevel' => $progress->withinlevel, 'levelstep' => $progress->levelstep,
            'percent' => (int)floor(100 * $progress->withinlevel / max(1, $progress->levelstep)),
            'progress' => get_string('profile_levelxp', 'local_ignite', $progress),
            'left' => get_string('profile_levelleft', 'local_ignite', $progress),
            'total' => get_string('profile_totalxp', 'local_ignite', $progress->xp),
            'chips' => $chips, 'haschips' => (bool)$chips];
    }

    /**
     * The learner's badge collection, or nothing where the site has no badges to collect. The monthly badges come
     * first, newest first: this month's from its first day, and each earlier month in which a bomb went off.
     * The badges Moodle has awarded, such as a Campfire Cup, follow them.
     */
    public static function shelf(?array $fuse): ?array {
        $native = access::enabled('passport');
        if (!$fuse && !$native) {
            return null;
        }
        $badges = [];
        foreach ($fuse['collection'] ?? [] as $badge) {
            $badges[] = ['name' => $badge['name'], 'note' => $badge['gradelabel'], 'grade' => $badge['grade'],
                'photo' => $badge['photo'], 'url' => ''];
        }
        foreach ($native ? passport::collection_current()['earned'] : [] as $card) {
            $badges[] = ['name' => $card['name'], 'note' => $card['dateissued'] ? userdate($card['dateissued'], '%B %Y') : '',
                'grade' => 'earned', 'photo' => $card['imageurl'], 'url' => $card['detailurl']];
        }
        $count = count(array_filter($badges, static fn(array $badge): bool => $badge['grade'] !== 'none'));
        return ['badges' => $badges, 'native' => $native,
            'count' => get_string('profile_collected', 'local_ignite', $count),
            'hint' => get_string($fuse ? 'profile_badgeshint' : 'passport_empty', 'local_ignite')];
    }

    /**
     * Take whole sections out of a profile and put others first. Moodle's profile tree can only be added to, so its
     * two lists are changed directly. A section with no entries is not drawn, so its entries are removed and the
     * section itself stays, which keeps a later plugin that adds to it from failing. Should a future Moodle keep
     * these lists differently, the profile stays as Moodle built it.
     */
    public static function reshape(tree $tree, array $drop, array $lead): void {
        try {
            $nodes = new \ReflectionProperty(tree::class, 'nodes');
            $categories = new \ReflectionProperty(tree::class, 'categories');
            $kept = array_filter($nodes->getValue($tree),
                static fn(node $node): bool => !in_array($node->parentcat, $drop, true));
            $all = $categories->getValue($tree);
            $first = array_intersect_key($all, array_flip($lead));
        } catch (\Throwable $e) {
            debugging('Ignite left the profile page as Moodle built it: ' . $e->getMessage(), DEBUG_DEVELOPER);
            return;
        }
        $nodes->setValue($tree, $kept);
        $categories->setValue($tree, $first + $all);
    }
}
