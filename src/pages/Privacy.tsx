import PolicyPage, { ContactEmail } from '../components/layout/PolicyPage';

// The Learning Hub's Privacy Notice, word for word. Students agree to that copy, so change both together:
// https://learn.ignitefindyourfire.org/admin/tool/policy/viewall.php
const Privacy = () => (
  <PolicyPage title="Privacy Policy">
    <p>We collect your name, username, email, city, country, school, grade level, how you heard about Ignite, who referred you, your media permission choice, course progress, assignments, forum posts, Sol chats, and Second Life answers and scores. If you are under 18, we also collect your parent or guardian's name, relationship to you, email and, if you give it, phone number.</p>
    <p>We use this information to run your courses, give feedback, contact your parent or guardian when needed, keep students safe and improve Ignite. Our annual impact report uses totals only, such as the number of schools and countries.</p>
    <p>We never sell your information. We share it only with services that run Ignite (the companies that host our sites and the game, and our AI service) or when the law requires it.</p>
    <p>When a student uses Sol, our AI service receives what they type and, to give better help, their progress in that course: finished and unfinished activities, quiz scores and Sol's past feedback. We do not add the student's name or email. Our AI service keeps this for up to 30 days, then deletes it. It may keep it longer if its safety checks flag something or the law requires it.</p>
    <p>When a student plays Second Life, our daily game, our AI service receives the answer they type so it can score it. We do not send the student's name, email or account number. Our AI service keeps the answer for as long as it keeps Sol chats. We keep answers and scores for about four days, then delete them. They are saved under a scrambled account number, or a random number if the student has not signed in, along with a scrambled internet address that helps us prevent misuse. Other players may see a few words from the AI about an idea, but never the student's own answer or name.</p>
    <p>To see or delete your information, email <ContactEmail />.</p>
  </PolicyPage>
);

export default Privacy;
