import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '../index.css';
import { createMoodleAssetStore, createMoodleCall, createMoodleTemplateStore, type MoodleConnection } from '../lib/email/moodle';
import EmailStudio from '../pages/admin/EmailStudio';

/**
 * Email Studio as a page inside Moodle (the local_ignite_emails plugin). Moodle's page hands over
 * how to reach it; templates and uploads are then saved there, shared by the staff who may open it.
 */
interface MoodlePage extends MoodleConnection {
  /** The site Ignite's own artwork is served from, which is the address exported emails use too. */
  assetBase: string;
  exit?: { href: string; label: string };
}

declare global {
  interface Window { IGNITE_EMAIL_STUDIO?: MoodlePage }
}

const page = window.IGNITE_EMAIL_STUDIO;
const mount = document.getElementById('ignite-email-studio');

if (page && mount) {
  const call = createMoodleCall(page);
  // A long editing session makes no calls of its own, so Moodle would sign the person out mid-email.
  window.setInterval(() => { void call('ping').catch(() => undefined); }, 5 * 60 * 1000);
  const store = createMoodleTemplateStore(call);
  const assets = createMoodleAssetStore(call);
  const environment = { storage: 'moodle' as const, assetBase: page.assetBase.replace(/\/+$/, ''), exit: page.exit };
  createRoot(mount).render(
    <StrictMode>
      <HashRouter>
        <EmailStudio store={store} assets={assets} environment={environment} />
      </HashRouter>
    </StrictMode>,
  );
}
