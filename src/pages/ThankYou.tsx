import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { REFERRAL_PORTAL_URL } from '../lib/links';
import './thank-you.css';

// A taste of the referral prize path. The full path lives in the family referral portal.
const REFERRAL_TIERS = [['10', '$5'], ['25', '$10'], ['50', '$25'], ['100', '$50']];

// Temporarily hidden: the gift card section and the referral button. Set to true to bring them back.
const SHOW_REFERRAL_REWARDS: boolean = false;

export default function ThankYou() {
  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = existing ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    if (!existing) document.head.append(robots);
    return () => robots.remove();
  }, []);

  return <div className="thank-you-page">
    <img className="thank-you-background" src="/backgrounds/Thank%20You.webp" alt="" fetchPriority="high" />

    <header className="thank-you-header">
      <Link className="thank-you-brand" to="/" aria-label="Ignite home">
        <img src="/mascots/Logo.webp" width="36" height="36" alt="" />
        Ignite
      </Link>
    </header>

    <section className="thank-you-content" aria-labelledby="thank-you-title">
      <h1 id="thank-you-title">Thank you!</h1>
      <p>Thank you for your interest in Ignite Education! Your pre-enrollment form has been successfully submitted. We’re excited to help you explore practical life skills through our free educational programs.</p>
      <div className="thank-you-next">
        <p>We’ll contact you by email with updates about course availability, enrollment, and next steps. In the meantime, explore more of what Ignite has to offer at <Link to="/">ignitefindyourfire.org</Link>.</p>
      </div>
      {SHOW_REFERRAL_REWARDS && REFERRAL_PORTAL_URL && <div className="thank-you-refer" id="refer">
        <h2>Want free gift cards?</h2>
        <p>Share your Ignite link. Every student who joins through it counts toward gift cards worth up to $340.</p>
        <ul className="thank-you-tiers" aria-label="A few of the rewards">
          {REFERRAL_TIERS.map(([students, reward]) => <li key={students}><b>{reward}</b> for {students} students</li>)}
          <li>…and it keeps growing</li>
        </ul>
      </div>}
      <div className="thank-you-actions">
        {SHOW_REFERRAL_REWARDS && REFERRAL_PORTAL_URL && <a className="thank-you-refer-link" href={REFERRAL_PORTAL_URL} target="_blank" rel="noopener noreferrer">
          Get your referral link <RedirectArrow />
        </a>}
        <Link className="thank-you-home" to="/">
          Back to home <RedirectArrow />
        </Link>
      </div>
    </section>
  </div>;
}
