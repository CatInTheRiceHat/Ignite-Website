import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { askAboutDonation, recallDonation, rememberDonation, type DonationStatus } from '../lib/donations';
import './thank-you.css';
import './donation-thank-you.css';

// The seconds between questions to the Learning Hub, which hears about a payment a little later than the donor does.
const WAITS = [2, 2, 3, 4, 6, 10, 15, 30, 45];
// After this many seconds the page stops looking busy. It still changes if the donation is confirmed later.
const PATIENCE = 8;

/**
 * Where Givebutter sends donors after they pay. Anybody can open this address, so the page only says that a donation went
 * through when the Learning Hub has confirmed it. It makes no codes: the Hub does that by itself, also when nobody comes here.
 * It is not /thank-you or /confirmation, which belong to new accounts and are counted by Google Ads.
 */
export default function DonationThankYou() {
  const [reference] = useState(() => recallDonation(window.location.search));
  const [status, setStatus] = useState<DonationStatus | { state: 'checking' }>({ state: reference ? 'checking' : 'unknown' });

  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = existing ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    if (!existing) document.head.append(robots);
    return () => robots.remove();
  }, []);

  // Refreshing still works after the labels are gone from the address, because the browser keeps the reference.
  useEffect(() => {
    if (!window.location.search) return;
    if (reference) rememberDonation(reference);
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, [reference]);

  useEffect(() => {
    if (!reference) return;
    const stop = new AbortController();
    let next = 0;
    const patience = window.setTimeout(() => setStatus((now) => now.state === 'checking' ? { state: 'waiting' } : now), PATIENCE * 1000);
    const ask = async (turn: number) => {
      const answer = await askAboutDonation(reference, stop.signal).catch((): DonationStatus => ({ state: 'waiting' }));
      if (stop.signal.aborted) return;
      if (answer.state !== 'waiting') setStatus(answer);
      else if (turn < WAITS.length) next = window.setTimeout(() => ask(turn + 1), WAITS[turn] * 1000);
    };
    ask(0);
    return () => { stop.abort(); window.clearTimeout(patience); window.clearTimeout(next); };
  }, [reference]);

  return <div className="thank-you-page donation-thank-you">
    <img className="thank-you-background thank-you-background--account" src="/backgrounds/Thank%20You.webp" alt="" fetchPriority="high" />

    <header className="thank-you-header">
      <Link className="thank-you-brand" to="/" aria-label="Ignite home">
        <img src="/mascots/Logo.webp" width="36" height="36" alt="" />
        Ignite
      </Link>
    </header>

    <section className="thank-you-content" aria-labelledby="donation-thank-you-title" aria-live="polite">
      {status.state === 'confirmed' ? <>
        <svg className="donation-thank-you-check" viewBox="0 0 80 80" width="80" height="80" aria-hidden="true">
          <circle cx="40" cy="40" r="38" />
          <path d="M24 41.5 35.5 53 57 29.5" pathLength="1" />
        </svg>
        <h1 id="donation-thank-you-title">Donation Successful!</h1>
        <p>A receipt has been sent to your email address.</p>
        {status.embers && <div className="thank-you-next">
          <h2>Your Embers Are on Their Way!</h2>
          <p>You’ll receive a separate email from Ignite Education containing your unique gift code and instructions for redeeming your Embers in the Learning Hub.</p>
        </div>}
        {status.embers === null && <p>If you asked for Embers, you’ll receive a separate email from Ignite Education.</p>}
      </> : status.state === 'checking' ? <>
        <h1 id="donation-thank-you-title">One Moment…</h1>
        <p>We’re confirming your donation with Givebutter.</p>
      </> : <>
        <h1 id="donation-thank-you-title">Check Your Email</h1>
        <p>When your donation goes through, Givebutter sends a receipt to your email address. If you asked for Embers, you’ll receive a separate email from Ignite Education with your gift code.</p>
      </>}
      <div className="thank-you-actions">
        <Link className="thank-you-refer-link" to="/">Return to Homepage <RedirectArrow /></Link>
      </div>
    </section>
  </div>;
}
