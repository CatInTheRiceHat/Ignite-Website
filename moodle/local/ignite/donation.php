<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/**
 * What the website's thank-you page asks: has the donation from this checkout been confirmed, and were Embers asked for?
 * The label in ref is random and says nothing about the donor. Neither does the answer. See gifts::status().
 */
define('NO_MOODLE_COOKIES', true);
define('AJAX_SCRIPT', true);
require_once(__DIR__ . '/../../config.php');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
echo json_encode(\local_ignite\gifts::status(optional_param('ref', '', PARAM_ALPHANUM)));
