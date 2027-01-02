import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { art, tierLooks } from '../thermometer/tiers';
import { DONATION_AMOUNTS, donationUrl, formatDollars, formatEmbers, MAX_DONATION, newDonationReference, parseDonation, rememberDonation } from '../../lib/donations';

/** The donation window. It is on the page only while it is open, and starts on the given amount. The payment is on Givebutter. */
export default function DonationModal({ amount, onClose }: { amount: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const customInput = useRef<HTMLInputElement>(null);
  const pay = useRef<HTMLAnchorElement>(null);
  const pointer = useRef(false);
  const id = useId();
  const [choice, setChoice] = useState<number | 'other'>(amount);
  const [custom, setCustom] = useState('');
  const [reference] = useState(newDonationReference);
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

  return <dialog ref={dialog} className="donation-dialog" style={{ '--tier-color': look.color } as CSSProperties} data-light={look.light || undefined} aria-labelledby={`${id}-title`} onClose={onClose}
    onMouseDown={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
    <form className="donation-form" onSubmit={(event) => { event.preventDefault(); pay.current?.click(); }}>
      <header className="donation-head">
        <img src={art(`${look.name}.png`)} width="2048" height="2048" alt="" draggable="false" />
        <div>
          <h2 id={`${id}-title`}>Make a Donation</h2>
          <p aria-live="polite">{dollars === null ? '$1 gives 10 Embers' : `${formatDollars(dollars)} gives ${formatEmbers(dollars)}`}</p>
        </div>
        <button type="button" className="donation-close" aria-label="Close" onClick={() => dialog.current?.close()}><X size={22} aria-hidden="true" /></button>
      </header>

      <div className="donation-body">
        <fieldset>
          <legend>Choose an Amount</legend>
          <div className="donation-amounts" onPointerDown={() => { pointer.current = true; }} onKeyDown={() => { pointer.current = false; }}>
            {tierLooks.map((tier, index) => <label key={tier.name} style={{ '--tier-color': tier.color } as CSSProperties} data-light={tier.light || undefined}>
              <input type="radio" name="amount" value={DONATION_AMOUNTS[index]} checked={choice === DONATION_AMOUNTS[index]} onChange={() => setChoice(DONATION_AMOUNTS[index])} />
              <b>{formatDollars(DONATION_AMOUNTS[index])}</b> <span>{tier.name}</span>
            </label>)}
            <label data-light={look.light || undefined}>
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

        <section className="donation-gift" aria-labelledby={`${id}-gift`}>
          <h3 id={`${id}-gift`}>Gift Embers to a Learner</h3>
          <p>On Givebutter, check “I would like to receive a gift code for Embers.” We’ll email you a single-use code{dollars === null ? '' : <> for <b>{formatEmbers(dollars)}</b></>} to give to your child or another Ignite learner.</p>
          <p className="donation-note">You don’t need an Ignite account. Gifted Embers never change XP, leaderboards, grades or competition results.</p>
        </section>
      </div>

      <footer className="donation-foot">
        <a ref={pay} className="donation-pay" role="link" href={dollars === null ? undefined : donationUrl(dollars, reference)} onClick={() => rememberDonation(reference)} aria-disabled={dollars === null} target="_blank" rel="noopener noreferrer">{dollars === null ? 'Donate' : `Donate ${formatDollars(dollars)}`}</a>
        <p className="donation-legal">You’ll pay on Givebutter, which opens in a new tab. We’re a 501(c)(3) public charity. <span>EIN 43-2286233.</span> Gifts are tax deductible as the law allows.</p>
      </footer>
    </form>
  </dialog>;
}