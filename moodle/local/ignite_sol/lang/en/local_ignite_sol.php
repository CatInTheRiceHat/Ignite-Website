<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Sol Mentor';
$string['ignite_sol:use'] = 'Ask Sol, the AI learning mentor';
$string['ignite_sol:viewlogs'] = 'Read students\' chats with Sol';
$string['messageprovider:safeguarding'] = 'A student\'s chat with Sol needs the safeguarding lead';
$string['messageprovider:budget'] = 'Sol is near or over its monthly budget';
$string['task_cleanup'] = 'Delete old Sol chats';
$string['notavailable'] = 'Sol is not available here.';

// Settings.
$string['status_title'] = 'Can Students See Sol?';
$string['status_ready'] = 'Yes. Sol is on for the pilot group in the chosen courses.';
$string['status_ready_everyone'] = 'Yes. Sol is on for everyone in the chosen courses.';
$string['status_off'] = 'No. Everything is in place, and Sol is switched off.';
$string['status_blocked'] = 'No. Sol stays hidden from every student until these are done:';
$string['missing_backend'] = 'Enter the Sol service address and a shared secret of at least 32 characters.';
$string['missing_courses'] = 'Choose the courses Sol appears in, or tick "Sol in Every Course".';
$string['missing_cohort'] = 'Choose the pilot group, or tick "Sol for Everyone".';
$string['missing_lead'] = 'Name the safeguarding lead, using the username or email address of an active account.';
$string['missing_timedposts'] = 'Switch on "Timed posts" in the Forum plugin settings, or untick "Sol Checks Forum Posts Before Classmates See Them". Without it, Moodle shows a new discussion to classmates before Sol has checked it.';
$string['missing_help'] = 'Check the local help list, fix any line that cannot be read, and tick the box to confirm it.';
$string['enabled'] = 'Switch Sol On';
$string['enabled_desc'] = 'The main switch. With it on, the Ask Sol button shows to the pilot group (or to everyone, if that box is ticked) in the chosen courses (or in every course, if that box is ticked), and the two jobs below run if they are ticked. Nothing runs while anything listed above is missing.';
$string['backendurl'] = 'Sol Service Address';
$string['backendurl_desc'] = 'The mentor endpoint on the Ignite website. It holds the Claude API key, so no key is stored in Moodle.';
$string['secret'] = 'Shared Secret';
$string['secret_desc'] = 'The same value as SOL_MENTOR_SECRET on the website, at least 32 characters. Moodle signs every request with it.';
$string['courses'] = 'Courses With Sol';
$string['courses_desc'] = 'Only used while "Sol in Every Course" below is not ticked. Sol then does all its jobs in these courses only: the Ask Sol button, handed-in work, forum posts and comments.';
$string['allcourses'] = 'Sol in Every Course';
$string['allcourses_desc'] = 'Tick this to have Sol do all its jobs in every course, including hidden courses and courses added later: the Ask Sol button, and checking handed-in work, forum posts and comments where those boxes are ticked. Nothing has to be chosen above.';
$string['everyone'] = 'Sol for Everyone';
$string['everyone_desc'] = 'Tick this to show Sol to every student, with no pilot group to keep. Students who join later see Sol too. Untick it to go back to the pilot group below.';
$string['pilotcohort'] = 'Pilot Group';
$string['pilotcohort_desc'] = 'Used while "Sol for Everyone" is not ticked. Only students in this cohort see Sol. Add a student after their parent or guardian has opted in, and remove them to switch Sol off for them. Staff who can read the chat log can try Sol without joining.';
$string['pilotcohort_none'] = 'Choose a Cohort';
$string['safeguardinglead'] = 'Safeguarding Lead';
$string['safeguardinglead_desc'] = 'The username or email address of the adult who is told at once when a student\'s words suggest harm, abuse or a crisis. This person needs permission to read the chat log.';
$string['helplines'] = 'Local Help List';
$string['helplines_desc'] = 'What a student sees when they need help, by the country in their profile. One service on each line: COUNTRY CODE | Name | How to reach it | Note. Sol never writes a phone number itself, so students see only what is typed here. Students in other countries see the general advice and a link to Child Helpline International.';
$string['helplines_error'] = 'These lines cannot be read: {$a}. Each needs a two-letter country code, a name and how to reach the service, with | between them.';
$string['helpconfirmed'] = 'The Help List Has Been Checked';
$string['helpconfirmed_desc'] = 'Tick this when the safeguarding lead has confirmed that every service above is real, current and right for children in that country.';
$string['humanhelp'] = 'Talk to a Person';
$string['humanhelp_desc'] = 'Where the "Talk to a Person" button takes a student: a web address starting with https:// or an email link starting with mailto:. When this is empty the button opens Moodle\'s contact page.';
$string['dailylimit'] = 'Messages a Day for Each Student';
$string['dailylimit_desc'] = 'Leave this at 0 and students can send as many messages as they like. Enter a number to stop each student at that many answers in any 24 hours.';
$string['monthlybudget'] = 'Monthly Budget in US Dollars';
$string['monthlybudget_desc'] = 'Covers the chat, checking work and checking forum posts together. Administrators are told when the month\'s estimated cost reaches 80% of this. At 100% the chat pauses, and work and forum posts wait under Needs a Person, until the next month or until you raise this. Enter 0 for no budget.';
$string['retentiondays'] = 'Days to Keep Chats';
$string['retentiondays_desc'] = 'Chats older than this are deleted every night. Students are told this number before their first chat, so publish the same number to parents.';

