<?php
// Prepare Moodle's own "sign in with Google" (its OAuth 2 sign-in) for the Hub.
//
// It switches the sign-in method on and adds a Google service with everything but the two keys. Until someone types
// the client ID and secret into Site administration, Server, OAuth 2 services, Moodle shows no Google button
// anywhere. The keys never pass through this script or the repository.
//
// - No extra confirmation email: Google has already checked the address.
// - A student's Google photo is not copied to their Hub profile.
//
// A Google service that is already there is left exactly as it is.
// CLI only: runs through SSH as the Moodle web-server user, outside the web root.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
define('CLI_SCRIPT', true);
if ($argc !== 3 || !in_array($argv[2], ['--check', '--apply'], true)) {
    fwrite(STDERR, "Usage: google-signin.php MOODLE_ROOT --check|--apply\n");
    exit(1);
}
[$script, $root, $mode] = $argv;
require $root . '/config.php';
// A rehearsal in a private copy names that copy's address here.
if ($CFG->wwwroot !== (getenv('IGNITE_SITE') ?: 'https://learn.ignitefindyourfire.org')) {
    throw new RuntimeException('Expected the Ignite Moodle site. Nothing was changed.');
}
use core\oauth2\api;
use core\oauth2\issuer;

$lock = \core\lock\lock_config::get_lock_factory('ignite_deploy')->get_lock('google_signin', 10);
if (!$lock) {
    throw new RuntimeException('Another run of this script has not finished.');
}
try {
    // Moodle only lets a site administrator set this up.
    \core\session\manager::set_user(get_admin());
    $find = static fn(): ?issuer => issuer::get_record(['servicetype' => 'google']) ?: null;
    $google = $find();
    $result = ['mode' => $mode, 'url' => $CFG->wwwroot, 'service' => $google ? 'already there, left as it is' : 'to create',
        'changed' => false];
    if ($mode === '--apply' && !$google) {
        $transaction = $DB->start_delegated_transaction();
        try {
            $google = api::create_standard_issuer('google'); // Asks Google for its current addresses.
            if (!$google->get_endpoint_url('userinfo')) {
                throw new RuntimeException('Google did not answer with its addresses.');
            }
            $google->set('showonloginpage', issuer::LOGINONLY);
            $google->set('requireconfirmation', 0);
            $google->update();
            foreach (api::get_user_field_mappings($google) as $mapping) {
                if ($mapping->get('internalfield') === 'picture') {
                    $mapping->delete();
                }
            }
            $transaction->allow_commit();
        } catch (Throwable $error) {
            $transaction->rollback($error);
        }
        $result['service'] = 'created';
        $result['changed'] = true;
    }
    if ($mode === '--apply' && !is_enabled_auth('oauth2')) {
        \core\plugininfo\auth::enable_plugin('oauth2', 1);
        $result['changed'] = true;
    }
    $google = $find();
    $result['sign_in_method_on'] = is_enabled_auth('oauth2');
    $result['keys_entered'] = $google !== null && $google->is_configured();
    $result['button_shows'] = $google !== null && $google->is_available_for_login() && is_enabled_auth('oauth2');
    $result['redirect_address_for_google'] = $CFG->wwwroot . '/admin/oauth2callback.php';
    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), "\n";
} finally {
    $lock->release();
}
