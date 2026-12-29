import { createElement, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { formatDollars, GIVEBUTTER_CAMPAIGN_URL, GIVEBUTTER_WIDGET_ID } from '../../lib/donations';

const CONTACT_EMAIL = 'contact@ignitefindyourfire.org';
const LOADING_LIMIT = 10_000;

/**
 * Givebutter's own checkout, over the page. The card details go to Givebutter and never to us. The library is loaded
 * once, in index.html. Every opening makes a new widget, so no amount is left over from the tier before.
 */
export default function GivebutterCheckout({ amount, onClose }: { amount?: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const checkout = useRef<HTMLDivElement>(null);
  // The page has finished loading without the library when a blocker or a lost connection stopped it.
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(() => document.readyState === 'complete' && !customElements.get('givebutter-widget') ? 'failed' : 'loading');

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    const page = document.documentElement;
    const overflow = page.style.overflow;
    page.style.overflow = 'hidden';
    return () => { page.style.overflow = overflow; };
  }, []);

  useEffect(() => {
    // Givebutter draws nothing until it has found the widget, so the checkout is there once it takes up room.
    const watch = new ResizeObserver(([entry]) => { if (entry.contentRect.height > 0) setStatus('ready'); });
    watch.observe(checkout.current!);
    const limit = setTimeout(() => setStatus((now) => now === 'ready' ? now : 'failed'), LOADING_LIMIT);
    return () => { watch.disconnect(); clearTimeout(limit); };
  }, []);

  return <dialog ref={dialog} className="checkout-dialog" aria-label={amount ? `Donate ${formatDollars(amount)}` : 'Donate'} onClose={onClose}>
    <button type="button" className="checkout-close" aria-label="Close" onClick={() => dialog.current?.close()}><X size={22} aria-hidden="true" /></button>
    <div className="checkout-scroll">
      {status === 'loading' && <p className="checkout-panel" role="status">Opening the checkout…</p>}
      {status === 'failed' && <div className="checkout-panel" role="alert">
        <h2>The Checkout Didn’t Open</h2>
        <p>Nothing was charged. Please refresh the page and try again, or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> to give.</p>
        {GIVEBUTTER_CAMPAIGN_URL && <p>You can also <a href={GIVEBUTTER_CAMPAIGN_URL}>give on Givebutter</a>.</p>}
      </div>}
      <div ref={checkout} className="checkout-widget">{createElement('givebutter-widget', { id: GIVEBUTTER_WIDGET_ID, amount, frequency: 'once' })}</div>
      {status === 'ready' && <p className="checkout-legal">We’re a 501(c)(3) public charity. <span>EIN 43-2286233.</span> Gifts are tax deductible as the law allows.</p>}
    </div>
  </dialog>;
}