// Notices to adults.
$string['alert_subject'] = 'Sol: a student may need help';
$string['alert_body'] = '{$a->student} wrote this to Sol in "{$a->course}":

"{$a->message}"

Read the whole chat: {$a->url}

This suggests they may be in danger or distress. Sol showed them local help and told them to talk to a trusted adult. Please follow Ignite\'s safeguarding steps.';
$string['alert_student'] = 'A student';
$string['alert_nowords'] = '[No typed words. Open the link to see what they sent.]';
$string['budget_subject_warn'] = 'Sol has used most of this month\'s budget';
$string['budget_body_warn'] = 'Sol\'s estimated cost this month is ${$a->spent} of the ${$a->budget} budget. At 100% Sol pauses for every student until next month. You can change the budget in the plugin settings.';
$string['budget_subject_over'] = 'Sol is paused: this month\'s budget is spent';
$string['budget_body_over'] = 'Sol\'s estimated cost this month is ${$a->spent}, which reaches the ${$a->budget} budget. Sol is paused for every student until next month, or until you raise the budget in the plugin settings.';

// The chat log for staff.
$string['logs'] = 'Sol Chats';
$string['logs_intro'] = 'Every exchange between a student and Sol, newest first. These are children\'s words: read them for safety and quality only. Chats are deleted after {$a} days.';
$string['logs_month'] = 'This month: ${$a->spent} estimated of a {$a->budget} budget, {$a->messages} answers for {$a->students} students, {$a->flagged} flagged.';
$string['logs_nobudget'] = 'no';
$string['logs_course'] = 'Course';
$string['logs_show'] = 'Show';
$string['logs_all'] = 'All Chats';
$string['logs_flagged'] = 'Flagged Chats';
$string['logs_urgent'] = 'Urgent Chats';
$string['logs_anycourse'] = 'All Courses';
$string['logs_apply'] = 'Show Chats';
$string['logs_time'] = 'When';
$string['logs_student'] = 'Student';
$string['logs_where'] = 'Where';
$string['logs_asked'] = 'Student Wrote';
$string['logs_answer'] = 'Sol Answered';
$string['logs_flag'] = 'Flag';
$string['logs_cost'] = 'Cost';
$string['logs_none'] = 'No chats match.';
$string['logs_open'] = 'Whole Conversation';
$string['logs_onlystudent'] = 'This Student\'s Chats';
$string['logs_thread'] = 'One conversation, oldest first.';
$string['logs_back'] = 'Back to All Chats';
$string['logs_highlighted'] = 'Highlighted:';
$string['logs_noanswer'] = 'No answer was given.';
$string['logs_gone'] = 'Deleted';
$string['logs_check'] = 'Test the Connection to the Sol Service';
$string['logs_check_ok'] = 'The Sol service is reachable and set up.';
$string['logs_check_fail'] = 'The Sol service did not say it is ready. Check the service address here, and ANTHROPIC_API_KEY and SOL_MENTOR_SECRET on the website.';
$string['concern_support'] = 'Needs Support';
$string['concern_urgent'] = 'Urgent';
$string['status_refused'] = 'Declined';
$string['status_error'] = 'Failed';
$string['mode_ask'] = 'Question';
$string['mode_explain'] = 'Explain';
$string['mode_simpler'] = 'Simpler';
$string['mode_example'] = 'Example';
$string['mode_translate'] = 'Translate';
$string['mode_summary'] = 'Summary';
$string['mode_stuck'] = 'Stuck';
$string['mode_draft'] = 'Draft Feedback';

