<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$plugin->component = 'local_ignite_forum';
$plugin->version = 2026122600;
$plugin->requires = 2026042000;
$plugin->supported = [502, 502];
$plugin->maturity = MATURITY_BETA;
$plugin->release = '0.3.0';
$plugin->dependencies = ['local_ignite' => 2026122302];
