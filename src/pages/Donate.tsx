import { useState } from 'react';
import GivebutterCheckout from '../components/donate/GivebutterCheckout';
import ThermometerJourney from '../components/thermometer/ThermometerJourney';
import { tierLooks } from '../components/thermometer/tiers';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { DONATION_AMOUNTS, formatDollars, formatEmbers } from '../lib/donations';
import './donate.css';

const descriptions = [
  'Every bright future begins with a little spark. Help a student take the first step into something new.',
  'Give a growing spark the space to shine. Help us build hands-on lessons that students can use in everyday life.',
  'Help more students discover new interests, build confidence, and explore skills beyond the classroom.',
  'Bring a brighter horizon within reach. Help us strengthen the free lessons and resources students come back to.',
  'Light up the whole sky. Help us create new free courses and open more opportunities for students around the world.',
];

export default function Donate() {
  // Donate Now opens the checkout without an amount. Every tier's button opens it on that tier's amount.
  const [checkout, setCheckout] = useState<{ amount?: number } | null>(null);
  const donateNow = (className = '') => <button type="button" className={`sponsors-meeting-button ${className}`} onClick={() => setCheckout({})}>
    Donate Now <RedirectArrow size={18} />
  </button>;

  return <>
    <ThermometerJourney
      purpose="donation"
      ranges={DONATION_AMOUNTS.map(formatDollars)}
      headerLink={{ to: '/sponsors', text: 'Representing an organization? Explore sponsorships' }}
      intro={<>
        <h1>Keep the Fire<br />Burning.</h1>
        <p className="donate-lead">Help us keep Ignite free for every learner, everywhere. Your contribution supports the development of free courses, learning resources, and opportunities for students around the world.</p>
        <p className="donate-lead donate-thanks">As a thank-you, you can gift Embers to an Ignite learner of your choice.</p>
        {donateNow()}
      </>}
      hintAction={donateNow('donate-hint-button')}
      novaPanel={<>
        <h3>Gift Your Embers.</h3>
        <p>Embers are what learners collect in the Ignite Learning Hub. Every $1 you give is 10 Embers to pass on.</p>
        <ul>
          <li>Donate any amount. You don’t need an Ignite account.</li>
          <li>Get a gift code by email, or give without Embers.</li>
          <li>Share the code with your child or another Ignite learner.</li>
        </ul>
      </>}
      card={(index, visible) => <>
        <p className="donate-embers">{formatEmbers(DONATION_AMOUNTS[index])}</p>
        <p className="sponsor-tier-description">{descriptions[index]}</p>
        <button type="button" className="sponsors-meeting-button donate-tier-button" tabIndex={visible ? 0 : -1} style={{ pointerEvents: visible ? 'auto' : 'none' }} aria-label={`Donate ${formatDollars(DONATION_AMOUNTS[index])}, ${tierLooks[index].name} Tier`} onClick={() => setCheckout({ amount: DONATION_AMOUNTS[index] })}>Donate {formatDollars(DONATION_AMOUNTS[index])}</button>
      </>}
    />
    {checkout && <GivebutterCheckout amount={checkout.amount} onClose={() => setCheckout(null)} />}
  </>;
}