// Privacy.
$string['privacy:messages'] = 'What a student and Sol wrote to each other, kept for safety review until the retention period ends.';
$string['privacy:userid'] = 'The student who was talking to Sol.';
$string['privacy:courseid'] = 'The course the student was in.';
$string['privacy:cmid'] = 'The activity the student had open.';
$string['privacy:question'] = 'What the student typed, or the draft they shared.';
$string['privacy:selection'] = 'Words the student highlighted on the page.';
$string['privacy:answer'] = 'What Sol answered.';
$string['privacy:concern'] = 'Whether the student\'s words suggested they need support.';
$string['privacy:lang'] = 'The language the student asked Sol to use.';
$string['privacy:timecreated'] = 'When the exchange happened.';
$string['privacy:notice'] = 'Whether the student has read what Sol is and that chats are saved.';
$string['privacy:service'] = 'The student\'s question, highlighted words, draft, handed-in work, forum post or comment is sent with the lesson text to the Sol service on the Ignite website, which passes it to Anthropic\'s Claude API. When staff switch it on, the student\'s progress in the course is sent too. For the weekly staff summary, a week of questions is sent together, without saying who asked them. No name, email address, account ID or file name is sent, but a student\'s own work may contain whatever they put in it.';

// What students see in the panel. Short, plain words: many students are young and read English as a second language.
$string['ui_launcher'] = 'Ask Sol';
$string['ui_title'] = 'Sol';
$string['ui_subtitle'] = 'AI Learning Helper';
$string['ui_close'] = 'Close';
$string['ui_notice_title'] = 'Before You Start';
$string['ui_notice_ai'] = 'Sol is an AI, a computer program. Sol is not a person, and Sol can make mistakes.';
$string['ui_notice_log'] = 'Ignite staff can read what you and Sol write. This helps keep students safe. Chats are deleted after {$a} days.';
$string['ui_notice_progress'] = 'Sol can see how you are doing in this course: what you have finished, your quiz scores and the feedback Sol gave you. This helps Sol help you.';
$string['ui_notice_private'] = 'Do not share your full name, address, phone number, passwords or photos of yourself.';
$string['ui_notice_help'] = 'Sol is not a counselor. If you are in danger or need help, tell an adult you trust. You can tap "Need Help Now?" at any time.';
$string['ui_notice_agree'] = 'OK, I Understand';
$string['ui_notice_error'] = 'That did not work. Please try again.';
$string['ui_greeting'] = 'Hi! I\'m Sol, an AI helper for your Ignite courses. Ask me about this lesson, or highlight any words on the page and I will explain them. I can answer in your language.';
$string['ui_stuck'] = 'I\'m Stuck';
$string['ui_stuck_more'] = 'Give Me a Bigger Hint';
$string['ui_stuck_example'] = 'Show Me a Similar Example';
$string['ui_draft'] = 'Check My Draft';
$string['ui_draft_label'] = 'Paste Your Draft Here';
$string['ui_draft_send'] = 'Get Feedback';
$string['ui_draft_saved'] = 'Use My Saved Work';
$string['ui_draft_cancel'] = 'Cancel';
$string['ui_language'] = 'Language';
$string['ui_language_auto'] = 'Same as My Message';
$string['ui_placeholder'] = 'Ask about this lesson';
$string['ui_send'] = 'Send';
$string['ui_you'] = 'You';
$string['ui_sol'] = 'Sol';
$string['ui_thinking'] = 'Sol is thinking…';
$string['ui_explain'] = 'Explain';
$string['ui_simpler'] = 'Simpler';
$string['ui_example'] = 'Example';
$string['ui_translate'] = 'Translate';
$string['ui_toolbar'] = 'Ask Sol About the Highlighted Words';
$string['ui_strength'] = 'One Strength';
$string['ui_improve'] = 'One Thing to Improve';
$string['ui_question'] = 'A Question to Think About';
$string['ui_revise'] = 'Change your draft, then check it again.';
$string['ui_person'] = 'Talk to a Person';
$string['ui_helpnow'] = 'Need Help Now?';
$string['ui_help_title'] = 'You are not alone. Help is here.';
$string['ui_help_fallback'] = 'Tell an adult you trust, like a parent, a teacher or a relative. If you are in danger right now, call your local emergency number.';
$string['ui_help_directory'] = 'Find a child helpline in your country';
$string['ui_remaining'] = '{n} messages left today';
$string['ui_disclaimer'] = 'Sol is an AI and can be wrong.';
$string['ui_error_limited'] = 'You have used all your messages for today. Come back tomorrow!';
$string['ui_error_paused'] = 'Sol is resting until next month. Your teacher can still help you.';
$string['ui_error_unavailable'] = 'Sol cannot answer right now. Please try again in a minute.';
$string['ui_error_refused'] = 'Sol cannot help with that. Try asking in another way, or talk to a person.';
$string['ui_error_toolong'] = 'That is too long for Sol. Please send a shorter piece.';
$string['ui_error_needslanguage'] = 'Choose a language below, and Sol will translate.';
$string['ui_error_nodraft'] = 'Paste your draft first.';

