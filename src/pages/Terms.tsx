import PolicyPage, { ContactEmail, PolicyLink } from '../components/layout/PolicyPage';

// The Learning Hub's other three agreements, word for word. Students agree to those copies, so change both together:
// https://learn.ignitefindyourfire.org/admin/tool/policy/viewall.php
const Terms = () => (
  <PolicyPage title="Terms of Service">
    <h2>Student Safety Agreement</h2>
    <p>Ignite is a safe place to learn. By joining, I agree to:</p>
    <ul>
      <li><strong>Be kind and respectful.</strong> No bullying, hate, threats or inappropriate content.</li>
      <li><strong>Keep my private information private.</strong> I will not post my phone number, home address, school, passwords or photos of myself, and I will not ask other students for theirs.</li>
      <li><strong>Keep conversations on Ignite.</strong> I will not move chats with other students to private apps, social media or video calls. Ignite staff will never ask me to.</li>
      <li><strong>Speak up.</strong> If anyone makes me feel unsafe or uncomfortable, I will tell a parent or trusted adult and email <ContactEmail />.</li>
      <li><strong>Do my own work.</strong></li>
    </ul>
    <p>Forum posts may be checked before they appear. Breaking these rules can lead to posts being removed or my account being paused.</p>
    <p>Ignite courses are for general learning and are not professional financial, legal, medical or mental health advice.</p>

    <h2>Sol AI Mentor Notice</h2>
    <ul>
      <li>Sol is an AI (a computer program), not a person. It can make mistakes, so check important answers with a trusted adult.</li>
      <li>Sol answers course questions, translates, gives feedback and grades assignments, and checks forum posts before they appear.</li>
      <li>Sol can see how you are doing in your course: what you have finished, your quiz scores and the feedback Sol gave you. Sol uses this to help you.</li>
      <li>Do not tell Sol your full name, address, phone number, school or passwords.</li>
      <li>Ignite saves Sol chats so our team can keep students safe and improve Sol. An outside AI service processes what you type.</li>
      <li>Sol is not a counselor or an emergency service. If you are in danger or need help now, contact local emergency services or find a free helpline at <PolicyLink href="https://findahelpline.com">findahelpline.com</PolicyLink>.</li>
    </ul>

    <h2>Parent or Guardian Permission</h2>
    <p>I am 18 or older, OR I am under 18 and my parent or guardian has read these agreements with me and gives permission for me to use Ignite and Sol.</p>
    <p>A parent or guardian can withdraw permission at any time by emailing <ContactEmail />.</p>
  </PolicyPage>
);

export default Terms;
