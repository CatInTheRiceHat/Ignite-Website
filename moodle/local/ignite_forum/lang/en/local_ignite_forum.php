<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Forum';
$string['title'] = 'Campfire';
$string['lead'] = 'Talk with high schoolers from every team. Share a win, ask a question or just say hi.';
$string['lead_adult'] = 'Network with college students from every team. Share a win, ask a question or just say hi.';
$string['lead_teams'] = 'Pick your team and earn Team XP together.';
$string['ignite_forum:manage'] = 'Settle reports, see hidden posts and pin the weekly poll in the Campfire forum';
$string['notavailable'] = 'That is not available here.';
$string['notyourown'] = 'Someone else has to look at this one, because it is about you.';
$string['gone'] = 'That post is no longer there.';
$string['someone'] = 'Someone';
$string['team_tag'] = 'Ignite Team';
$string['open'] = 'Open Campfire';
$string['task_remind'] = 'Remind adults about serious forum posts that are waiting';

// Settings.
$string['enabled'] = 'Switch the Campfire Forum On';
$string['enabled_desc'] = 'Adds a forum to the bottom of the Campfire page. Accounts whose Grade is 9th to 12th share one, college students share another, and neither can see the other. Everyone else only gets the weekly poll. Sol reads each post before anyone else sees it. While Sol is off or away, posts wait for an adult.';
$string['emails'] = 'Emails to Adults';
$string['emails_desc'] = 'With this on, the person who handles Sol\'s safety alerts and the people below get an email when something serious is posted, reminders after 6 and 12 hours, and one more when the forum locks itself after 24 hours. With this off, they only get the bell.';
$string['adults'] = 'Other Adults to Email';
$string['adults_desc'] = 'Usernames, one on each line. The person who handles Sol\'s safety alerts is always included.';

// Why someone cannot write just now.
$string['standing_locked'] = 'The Campfire forum is read-only right now. An Ignite adult has something to check first.';
$string['standing_paused_strikes'] = 'Three of your posts were sent back this week, so posting is off until an Ignite adult takes a look. You can still read everything.';
$string['standing_paused_serious'] = 'Posting is off until an Ignite adult looks at something you wrote. The Campfire forum does not allow moving a chat somewhere private, asking for photos, or anything sexual. You can still read everything.';
$string['standing_team'] = 'Pick a team Campfire first, then you can post. Your team shows next to your name.';

// What a writer reads beside a post that others cannot see.
$string['reason_plain'] = 'Something in it is not safe to share here. Change it and send it again.';
$string['reason_waiting'] = 'An Ignite adult will read this one first.';
$string['reason_kept'] = 'An Ignite adult read this post and kept it hidden.';
$string['stuck_service'] = 'Sol could not be reached after several tries.';
$string['stuck_budget'] = 'Sol\'s budget for this month is spent.';
$string['stuck_off'] = 'Sol was off when this was posted.';
$string['stuck_refused'] = 'Sol declined to read it.';
$string['stuck_unsure'] = 'Sol was not sure about it.';