// Sol's other jobs: checking handed-in work and forum posts.
$string['ignite_sol:manage'] = 'Settle the work and forum posts that Sol could not';
$string['messageprovider:review'] = 'A piece of work, a forum post or a comment needs a person';
$string['messageprovider:feedback'] = 'Sol checked your work and it needs one more step';
$string['messageprovider:moderation'] = 'Your forum post or comment needs a change before classmates can see it';
$string['task_check'] = 'Sol checks a piece of work or a forum post';
$string['cachedef_docs'] = 'The text of lessons kept in Google Docs, so that Sol does not fetch it for every question';
$string['open'] = 'Open it';
$string['grading'] = 'Sol Checks Handed-In Work';
$string['grading_desc'] = 'For every assignment in the chosen courses, and every student in them. Sol reads what was handed in (typed text, Word, PowerPoint and PDF files, photos, and Google files shared by link) and answers within a few minutes. Complete work gets the assignment\'s full marks and feedback. Work to revise gets feedback and no mark, and the student is told. After a second try that is still not complete, and whenever Sol cannot read or judge the work, it goes to Needs a Person. A mark that is already there is never changed.';
$string['moderation'] = 'Sol Checks Forum Posts Before Classmates See Them';
$string['moderation_desc'] = 'For every forum in the chosen courses except Announcements. A student\'s new or edited post is hidden from classmates until Sol has read it, usually within a minute or two. Posts with personal details, unkind words or unsafe content stay hidden: the student is told why and asked to post again, and staff can show the post or keep it hidden from Needs a Person. Posts by teachers and other staff are not checked. A post with a picture or a file waits for a person. Where the Ignite comments plugin is on, students\' comments under activities in the chosen courses are checked the same way.';
$string['answers'] = 'Sol Answers Comments';
$string['answers_desc'] = 'For students\' comments under activities in the chosen courses, where the Ignite comments plugin is on. Once Sol has checked a comment and classmates can see it, Sol answers it if it asks a question or asks for help, usually within a few minutes, with its name and an "AI Helper" tag. Thoughts, stories, thanks and questions for classmates get no reply. It never gives the answer to graded work. When a comment needs a person, such as a question about marks or something that is broken, it goes to Needs a Person with a notice to staff, and Sol says so under it only if the student asked something. Comments by staff and course developers get no answer, nor does a comment the team has already answered. This needs the box above to be ticked too.';
$string['pastchats'] = 'Students Can Open Their Past Chats';
$string['pastchats_desc'] = 'Adds a "Past Chats" button to the Ask Sol panel. A student sees only their own chats in the course they have open, and can carry on with one. A chat that was flagged as a worry is never listed, because someone else may use the same phone. Chats are still deleted after the number of days below. Each student can turn this off for themselves with Sol\'s Memory in their Preferences.';
$string['progress'] = 'Sol Can See a Student\'s Progress';
$string['progress_desc'] = 'Sends the student\'s progress in the open course with their questions: the activities they have finished, their quiz scores and Sol\'s own feedback on their work. No name, quiz question, quiz answer or teacher\'s comment is sent. Switching this on shows every student the Sol notice again, with a line that says so. Update the parents\' privacy notice first. Each student can turn this off for themselves with Sol\'s Memory in their Preferences.';
$string['graderaccount'] = 'Sol\'s Account for Marking';
$string['graderaccount_desc'] = 'Optional. The username of an account, named for example "Sol", that may mark assignments in the chosen courses. Students then see that account as the marker. When this is empty or the account may not mark, marks are recorded under the main administrator; the feedback itself always says it comes from Sol, an AI.';
$string['alert_body_work'] = '{$a->student} handed in or posted this in "{$a->course}":

