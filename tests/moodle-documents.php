<?php
// Checks which version of a worksheet a learner gets, without a Moodle site. Run with: php tests/moodle-documents.php
use local_ignite\documents;

if (PHP_SAPI !== 'cli') {
    exit(1);
}
define('MOODLE_INTERNAL', true);
$plugin = __DIR__ . '/../moodle/local/ignite';
require $plugin . '/classes/documents.php';

function check(bool $ok, string $message): void {
    if (!$ok) {
        throw new RuntimeException('FAIL ' . $message);
    }
    fwrite(STDERR, "PASS $message\n");
}

[$doc, $deck] = ['1t6gG70jXQMUIyOtaBWBiKZeWxfL_znuTs__MIRA7vyA', '19HVvHY9Y6CyCKEJvJC3u116aPAdnEwadP6LPpxf-69k'];
$copies = [$doc => ['es' => 'SPANISH'], $deck => ['es' => 'DECK']];
$versions = documents::versions("https://docs.google.com/document/d/$doc/edit?usp=sharing", $copies);
check($versions === ['en' => "https://docs.google.com/document/d/$doc/edit?usp=sharing",
    'es' => 'https://docs.google.com/document/d/SPANISH/edit?usp=sharing'], 'a worksheet has its English and its Spanish address');
check(documents::versions("https://docs.google.com/presentation/d/$deck/edit", $copies)['es']
    === 'https://docs.google.com/presentation/d/DECK/copy', 'a template asks at once whether to make a copy');
check(documents::versions('https://docs.google.com/document/d/1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/edit', $copies) === []
    && documents::versions("https://example.com/document/d/$doc/edit", $copies) === [] && documents::versions('', $copies) === [],
    'any other address is left alone');

// Every copy named in the file: 39 worksheets, the same languages for each, and no copy used twice.
$file = json_decode((string)@file_get_contents($plugin . '/documents.json'), true) ?: [];
preg_match_all("/\['([a-z]{2,3})', '/", explode('];', file_get_contents(__DIR__ . '/../public/translate/translate.js'))[0], $menu);
$languages = array_values(array_diff($menu[1], ['en']));
sort($languages);
check(count($file) === 39 && count($languages) === 14, '39 worksheets, 14 languages');
$all = [];
foreach ($file as $id => $set) {
    $codes = array_keys($set);
    sort($codes);
    if ($codes !== $languages) {
        throw new RuntimeException("FAIL $id has " . implode(' ', $codes));
    }
    array_push($all, $id, ...array_values($set));
}
check(count($all) === count(array_unique($all)) && !preg_grep('~^[\w-]{25,60}$~D', $all, PREG_GREP_INVERT), 'every worksheet has its own copy in each language');
fwrite(STDERR, "All worksheet checks passed.\n");