// What an adult reads about each thing that waits.
$string['kind_urgent'] = 'May Need Help Now';
$string['kind_serious'] = 'Serious';
$string['kind_report'] = 'Reported';
$string['kind_photo'] = 'Photo Reported';
$string['kind_unsure'] = 'Needs an Adult to Decide';
$string['kind_strikes'] = 'Three Posts Sent Back';
$string['kind_worry'] = 'Seems Upset';
$string['why_unkind'] = 'It is unkind or hurtful.';
$string['why_private'] = 'It shares or asks for something private.';
$string['why_unsafe'] = 'It feels unsafe or makes me uncomfortable.';
$string['why_photo'] = 'The person\'s photo is not okay.';
$string['rooms'] = 'Choose a Forum';
$string['room_high'] = 'High School';
$string['room_adult'] = 'College';
$string['room_young'] = 'Everyone Else';
$string['desk_title'] = 'Needs a Look';
$string['desk_lead'] = 'Posts that wait for an adult. Something marked Serious or May Need Help Now locks the Campfire forum if it waits 24 hours.';
$string['desk_link'] = 'Needs a Look ({$a})';
$string['desk_back'] = 'Back to Campfire';
$string['desk_locked'] = 'The Campfire forum is locked because something serious waited 24 hours. Settle it below and it opens again.';
$string['desk_waiting'] = 'Waiting for You';
$string['desk_none'] = 'Nothing is waiting.';
$string['desk_sentback'] = 'Sent Back by Sol This Week';
$string['desk_off'] = 'Switched Off for People';
$string['desk_gone'] = 'The post has been deleted.';
$string['desk_replyto'] = 'A reply to: {$a}';
$string['desk_reported'] = '{$a} reported it:';
$string['desk_told'] = 'What Sol told them:';
$string['desk_why'] = 'Why it is here:';
$string['desk_saved'] = 'Saved.';
$string['off_paused'] = 'Cannot post';
$string['off_noreport'] = 'Report button is off';
$string['off_nophoto'] = 'Shows initials, not a photo';
$string['act_show'] = 'Show to Everyone';
$string['act_keep'] = 'Keep It Hidden';
$string['act_done'] = 'Dealt With';
$string['act_unpause'] = 'Let Them Post Again';
$string['act_staypaused'] = 'Leave Posting Off';
$string['act_photook'] = 'Photo Is Fine';
$string['act_photooff'] = 'Keep Initials';
$string['act_reportoff'] = 'Turn Off {$a}\'s Report Button';
$string['act_reporton'] = 'Turn Report Button On';

// Notices.
$string['messageprovider:reply'] = 'Someone replied to your post in Campfire';
$string['messageprovider:mine'] = 'What happened to your post in Campfire';
$string['messageprovider:waiting'] = 'Something in Campfire waits for an adult';
$string['messageprovider:serious'] = 'Something serious in Campfire waits for an adult';
$string['notice_reply'] = '{$a->name} replied to "{$a->title}"';
$string['notice_sentback'] = 'Your post needs a small change';
$string['notice_sentback_body'] = 'Sol read your post in Campfire, and only you can see it for now. Change it and send it again.';
$string['notice_paused'] = 'Posting in Campfire is off for now';
$string['notice_paused_body'] = 'An Ignite adult needs to look at something you wrote before you can post again. You can still read everything.';
$string['notice_cared'] = 'We read what you wrote';
$string['notice_cared_body'] = 'Only you and Ignite\'s adults can see this post.';
$string['notice_shown'] = 'Your post is up';
$string['notice_shown_body'] = 'An Ignite adult read your post in Campfire and it is up for everyone.';
$string['notice_kept'] = 'Your post stays hidden';
$string['notice_kept_body'] = 'An Ignite adult read your post in Campfire and kept it hidden.';
$string['notice_unpaused'] = 'You can post in Campfire again';
$string['notice_unpaused_body'] = 'An Ignite adult took a look, and posting is back on for you.';
$string['notice_waiting'] = 'Something in Campfire needs a look';
$string['notice_waiting_body'] = '{$a->what}: a post by {$a->name}. Open Needs a Look to settle it.';
$string['notice_serious'] = 'Campfire: something serious needs a look now';
$string['notice_serious_body'] = '{$a->what}. {$a->name} wrote this in Campfire:

{$a->words}

Nobody else can see it. If nobody settles it within 24 hours, the Campfire forum locks itself.';
$string['notice_remind'] = 'Campfire: something serious is still waiting';
$string['notice_remind_body'] = 'It has waited {$a} hours. If nobody settles it within 24 hours, the Campfire forum locks itself.';
$string['notice_locked'] = 'The Campfire forum has locked itself';
$string['notice_locked_body'] = 'Something serious waited {$a} hours, so nobody can post until an adult settles it. Everyone can still read.';