"{$a->message}"

Read all of it: {$a->url}

This suggests they may be in danger or distress. Classmates cannot see it. Please follow Ignite\'s safeguarding steps.';
$string['review_subject'] = 'Sol: something needs a person';
$string['review_body'] = 'Waiting under Needs a Person: {$a->count}. The latest is {$a->what} in "{$a->course}", because {$a->why}. You get at most one of these notices every half hour, so please open the list to see everything.';
$string['grade_by'] = 'Sol, Ignite\'s AI helper, checked your work.';
$string['grade_complete'] = 'Result: Complete. Well done!';
$string['grade_revise'] = 'Result: Revise. Fix what is listed below, then hand your work in again.';
$string['grade_works'] = 'What Works';
$string['grade_stronger'] = 'How to Make It Stronger';
$string['grade_fix'] = 'What to Fix';
$string['grade_second'] = 'This was your second try, so Sol has asked a person at Ignite to look at your work too.';
$string['grade_note'] = 'Sol is an AI and can make mistakes. If this does not look right, a person at Ignite will check it:';
$string['grade_ai'] = 'Sol is an AI and can make mistakes.';
$string['ask'] = 'Want a Real Person to Grade This?';
$string['ask_expect'] = 'A person takes longer than Sol, and their feedback may be less detailed.';
$string['ask_what'] = 'A person at Ignite will read your work for "{$a}" and grade it instead of Sol. This takes longer than Sol, so you may have to wait, and their feedback may be less detailed.';
$string['ask_first'] = 'Read what Sol said first. If a part is missing, the fastest way is to add it and hand your work in again.';
$string['ask_yes'] = 'Yes, Ask a Person';
$string['ask_no'] = 'Go Back';
$string['ask_done'] = 'We have asked a person at Ignite to grade this work. You can still change it while you wait.';
$string['about'] = 'About Sol\'s Grading';
$string['about_rubric'] = 'Sol checks your work against this assignment\'s rubric, which was set by the people who made the course. You can read it under "How It Is Graded" on this page.';
$string['about_task'] = 'Sol checks your work against this assignment\'s instructions, which were set by the people who made the course.';
$string['about_how'] = 'It goes through your work part by part and tells you what works, what to fix and how to fix it.';
$string['about_people'] = 'People at Ignite step in when Sol is not sure, and when a second try still needs changes. When a person grades your work, their grade counts and not Sol\'s.';
$string['about_ask'] = 'Sol is an AI and can make mistakes, so you can also ask for a person. That takes longer, and their feedback may be less detailed than Sol\'s.';
$string['ask_none'] = 'You can ask for a person once your work has been checked.';
$string['grade_unreadable'] = 'Sol could not find any work to read in what you handed in. If you pasted a link, open it and check that it goes to your own document, not to the assignment page. In your Google file, click Share, change "General access" to "Anyone with the link", click Copy link, and paste that link. You can also upload your work as a PDF, a Word file or a photo. Then hand it in again.';
$string['grade_zero'] = 'Your mark is 0 for now. The 0 goes away when you hand in work that Sol can read.';
$string['grade_closed'] = 'Sol could not open your link. In your Google file, click Share, change "General access" to "Anyone with the link", and click Done. Then hand your work in again. You can also download your work as a PDF and upload that file.';
$string['grade_tell_subject'] = 'Sol checked your work: one more step';
$string['grade_tell_body'] = 'Sol, Ignite\'s AI helper, checked "{$a}". It is not complete yet. Open the assignment to read what to fix, then hand it in again.';
// Proof of AI in handed-in work: what staff see first, then what the student reads once staff send the work back.
$string['aiproof'] = 'Sol Looks for Proof of AI';
$string['aiproof_desc'] = 'When Sol checks handed-in work, it also looks for sentences a chatbot left in it, and for three or more assignments of one course that were each opened and handed in within the hour. Work with such proof gets no mark and the student is told nothing: it waits under AI to Check, where you see the proof and press Send Back or It\'s Fine. Sol never guesses from how the writing sounds.';
$string['ai_quotes'] = 'A chatbot\'s words left in the work:';
$string['ai_unseen'] = 'Sol read this on a page or in a picture, so it could not be looked up in the text. Please find it in the file before you send the work back.';
$string['ai_fast'] = '{$a->count} assignments opened and handed in within {$a->minutes} minutes:';
$string['ai_week'] = '{$a->name}: opened {$a->opened}, handed in {$a->handed}';
$string['ai_code'] = 'Clue: the Word file was made by a program, not typed in Word or Google Docs. This proves nothing by itself.';
$string['back_title'] = 'Please do {$a} again in your own words.';
$string['back_quote'] = 'We read your work, and parts of it came from an AI chatbot. For example, it says:';
$string['back_talking'] = 'That is a chatbot talking, not your answer.';
$string['back_fast'] = 'You opened and handed in {$a->count} assignments within {$a->minutes} minutes. That is too fast to read the lessons and write your own answers.';
$string['back_simple'] = 'This course is about what you think. Short, simple answers are fine, mistakes in English are fine, and you can write in any language.';
$string['back_do'] = 'What to Do';
$string['back_read'] = 'Read the lesson again.';
$string['back_answer'] = 'Answer every question yourself, with details from the lesson.';
$string['back_edit'] = 'Come back here, press Edit submission, take out your old work and hand in your new work.';
$string['back_mark'] = 'There is no mark yet, so this does not count against you. If you think we got this wrong, tell us:';
$string['popup_quote'] = 'Hi {$a->first}, we read your work for {$a->name}, and parts of it came from an AI chatbot. Please do it again in your own words. Short, simple answers are fine, and you can write in any language.';
$string['popup_fast'] = 'Hi {$a->first}, you opened and handed in {$a->count} assignments within {$a->minutes} minutes. Please do {$a->name} again and take your time. Short, simple answers are fine, and you can write in any language.';
$string['popup_open'] = 'Open {$a} in your course to see what to do.';
$string['popup_too'] = 'Please do {$a} again too.';
$string['forum_checking'] = 'Sol, Ignite\'s AI helper, is checking your post. Your classmates will see it in a minute or two.';
$string['forum_revise_subject'] = 'Your post needs a small change';
$string['forum_revise_body'] = 'Sol, Ignite\'s AI helper, read your post in "{$a->forum}".

