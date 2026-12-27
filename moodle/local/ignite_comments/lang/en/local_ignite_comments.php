<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Comments';
$string['ignite_comments:view'] = 'Read the comments under an activity';
$string['ignite_comments:post'] = 'Write comments and replies under an activity, and upvote';
$string['ignite_comments:manage'] = 'See waiting and hidden comments, and delete anyone\'s comment';
$string['notavailable'] = 'Comments are not available here.';
$string['gone'] = 'That comment is no longer there.';
$string['someone'] = 'Someone';
$string['sol'] = 'Sol';

// Settings.
$string['enabled'] = 'Switch Comments On';
$string['enabled_desc'] = 'With this on, a "Questions and Comments" section shows at the foot of each activity\'s page. Students in the course can ask a question, reply and upvote. Where Sol checks forum posts before classmates see them, it checks students\' comments the same way, and what it does not approve shows in the Sol work queue. Comments by staff are not checked.';
$string['skipped'] = 'Activities Without Comments';
$string['skipped_desc'] = 'Activity types that get no comments section. A quiz is left out so that answers are not passed around, and a forum is already a discussion.';
$string['tags'] = 'Tags for People';
$string['tags_desc'] = 'People whose comments carry their own tag beside their name in place of "Ignite Team". One line for each person: their username, a bar, then the tag, for example <code>sam.rivera | Co-Founder</code>. A tag can have up to 30 characters. Staff and course developers who are not listed carry the "Ignite Team" tag.';

// Words on the page. {$a} is the most characters one comment can have.
$string['ui_title'] = 'Questions and Comments';
$string['ui_label'] = 'Your Question or Comment';
$string['ui_placeholder'] = 'Ask a question or share a thought about this page';
$string['ui_post'] = 'Post';
$string['ui_checked'] = 'Sol, Ignite\'s AI helper, reads each comment before classmates see it.';
$string['ui_answers'] = 'Sol, Ignite\'s AI helper, reads each comment before classmates see it, and answers when it can. Sol can be wrong.';
$string['ui_answered'] = 'Sol answered your comment.';
$string['ui_ai'] = 'AI Helper';
$string['ui_reply'] = 'Reply';
$string['ui_reply_label'] = 'Your Reply';
$string['ui_reply_post'] = 'Post Reply';
$string['ui_cancel'] = 'Cancel';
$string['ui_upvote'] = 'Upvote';
$string['ui_sort'] = 'Sort Comments';
$string['ui_sort_top'] = 'Top';
$string['ui_sort_new'] = 'Newest';
$string['ui_more'] = 'Show More Comments';
$string['ui_empty'] = 'No comments yet.';
$string['ui_empty_post'] = 'No comments yet. Ask the first question.';
$string['ui_delete'] = 'Delete';
$string['ui_delete_ask'] = 'Delete this comment?';
$string['ui_delete_yes'] = 'Delete';
$string['ui_delete_no'] = 'Keep';
$string['ui_deleted'] = 'This comment was deleted.';
$string['ui_staff'] = 'Ignite Team';
$string['ui_held'] = 'Sol is reading your comment. Classmates will see it in a minute or two.';
$string['ui_held_staff'] = 'Waiting for Sol\'s check. Classmates cannot see this yet.';
$string['ui_hidden'] = 'Only you can see this comment.';
$string['ui_hidden_staff'] = 'Hidden from classmates.';
$string['ui_queue'] = 'Open the Sol Work Queue';
$string['ui_approved'] = 'Classmates can see your comment now.';
$string['ui_left'] = '{n} characters left';
$string['ui_error_empty'] = 'Write something first.';
$string['ui_error_toolong'] = 'That is too long. Keep it under {$a} characters.';
$string['ui_error_limited'] = 'You have posted a lot in the last hour. Try again in a little while.';
$string['ui_error_gone'] = 'That comment is no longer there. Reload the page to see the latest.';
$string['ui_error_failed'] = 'That did not go through. Check your connection and try again.';
$string['ui_edit'] = 'Edit';
$string['ui_edit_label'] = 'Your Comment';
$string['ui_save'] = 'Save';
$string['ui_edited'] = 'Edited';
$string['ui_saved'] = 'Your comment is updated.';

// Privacy.
$string['privacy:comments'] = 'Comments and replies written under activities.';
$string['privacy:userid'] = 'Who wrote the comment.';
$string['privacy:cmid'] = 'The activity the comment is under.';
$string['privacy:content'] = 'The words of the comment.';
$string['privacy:state'] = 'Whether classmates can see the comment, it is waiting for its check, or it was kept from them.';
$string['privacy:reason'] = 'What the writer was told when a comment was kept from classmates.';
$string['privacy:timecreated'] = 'When the comment was written.';
$string['privacy:timeedited'] = 'When its writer last changed the comment.';
$string['privacy:votes'] = 'Upvotes on other people\'s comments.';
$string['privacy:voter'] = 'Who upvoted.';
$string['privacy:commentid'] = 'The comment that was upvoted.';
$string['privacy:timevoted'] = 'When the upvote was given.';