// The tags a post can carry.
$string['topic_lms'] = 'Learning Platform';
$string['topic_homework'] = 'Homework';
$string['topic_wins'] = 'Wins';
$string['topic_advice'] = 'Advice';
$string['topic_random'] = 'Random';

// What Sol is told about a post that someone reported.
$string['sol_reported'] = 'Someone reported this post: {$a}';

// Above the choices of a poll, where Sol or an adult reads the post as text.
$string['poll_choices'] = 'The post has a poll with these choices:';

// Words on the page. {n} is filled in by the page.
$string['ui_start'] = 'Start a Post';
$string['ui_title_label'] = 'Title';
$string['ui_title_hint'] = 'What do you want to talk about?';
$string['ui_words_label'] = 'Your Post';
$string['ui_words_hint'] = 'Say more if you want';
$string['ui_post'] = 'Post';
$string['ui_pin'] = 'Pin it as Weekly Poll: {$a} for Everyone';
$string['ui_checked'] = 'Be kind, and keep your school, town and socials to yourself. Sol reads every post before anyone else sees it.';
$string['ui_reply_label'] = 'Your Reply';
$string['ui_reply_post'] = 'Reply';
$string['ui_cancel'] = 'Cancel';
$string['ui_upvote'] = 'Upvote';
$string['ui_sort'] = 'Sort Posts';
$string['ui_sort_new'] = 'New';
$string['ui_sort_top'] = 'Top';
$string['ui_topics'] = 'Show Posts About';
$string['ui_topic_label'] = 'Pick a Tag';
$string['ui_all'] = 'All';
$string['ui_prompt'] = 'Weekly Prompt: {$a}';
$string['ui_weekly'] = 'Weekly Poll: {$a}';
$string['ui_empty_poll'] = 'No weekly poll yet. When you post one, middle schoolers and everyone else without a forum can vote in it here.';
$string['ui_answer'] = 'Answer';
$string['ui_replies_none'] = 'Reply';
$string['ui_replies_one'] = '1 Reply';
$string['ui_replies_many'] = '{n} Replies';
$string['ui_readmore'] = 'Read More';
$string['ui_readless'] = 'Read Less';
$string['ui_more'] = 'Show More Posts';
$string['ui_empty'] = 'No posts yet. Be the first to say something!';
$string['ui_empty_topic'] = 'No posts with this tag yet.';
$string['ui_poll'] = 'Poll';
$string['ui_poll_add'] = 'Add a Poll';
$string['ui_poll_title'] = 'Your Question';
$string['ui_poll_choice'] = 'Choice {n}';
$string['ui_poll_more'] = 'Add a Choice';
$string['ui_poll_remove'] = 'Remove Poll';
$string['ui_poll_restart'] = 'If you change the choices, the votes start over.';
$string['ui_poll_one'] = '1 Vote';
$string['ui_poll_many'] = '{n} Votes';
$string['ui_poll_yours'] = 'Your Vote';
$string['ui_poll_change'] = 'Change Vote';
$string['ui_poll_vote'] = 'Vote';
$string['ui_poll_results'] = 'See Results';
$string['ui_poll_saved'] = 'Your vote is in.';
$string['ui_edit'] = 'Edit';
$string['ui_save'] = 'Save';
$string['ui_edited'] = 'Edited';
$string['ui_saved'] = 'Your post is updated.';
$string['ui_delete'] = 'Delete';
$string['ui_delete_ask'] = 'Delete this post?';
$string['ui_delete_reply_ask'] = 'Delete this reply?';
$string['ui_delete_yes'] = 'Delete';
$string['ui_delete_no'] = 'Keep';
$string['ui_deleted'] = 'This post was deleted.';
$string['ui_report'] = 'Report';
$string['ui_report_ask'] = 'What is wrong?';
$string['ui_report_unkind'] = 'It is unkind or hurtful';
$string['ui_report_private'] = 'It shares or asks for something private';
$string['ui_report_unsafe'] = 'It feels unsafe or makes me uncomfortable';
$string['ui_report_photo'] = 'Their photo is not okay';
$string['ui_report_send'] = 'Send Report';
$string['ui_reported'] = 'Thanks for telling us. Sol will take a look. We never say who reported it.';
$string['ui_reported_photo'] = 'Thanks for telling us. Their photo is hidden now, and an Ignite adult will take a look. We never say who reported it.';
$string['ui_held'] = 'Sol is reading this. Everyone will see it in a minute or two.';
$string['ui_held_staff'] = 'Waiting for Sol. Nobody else can see this yet.';
$string['ui_hidden'] = 'Only you can see this. Edit it to send it again.';
$string['ui_hidden_staff'] = 'Hidden from everyone but its writer.';
$string['ui_review'] = 'Only you and Ignite\'s adults can see this.';
$string['ui_review_staff'] = 'Hidden until an adult settles it.';
$string['ui_desk'] = 'Open Needs a Look';
$string['ui_approved'] = 'Your post is up. Everyone can see it now.';
$string['ui_left'] = '{n} characters left';
$string['ui_dopin'] = 'Pin';
$string['ui_unpin'] = 'Unpin';
$string['ui_linked'] = 'The Post You Opened';
$string['ui_join'] = 'Pick a Team Campfire';
$string['ui_error_empty'] = 'Write something first.';
$string['ui_error_notitle'] = 'Give your post a title.';
$string['ui_error_notopic'] = 'Pick a tag for your post.';
$string['ui_error_toolong'] = 'That is too long. Make it a bit shorter.';
$string['ui_error_pollfew'] = 'Give your poll at least two choices.';
$string['ui_error_pollsame'] = 'Two of your choices are the same. Change one of them.';
$string['ui_error_limited'] = 'You have posted a lot in the last hour. Try again in a little while.';
$string['ui_error_gone'] = 'That post is no longer there. Reload the page to see the latest.';
$string['ui_error_locked'] = 'The Campfire forum is read-only right now. Reload the page to see why.';
$string['ui_error_paused'] = 'Posting is off for you right now. Reload the page to see why.';
$string['ui_error_team'] = 'Pick a team Campfire first, then you can post.';
$string['ui_error_failed'] = 'That did not go through. Check your connection and try again.';
$string['ui_error_choose'] = 'Choose what is wrong first.';