{$a->reason}

Only you and Ignite staff can see the post for now. Please write a new post. Sol is an AI and can make mistakes: if you think it got this wrong, tell us and a person will look. {$a->human}';
$string['forum_revise_onepost'] = 'Sol, Ignite\'s AI helper, read your post in "{$a->forum}".

{$a->reason}

Only you and Ignite staff can see the post for now. In this discussion each person can start one post, so a person at Ignite will read yours and help you post again. Sol is an AI and can make mistakes: if you think it got this wrong, tell us. {$a->human}';
$string['forum_revise_plain'] = 'Your post has something in it that is not safe to share with the class. An adult at Ignite will read it.';
$string['comment_revise_subject'] = 'Your comment needs a small change';
$string['comment_revise_body'] = 'Sol, Ignite\'s AI helper, read your comment on "{$a->activity}".

{$a->reason}

Only you and Ignite staff can see the comment for now. You can delete it and write a new one. Sol is an AI and can make mistakes: if you think it got this wrong, tell us and a person will look. {$a->human}';
$string['comment_revise_plain'] = 'Your comment has something in it that is not safe to share with the class. An adult at Ignite will read it.';
$string['comment_kept'] = 'A person at Ignite read this comment and kept it from the class.';
$string['note_service'] = 'Sol could not be reached after several tries';
$string['note_budget'] = 'this month\'s budget is spent';
$string['note_off'] = 'Sol was switched off before it was checked';
$string['note_unreadable'] = 'Sol could not read what was handed in';
$string['note_refused'] = 'Sol declined to check it';
$string['note_concern'] = 'it may need the safeguarding lead';
$string['note_unsure'] = 'Sol was not sure';
$string['note_ai'] = 'there is proof that AI was used';
$string['note_aboutai'] = 'it is unhappy with Sol or AI';
$string['note_asked'] = 'the student asked for a real person to grade it';
$string['note_second'] = 'it was still not complete on the second try';
$string['note_setup'] = 'the assignment uses groups, blind marking or a marking workflow';
$string['note_locked'] = 'marks are locked for this student';
$string['note_onepost'] = 'each student can start one discussion in this forum: show the post, or delete it in the forum so the student can write a new one';
$string['note_files'] = 'the post has a picture, a recording or a file';
$string['note_help'] = 'Sol thinks a person should answer it';
$string['note_answered'] = 'Left to the team';
$string['note_hidden'] = 'Hidden for the safeguarding lead';
$string['note_closed'] = 'The student\'s link was not shared';
$string['note_gone'] = 'Removed before it was checked';
$string['note_marked'] = 'Already marked';
$string['queue'] = 'Needs a Person';
$string['queue_comments'] = 'Comments to Check';
$string['queue_assignments'] = 'Assignments to Check';
$string['queue_ai'] = 'AI to Check';
$string['queue_aboutai'] = 'Complaints About AI';
$string['tab_assignments'] = 'Assignments';
$string['tab_comments'] = 'Comments';
$string['tab_campfire'] = 'Campfire Posts';
$string['intro_attention'] = 'Everything that Sol left to you. Oldest first.';
$string['intro_assignments'] = 'Work that Sol left to you. Oldest first.';
$string['intro_ai'] = 'Work where Sol found proof of AI. Send it back, or press It\'s Fine and Sol checks it as usual. Oldest first.';
$string['intro_comments'] = 'Comments and forum posts that Sol left to you, or kept hidden from classmates. Oldest first.';
$string['intro_aboutai'] = 'Comments under lessons where a student is unhappy with Sol or with AI, newest first. Classmates still see them. They stay in this list after you press Mark as Done, so you can look back at all of them.';
$string['intro_all'] = 'Everything Sol has checked, newest first.';
$string['queue_all'] = 'Everything';
$string['panel'] = 'Sol';
$string['panel_campfire'] = 'Campfire Posts to Check';
$string['panel_all'] = 'Everything Sol Has Checked';
$string['panel_more'] = 'Chats and Settings';
$string['panel_settings'] = 'Sol Settings';
// The Teachers tab: handed-in work that waits for a mark.
$string['teachers'] = 'Teachers';
$string['marking'] = 'Assignments to Mark';
$string['marking_intro'] = 'Handed-in work in your courses that is still waiting for a mark, oldest first. Press Mark to read it and give a mark.';
$string['marking_courses'] = 'By Course';
$string['marking_everything'] = 'All Your Courses';
$string['marking_none'] = 'Nothing is waiting for a mark.';
$string['marking_when'] = 'Handed In';
$string['marking_work'] = 'Assignment';
$string['marking_open'] = 'Mark';
$string['marking_sol'] = 'Sol asked for changes. No teacher has replied yet.';
$string['marking_asked'] = 'The student asked for a real person to grade this.';
$string['marking_again'] = 'Handed in again.';
$string['queue_none'] = 'Nothing here.';
$string['queue_told'] = 'What Sol Told Them';
$string['queue_handed'] = 'Handed in {$a}';
$string['queue_wrote'] = 'Written {$a}';
$string['queue_when'] = '%B %d, %I:%M %p';
$string['why_asked'] = 'Asked for a real person to grade it.';
$string['queue_actions'] = 'Actions';
$string['queue_hidden'] = 'Hidden From Classmates';
$string['queue_person'] = 'Settled by a Person';
$string['queue_nothing'] = 'Nothing yet.';
$string['queue_changed'] = 'Nothing was done: this work has been handed in again, marked or settled since.';
$string['queue_saved'] = 'Saved.';
$string['kind_assign'] = 'Handed-In Work';
$string['kind_forum'] = 'Forum Post';
$string['kind_comment'] = 'Comment';
$string['kind_answer'] = 'Answer to a Comment';
$string['kind_spark'] = 'Campfire Post';
$string['state_queued'] = 'Waiting for Sol';
$string['state_review'] = 'Needs a Person';
$string['state_done'] = 'Done';
$string['verdict_complete'] = 'Complete';
$string['verdict_revise'] = 'Sol Asked for Changes';
$string['verdict_approve'] = 'Shown to the Class';
$string['verdict_answer'] = 'Answered by Sol';
$string['verdict_person'] = 'Answered by Sol';
$string['verdict_skip'] = 'No Answer Needed';
$string['act_show'] = 'Show to the Class';
$string['act_keep'] = 'Keep Hidden';
$string['act_done'] = 'Mark as Done';
$string['act_back'] = 'Send Back';
$string['act_back_sure'] = 'Send this back to the student? They get a note to do it again in their own words, and the disappointed Sol pops up on their Home.';
$string['act_fine'] = 'It\'s Fine';
$string['act_again'] = 'Ask Sol Again';
$string['act_grade'] = 'Grade This';
$string['act_open_work'] = 'See the Work';
$string['act_open_post'] = 'Open the Post';
$string['act_open_comment'] = 'Open the Page';
$string['privacy:work'] = 'Sol\'s results for the work a student handed in and the forum posts they wrote. The work and the posts themselves stay in the assignment and the forum.';
$string['privacy:verdict'] = 'What Sol decided: complete, revise, or shown to the class.';
$string['privacy:feedback'] = 'What Sol told the student, or the proof of AI it is showing to staff: sentences from the work, and when assignments were opened and handed in.';
$string['privacy:sentwork'] = 'Handed-in work, forum posts and comments under activities, when Sol checks them.';
$string['ui_summary'] = 'Summarize This Page';
$string['ui_error_nopage'] = 'Sol cannot read this page. Ask a question about it instead.';
$string['privacy:progress'] = 'When staff switch it on: the activities the student has finished in the open course, their quiz scores, and the feedback Sol gave on their work.';
$string['ui_past'] = 'Past Chats';
$string['ui_past_title'] = 'Your Past Chats in This Course';
$string['ui_past_note'] = 'Chats are deleted after {$a} days.';
$string['ui_past_none'] = 'No past chats here yet.';
$string['ui_past_error'] = 'Your past chats could not be opened. Please try again.';
$string['ui_past_back'] = 'Back';
$string['ui_past_new'] = 'Start a New Chat';
$string['ui_past_again'] = 'You are back in this chat. Keep asking!';

