import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { COURSE_LAUNCH_DAY, coursesAreOpen } from '../config/launch';
import { LEARNING_HUB_CONTINUE_URL, LEARNING_HUB_URL, REFERRAL_PORTAL_URL, REFERRALS_OPEN } from '../lib/links';
import './thank-you.css';

// A taste of the referral prize path. The full path lives in the family referral portal.
const REFERRAL_TIERS = [['10', '$5'], ['25', '$10'], ['50', '$25'], ['100', '$50']];

// Google Ads counts a sign-up on each load of /confirmation, so new accounts must keep landing on this address.
export default function ThankYou() {
  const open = coursesAreOpen();
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = existing ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    if (!existing) document.head.append(robots);
    return () => robots.remove();
  }, []);

  // Someone who was on the way into a course only passes through: the Hub sends them here so the sign-up is counted, and
  // its sign-up page takes them on to that course. They wait until the page, and the Google tag with it, has loaded.
  useEffect(() => {
    if (window.location.hash !== '#continue') return;
    const go = () => window.location.replace(LEARNING_HUB_CONTINUE_URL);
    let loaded = 0;
    const ready = () => { loaded = window.setTimeout(go, 500); };
    if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready, { once: true });
    const longest = window.setTimeout(go, 4000);
    return () => { window.clearTimeout(loaded); window.clearTimeout(longest); window.removeEventListener('load', ready); };
  }, []);

  return <div className="thank-you-page">
    <img className="thank-you-background thank-you-background--account" src="/backgrounds/Thank%20You.webp" alt="" fetchPriority="high" />

    <header className="thank-you-header">
      <Link className="thank-you-brand" to="/" aria-label="Ignite home">
        <img src="/mascots/Logo.webp" width="36" height="36" alt="" />
        Ignite
      </Link>
    </header>

    <section className="thank-you-content" aria-labelledby="thank-you-title">
      <h1 id="thank-you-title">Your Account Is Ready!</h1>
      <p>Welcome to Ignite! {open ? 'Choose your first course and start with Week 1.' : `Our first six courses open ${COURSE_LAUNCH_DAY}. Come back then to choose one and start with Week 1.`}</p>
      <div className="thank-you-next">
        <p>If you get stuck, ask Sol, the AI mentor inside every course. You can also write to us at <a href="mailto:contact@ignitefindyourfire.org">contact@ignitefindyourfire.org</a>.</p>
      </div>
      {REFERRALS_OPEN && REFERRAL_PORTAL_URL && <div className="thank-you-refer" id="refer">
        <h2>Want Free Gift Cards?</h2>
        <p>Share your Ignite link. Every student who joins through it counts toward gift cards worth up to $340.</p>
        <ul className="thank-you-tiers" aria-label="A few of the rewards">
          {REFERRAL_TIERS.map(([students, reward]) => <li key={students}><b>{reward}</b> for {students} students</li>)}
          <li>…and it keeps growing</li>
        </ul>
      </div>}
      <div className="thank-you-actions">
        {REFERRALS_OPEN && REFERRAL_PORTAL_URL && <a className="thank-you-refer-link" href={REFERRAL_PORTAL_URL} target="_blank" rel="noopener noreferrer">
          Get your referral link <RedirectArrow />
        </a>}
        <a className="thank-you-refer-link" href={LEARNING_HUB_URL}>
          {open ? 'Choose my first course' : 'Go to the Learning Hub'} <RedirectArrow />
        </a>
        <Link className="thank-you-home" to="/">
          Back to home <RedirectArrow />
        </Link>
      </div>
    </section>
  </div>;
}