// Privacy.
$string['privacy:posts'] = 'Posts and replies in the Campfire forum.';
$string['privacy:userid'] = 'Who it is about.';
$string['privacy:title'] = 'The title of the post.';
$string['privacy:topic'] = 'The tag on the post';
$string['privacy:room'] = 'Whether it is in the high school forum, the one for college students, or the weekly poll for everyone else.';
$string['privacy:content'] = 'The words of the post.';
$string['privacy:state'] = 'Whether others can see the post.';
$string['privacy:reason'] = 'What the writer was told when a post was kept from others.';
$string['privacy:timecreated'] = 'When it was made.';
$string['privacy:votes'] = 'Upvotes on other people\'s posts.';
$string['privacy:postid'] = 'The post.';
$string['privacy:options'] = 'The choices of the polls on posts.';
$string['privacy:words'] = 'The words of the choice.';
$string['privacy:choices'] = 'Votes in the polls on posts.';
$string['privacy:optionid'] = 'The choice the person voted for.';
$string['privacy:flags'] = 'What was noted about a post for an adult to look at.';
$string['privacy:kind'] = 'What kind of note it is.';
$string['privacy:note'] = 'What Sol told the writer, or what the person who reported it chose.';
$string['privacy:byid'] = 'Who reported it.';
$string['privacy:members'] = 'What an adult or the forum has switched off for a person.';
$string['privacy:paused'] = 'Whether the person may post.';
$string['privacy:noreport'] = 'Whether the person\'s Report button is off.';
$string['privacy:nophoto'] = 'Whether initials show in place of the person\'s photo.';
