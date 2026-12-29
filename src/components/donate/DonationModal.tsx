import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { X } from 'lucide-react';
import { art, tierLooks } from '../thermometer/tiers';
import { DONATION_AMOUNTS, DONATION_CHECKOUT_URL, formatDollars, formatEmbers, MAX_DONATION, parseDonation, requestCheckout } from '../../lib/donations';

const CONTACT_EMAIL = 'contact@ignitefindyourfire.org';

/** The donation window. It is on the page only while it is open, and starts on the given amount. */
export default function DonationModal({ amount, onClose }: { amount: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const customInput = useRef<HTMLInputElement>(null);
  const pointer = useRef(false);
  const id = useId();
  const [choice, setChoice] = useState<number | 'other'>(amount);
  const [custom, setCustom] = useState('');
  const [giftCode, setGiftCode] = useState(true);
  const [status, setStatus] = useState<'ready' | 'opening' | 'failed'>('ready');
  const open = DONATION_CHECKOUT_URL !== '';
  const dollars = choice === 'other' ? parseDonation(custom) : choice;
  const wrong = choice === 'other' && custom.trim() !== '' && dollars === null;
  // A custom amount is shown with the highest tier it reaches.
  const look = tierLooks[Math.max(0, DONATION_AMOUNTS.findLastIndex((tier) => tier <= (dollars ?? 0)))];

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const page = document.documentElement;
    const overflow = page.style.overflow;
    page.style.overflow = 'hidden';
    return () => { page.style.overflow = overflow; };
  }, []);

  // A tap on Other is ready for typing. Someone using the arrow keys stays on the choices.
  useEffect(() => {
    if (choice === 'other' && pointer.current) customInput.current?.focus();
  }, [choice]);

  const donate = async (event: FormEvent) => {
    event.preventDefault();
    if (!open || dollars === null || status === 'opening') return;
    setStatus('opening');
    try {
      window.location.assign(await requestCheckout(dollars, giftCode));
    } catch {
      setStatus('failed');
    }
  };

  return <dialog ref={dialog} className="donation-dialog" style={{ '--tier-color': look.color } as CSSProperties} aria-labelledby={`${id}-title`} onClose={onClose}
    onMouseDown={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <form className="donation-form" onSubmit={donate}>
      <header className="donation-head">
        <img src={art(`${look.name}.png`)} width="2048" height="2048" alt="" draggable="false" />
        <div>
          <h2 id={`${id}-title`}>Make a Donation</h2>
          <p aria-live="polite">{dollars === null ? '$1 gives 10 Embers' : giftCode ? `${formatDollars(dollars)} gives ${formatEmbers(dollars)}` : `${formatDollars(dollars)} without Embers`}</p>
        </div>
        <button type="button" className="donation-close" aria-label="Close" onClick={() => dialog.current?.close()}><X size={22} aria-hidden="true" /></button>
      </header>

      <div className="donation-body">
        <fieldset>
          <legend>Choose an Amount</legend>
          <div className="donation-amounts" onPointerDown={() => { pointer.current = true; }} onKeyDown={() => { pointer.current = false; }}>
            {tierLooks.map((tier, index) => <label key={tier.name} style={{ '--tier-color': tier.color } as CSSProperties}>
              <input type="radio" name="amount" value={DONATION_AMOUNTS[index]} checked={choice === DONATION_AMOUNTS[index]} onChange={() => setChoice(DONATION_AMOUNTS[index])} />
              <b>{formatDollars(DONATION_AMOUNTS[index])}</b> <span>{tier.name}</span>
            </label>)}
            <label>
              <input type="radio" name="amount" value="other" checked={choice === 'other'} onChange={() => setChoice('other')} />
              <b>Other</b> <span>Any amount</span>
            </label>
          </div>
          {choice === 'other' && <div className="donation-custom">
            <label htmlFor={`${id}-custom`}>Your Amount</label>
            <div><span aria-hidden="true">$</span><input ref={customInput} id={`${id}-custom`} inputMode="numeric" autoComplete="off" value={custom} onChange={(event) => setCustom(event.target.value)} aria-invalid={wrong} aria-describedby={`${id}-custom-help`} /></div>
            <p id={`${id}-custom-help`} role={wrong ? 'alert' : undefined}>{wrong ? `Enter whole dollars, from $1 to ${formatDollars(MAX_DONATION)}.` : 'Whole US dollars. You can give more than $100.'}</p>
          </div>}
        </fieldset>

        <fieldset>
          <legend>Gift Embers to a Learner</legend>
          <div className="donation-gifts">
            <label>
              <input type="radio" name="gift" checked={giftCode} onChange={() => setGiftCode(true)} />
              <span><b>Email Me a Gift Code</b>A single-use code{dollars === null ? '' : ` for ${formatEmbers(dollars)}`}. Give it to your child or another Ignite learner.</span>
            </label>
            <label>
              <input type="radio" name="gift" checked={!giftCode} onChange={() => setGiftCode(false)} />
              <span><b>Donate without Embers</b>We won’t send a code.</span>
            </label>
          </div>
          <p className="donation-note">You don’t need an Ignite account. Gifted Embers never change XP, leaderboards, grades or competition results.</p>
        </fieldset>
      </div>

      <footer className="donation-foot">
        {!open && <p className="donation-status">Online donations aren’t open yet, so no payment can be taken here. To give now, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>}
        {status === 'failed' && <p className="donation-status" role="alert">We couldn’t open the checkout, and nothing was charged. Please try again.</p>}
        <button type="submit" className="donation-pay" disabled={!open || dollars === null || status === 'opening'}>{status === 'opening' ? 'Opening Checkout…' : dollars === null ? 'Donate' : `Donate ${formatDollars(dollars)}`}</button>
        <p className="donation-legal">We’re a 501(c)(3) public charity. <span>EIN 43-2286233.</span> Gifts are tax deductible as the law allows.</p>
      </footer>
    </form>
  </dialog>;
}