// The weekly summary.
$string['weekly'] = 'Weekly Summary Email';
$string['weekly_desc'] = 'Every Monday, sends the safeguarding lead one short email: how many students used Sol, what they asked most, where they got stuck and one thing to fix. It names no student. Chats flagged as a worry are only counted. No email goes out for a week when nobody used Sol.';
$string['task_weekly'] = 'Send the weekly Sol summary';
$string['messageprovider:weekly'] = 'Weekly summary of how students used Sol';
$string['weekly_subject'] = 'Sol this week';
$string['weekly_count'] = 'Students who used Sol: {$a->students}
Questions they asked: {$a->questions}';
$string['weekly_asked'] = 'Asked most:';
$string['weekly_stuck'] = 'Where students got stuck:';
$string['weekly_stuck_line'] = '{$a->where} (students: {$a->students})';
$string['weekly_fix'] = 'One thing to fix:';
$string['weekly_notopics'] = 'Sol could not sort the questions into topics this week.';
$string['weekly_worries'] = 'Chats where a student seemed upset or in danger: {$a->count}. They are not part of this summary. Please read them here: {$a->url}';
$string['memory'] = 'Sol\'s Memory';
$string['memory_on'] = 'When Sol\'s memory is on:';
$string['memory_past'] = 'You can open your past chats and carry on with them.';
$string['memory_progress'] = 'Sol can see how you are doing in the course you have open: what you have finished, your quiz scores and the feedback Sol gave you.';
$string['memory_off'] = 'When it is off, Sol still answers your questions but does not use these. Nothing is lost if you turn it back on, but chats are deleted after {$a} days. Ignite still saves your chats until then, so our team can keep students safe.';
$string['ui_memory'] = 'Let Sol Remember My Chats and Progress';
$string['ui_memory_hidden'] = 'Sol\'s memory is off, so your past chats are hidden. Ignite still saves chats for {$a} days to keep students safe.';
$string['ui_memory_error'] = 'That was not saved. Please try again.';
$string['privacy:memory'] = 'Whether the student lets Sol use their past chats and their progress in a course.';
