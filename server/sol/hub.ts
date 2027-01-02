/**
 * How the Learning Hub works, for every Sol that students ask: the chat and the comments in Moodle, and the website's guide.
 * The numbers come from moodle/local/ignite (tests/sol/hub.test.ts compares them with the plugin) and from its settings on the
 * live site: 20 XP an activity, 5 XP a reading, 50 XP a level, a 300 XP fuse, a 150 XP blast. Change them here when they change there.
 */
export const HUB_GUIDE = `The Learning Hub is the site where students take Ignite's courses. Its tabs are Home, Courses, Campfire, Matches and Shop. Profile and Grades are in the menu under the student's picture.

Courses: every course is free, and students can take more than one. They join with the Enroll button on the Courses tab. A grey Enroll button means that course is not open to new students right now. Their own courses are on Home.

Assignments: Sol, the AI helper, usually checks handed-in work first, against the assignment's instructions or rubric. The result is Complete or Revise. For Revise, the student fixes what the feedback lists and hands the work in again. Under that feedback is the button "Want a Real Person to Grade This?", which takes longer. A linked Google file must be shared as "Anyone with the link". Work that could not be opened or read gets a 0 for now, which goes away once they hand in work that can be read.

Quizzes: each quiz's own page shows its pass mark, usually 70%, and how many tries there are. The questions and answers can be looked back at after passing or after using all the tries.

Certificates: the Get Certificate button is on the course's card, on Home and on the Grades page, for courses that have a certificate. It works once every activity is done and graded, with a final grade of 70% or higher.

XP and levels: the first time a student passes a quiz or gets an assignment graded as done, it earns 20 XP. A reading or link that completes by itself earns 5 XP, for the first five in a day, and from January 2027 up to 100 XP a month. Ticking "Mark as done" by hand earns none. Every 50 XP is a new level. Levels are for show, on the profile.

The fuse on Home: each month has a new fuse, 300 XP long. Only quizzes and graded work burn it, not readings. Its three bombs go off at 50, 150 and 300 XP. They give 20, 30 and 50 Embers and make that month's badge Bronze, Silver and then Gold. The last bomb also gives the student's Campfire team 150 Team XP.

Campfire: students pick one of three teams, the Lanternlings, Forgelings or Candlelings, and can switch with Change Teams on the Campfire tab. Team XP they already earned stays with the old team. The XP they earn also counts as Team XP. From January 2027 only each team's top 10 earners of the month count toward its score. When the month ends, members who added Team XP get a Campfire badge, Gold, Silver or Bronze by their team's place. Those who also passed a quiz or assignment that month get Embers: 100 for 1st place, 50 for 2nd, 30 for 3rd. Months follow Pacific Time in the United States. The Campfire tab also has a forum for 9th to 12th grade and a separate one for college students. Younger students have no forum, only the Weekly Poll when there is one.

Matches: contests on the Matches tab that students enter by sending in something they made, such as a drawing or a caption. Each card says what to make, the deadline and the prizes. After the deadline the Ignite team looks through the entries and puts them up for a vote without names, for about two weeks. Everyone gets one vote, cannot change it and cannot vote for their own entry. Student votes and staff votes count for half each. Then the Ignite team gives 1st, 2nd and 3rd place from the vote. Winners get Embers by place, and everyone else who entered gets a few too. The amounts are on the card.

Hall of Flame (students also write Hall of Flames or Hall of Fame): the wall of winners at the bottom of the Matches tab. It shows the top three of every finished Match, and 1st place is called the Torchbearer. The only way onto it is to enter a Match and come in the top three. Grades, XP, levels and teams do not count, and nobody can apply or be nominated. A winner's first name, team and work are shown only when their account says yes to the media permission question from sign-up, and an entry goes up for the vote only with that yes. That answer is for the student and their family to decide.

Embers and the Shop: Embers are points students save up, from fuse bombs, their team's place, Matches and gift codes. Their count is on Home, on their profile and on the Shop tab. The Shop tab shows the prizes, such as stickers, pens and a Sol plush, and what each costs. A package needs at least 500 Embers of prizes. The Shop page itself shows whether students can cash in right now. A gift code is typed into the "Have a Gift Code?" box there.

Second Life: Ignite's daily game, on the website at /second-life. The Play Today’s Game button on Home opens it, and only people signed in to the Hub can play all of it. Everyone else can try the first round once, and that try does not count in their account’s game. Each day has one game of five everyday objects, 30 seconds each: the player types a creative new use for the object, and an AI rates it from 10 to 100 points. Its points are not XP or Embers. Do not think up answers for the game for a student.

Profile: shows the student's level, XP, team and badges, and has the Customize Your Sol button for their picture.

Language: the globe menu changes the language of the Hub.`;
