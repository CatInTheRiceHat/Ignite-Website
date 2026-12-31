<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();
$tasks = [[
    'classname'=>'\\local_ignite\\task\\learner_reports', 'blocking'=>0,
    'minute'=>'*/5','hour'=>'*','day'=>'*','month'=>'*','dayofweek'=>'*',
],[
    'classname' => '\local_ignite\task\hearth_totals', 'blocking' => 0,
    'minute' => '*', 'hour' => '*', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
],[
    'classname' => '\local_ignite\task\campfire_cups', 'blocking' => 0,
    'minute' => '5', 'hour' => '*', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
],[
    'classname' => '\local_ignite\task\shop_orders', 'blocking' => 0,
    'minute' => '20', 'hour' => '3', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
],[
    'classname' => '\local_ignite\task\gifts', 'blocking' => 0,
    'minute' => '*', 'hour' => '*', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
],[
    'classname' => '\local_ignite\task\referrals', 'blocking' => 0,
    'minute' => '*/5', 'hour' => '*', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
],[
    'classname' => '\local_ignite\task\family', 'blocking' => 0,
    'minute' => '*', 'hour' => '*', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
]];
