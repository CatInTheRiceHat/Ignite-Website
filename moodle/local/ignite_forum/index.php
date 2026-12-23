<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// The forum is on the Campfire page. Notices and staff links come through here and are sent on to the post they name.
require_once(__DIR__ . '/../../config.php');
require_login();
redirect(\local_ignite_forum\board::can_enter() ? \local_ignite_forum\page::url(optional_param('post', 0, PARAM_INT)) : new moodle_url('/my/'));
