#!/bin/bash
# Puts Ignite's translation files, course lessons included, on the Hub and links them in the page head.
# usage: run.sh PACKAGEDIR   The live version must still be the one this update was built on (file "expects").
B=$1; A=/var/www/moodle/public/ignite-assets/translate; H=https://learn.ignitefindyourfire.org; cd "$B" || exit 1
fail(){ echo "RESULT=FAILED $1"; [ -n "$CHANGED" ] && bash "$B/undo.sh"; exit 1; }
sha256sum -c --quiet sums || fail checksums
[ "$(find files -type f | wc -l)" = "$(wc -l < sums)" ] || fail count
[ "$(sha256sum < $A/translate.js | cut -d' ' -f1)" = "$(cat expects)" ] || fail "translate.js on the Hub is not the one this was built on"
V=$(sort sums | sha256sum | cut -c1-10); C="1$(ls files/courses | grep -vx 1 | sort -n | sed 's/^/ /' | tr -d '\n')"
cp -a $A "$B/old-files" || fail backup
cat > "$B/head.php" <<'PHP'
<?php define('CLI_SCRIPT', true); require('/var/www/moodle/config.php');
$dir = getenv('B'); $old = (string)$DB->get_field('config', 'value', ['name' => 'additionalhtmlhead']);
if (getenv('UNDO')) { $new = base64_decode(trim(file_get_contents("$dir/head.before")), true); if ($new === false || strpos($new, 'ignite-translate') === false) { echo "BAD\n"; exit(1); } }
else {
    $tag = '<!-- ignite-translate --><script defer src="/ignite-assets/translate/translate.js?v=' . getenv('V') . '" data-courses="' . getenv('C') . '"></script><!-- /ignite-translate -->';
    $new = preg_replace('~<!-- ignite-translate -->.*?<!-- /ignite-translate -->~s', $tag, $old, -1, $n);
    if ($new === null || $n !== 1) { echo "BAD\n"; exit(1); }
}
if (getenv('SHOW')) { echo base64_encode($old); exit; }
set_config('additionalhtmlhead', $new); echo 'HEAD=', strlen($old), '>', strlen($new), "\n";
PHP
cat > "$B/undo.sh" <<'U'
#!/bin/bash
# Puts back the translation files and the page head that were live before this update.
B=$(cd "$(dirname "$0")" && pwd); A=/var/www/moodle/public/ignite-assets/translate
rm -rf $A/courses; cp -a "$B/old-files/." $A/
chmod 755 "$B"; sudo -u www-data env B=$B UNDO=1 php "$B/head.php"; chmod 700 "$B"
curl -s https://learn.ignitefindyourfire.org/login/index.php | grep -o 'translate.js?v=[a-z0-9]*'
U
chmod 755 "$B"; chmod 644 "$B/head.php"
sudo -u www-data env B=$B V=$V C="$C" SHOW=1 php "$B/head.php" 2>/dev/null > "$B/head.before"; [ -s "$B/head.before" ] && chmod 644 "$B/head.before" || fail "page head not read"
CHANGED=1
(cd files && find . -type d -exec install -d -o root -g root -m 755 "$A/{}" \;)
(cd files && find . -type f ! -name translate.js | while read -r f; do install -o root -g root -m 644 "$f" "$A/$f.new" && mv "$A/$f.new" "$A/$f" || exit 1; done) || fail files
install -o root -g root -m 644 files/translate.js $A/.t.new && mv $A/.t.new $A/translate.js || fail translate.js
sudo -u www-data env B=$B V=$V C="$C" php "$B/head.php" 2>/dev/null | tee "$B/head.log"; chmod 700 "$B"; grep -q '^HEAD=' "$B/head.log" || fail head
sleep 1; curl -s $H/login/index.php | grep -q "translate.js?v=$V\" data-courses=\"$C\"" || fail "login page does not link it"
(cd files && find . -type f | sed 's/^..//' | sort -R | head -12) | while read -r f; do [ "$(curl -s --compressed "$H/ignite-assets/translate/$f?v=$V" | sha256sum | cut -c1-64)" = "$(sha256sum < "files/$f" | cut -c1-64)" ] && echo "served $f" || echo "WRONG $f"; done | sort | uniq -c -w6
echo "RESULT=OK version $V courses $C backup $B"
