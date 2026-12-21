import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { readUnsubscribeLink } from '../lib/unsubscribeLink';
import './thank-you.css';

const CONTACT_EMAIL = 'contact@ignitefindyourfire.org';

// Where the Unsubscribe link in an Ignite email lands. It looks like the confirmation page, and like
// that page it is not linked from the site. Nothing happens until the person presses the button.
export default function Unsubscribe() {
  const { search } = useLocation();
  const link = readUnsubscribeLink(search);
  const [step, setStep] = useState<'ready' | 'sending' | 'failed' | 'done' | 'broken'>('ready');

  useEffect(() => {
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const robots = existing ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    if (!existing) document.head.append(robots);
    return () => robots.remove();
  }, []);

  async function unsubscribe() {
    setStep('sending');
    try {
      const response = await fetch(`/api/unsubscribe${search}`, { method: 'POST' });
      setStep(response.ok ? 'done' : response.status === 400 ? 'broken' : 'failed');
    } catch {
      setStep('failed');
    }
  }

  const broken = !link || step === 'broken';
  const done = step === 'done';
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

  return <div className="thank-you-page">
    <img className="thank-you-background" src="/backgrounds/Thank%20You.webp" alt="" fetchPriority="high" />

    <header className="thank-you-header">
      <Link className="thank-you-brand" to="/" aria-label="Ignite home">
        <img src="/mascots/Logo.webp" width="36" height="36" alt="" />
        Ignite
      </Link>
    </header>

    <section className="thank-you-content" aria-labelledby="unsubscribe-title" aria-live="polite">
      <h1 id="unsubscribe-title" className="thank-you-long-word">{broken ? 'This link didn’t work' : done ? 'You’re unsubscribed' : 'Unsubscribe?'}</h1>
      {broken && <div className="thank-you-next">
        <p>Open the Unsubscribe link in your Ignite email again, or email us at {contact} and we’ll take you off our list.</p>
      </div>}
      {!broken && done && <>
        <p>We’ve taken <b>{link.email}</b> off our email list, so you won’t get more updates from Ignite Education.</p>
        <div className="thank-you-next">
          <p>Changed your mind? Email {contact} and we’ll add you back.</p>
        </div>
      </>}
      {!broken && !done && <>
        <p>We’ll stop sending Ignite emails to <b>{link.email}</b>.</p>
        {step === 'failed' && <div className="thank-you-next" role="alert">
          <p>That didn’t work. Please try again, or email us at {contact} and we’ll take you off our list.</p>
        </div>}
      </>}
      <div className="thank-you-actions">
        {broken || done
          ? <Link className="thank-you-home" to="/">Back to home <RedirectArrow /></Link>
          : <button type="button" className="thank-you-home" onClick={unsubscribe} disabled={step === 'sending'}>
            {step === 'sending' ? 'Unsubscribing…' : 'Unsubscribe'}
          </button>}
      </div>
    </section>
  </div>;
}
