import { useMemo, useState } from 'react';
import { Check, CircleAlert, Clipboard, Download, Info, TriangleAlert } from 'lucide-react';
import { isUpload } from '../../../lib/email/assets';
import { DEFAULT_ASSET_BASE } from '../../../lib/email/brand';
import { buildSesTemplate, formatSender, SES_PLAN, slug } from '../../../lib/email/delivery';
import { MERGE_FIELDS, mergeField, type TokenMode } from '../../../lib/email/mergeFields';
import { fieldsUsed, preflight, type Check as PreflightCheck } from '../../../lib/email/preflight';
import { renderEmail, visibleBlocks } from '../../../lib/email/render';
import type { Audience, EmailTemplate, MergeValues, Recipient } from '../../../lib/email/types';
import { Dialog, Field, Segmented, Toggle } from './fields';
import { useStudio } from './studioContext';

type Format = 'html' | 'text' | 'ses';
type Fill = 'raw' | 'merge';

const LEVEL_ICON = { error: CircleAlert, warning: TriangleAlert, info: Info } as const;
const LEVEL_LABEL = { error: 'Fix before sending', warning: 'Worth a look', info: 'Good to know' } as const;

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Pre-send checks, and the finished email as HTML, plain text or an Amazon SES template. Nothing is sent. */
export function ExportDialog({ template, audience: startAudience, recipient, values, onClose, onShowBlock }: {
  template: EmailTemplate; audience: Audience; recipient: Recipient; values: MergeValues; onClose: () => void; onShowBlock: (id: string) => void;
}) {
  const studio = useStudio();
  const [audience, setAudience] = useState<Audience>(startAudience);
  const [format, setFormat] = useState<Format>('html');
  const [fill, setFill] = useState<Fill>('raw');
  const [sesUnsubscribe, setSesUnsubscribe] = useState(false);
  const [assetBase, setAssetBase] = useState<string>(DEFAULT_ASSET_BASE);
  const [embed, setEmbed] = useState(true);
  const hasUploads = useMemo(() => visibleBlocks(template, audience).some((block) => Object.values(block).some((value) => typeof value === 'string' && isUpload(value))), [template, audience]);

  const result = useMemo(() => {
    const base = assetBase.trim() || DEFAULT_ASSET_BASE;
    const resolveAsset = embed ? studio.resolveAsset : undefined;
    const file = `ignite-${slug(template.name)}-${audience}`;
    if (format === 'ses') {
      const ses = buildSesTemplate(template, audience, { assetBase: base, resolveAsset, sesUnsubscribe });
      const bytes = new TextEncoder().encode(ses.TemplateContent.Html).length;
      return { output: JSON.stringify(ses, null, 2), bytes, name: `${file}.ses-template.json`, type: 'application/json' };
    }
    const tokens: TokenMode = fill;
    const rendered = renderEmail(template, { audience, tokens, values, colorScheme: 'auto', assetBase: base, resolveAsset });
    return format === 'html'
      ? { output: rendered.html, bytes: rendered.bytes, name: `${file}.html`, type: 'text/html' }
      : { output: rendered.text, bytes: rendered.bytes, name: `${file}.txt`, type: 'text/plain' };
  }, [template, audience, format, fill, values, sesUnsubscribe, assetBase, embed, studio.resolveAsset]);

  const checks = useMemo(() => preflight(template, audience, result.bytes), [template, audience, result.bytes]);
  const used = useMemo(() => fieldsUsed(template, audience), [template, audience]);
  const errors = checks.filter((check) => check.level === 'error').length;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.output);
      studio.notify('Copied.');
    } catch {
      studio.notify('Copying was blocked by the browser. Use Download instead.', 'error');
    }
  };
  const show = (check: PreflightCheck) => { if (check.blockId) { onShowBlock(check.blockId); onClose(); } };

  return (
    <Dialog open onClose={onClose} title="Check and export" wide>
      <div className="es-export">
        <div className="es-export__side">
          <p className="es-export__off"><strong>Nothing is sent from here.</strong> Sending stays off until {SES_PLAN.provider} in {SES_PLAN.regionName} is approved. The planned sender is {formatSender(template.senderName, template.senderEmail)}.</p>

          <Field label="Version"><Segmented label="Version" value={audience} onChange={(next) => setAudience(next)} options={[{ value: 'student', label: 'Student' }, { value: 'parent', label: 'Parent' }]} /></Field>
          <Field label="Format">
            <Segmented label="Format" value={format} onChange={(next) => setFormat(next)} options={[{ value: 'html', label: 'HTML' }, { value: 'text', label: 'Plain text' }, { value: 'ses', label: 'SES template' }]} />
          </Field>
          {format === 'ses' ? (
            <>
              <p className="es-field__hint">The JSON that Amazon SES stores as an email template. Merge fields become SES variables, and each fallback becomes an {'{{#if}}'} block.</p>
              <Toggle label="Use Amazon SES’s own unsubscribe link" hint="Writes {{amazonSESUnsubscribeUrl}}, for SES subscription management." checked={sesUnsubscribe} onChange={setSesUnsubscribe} />
            </>
          ) : (
            <Field label="Merge fields" hint={fill === 'raw' ? 'Placeholders stay as written, for the sending service to fill in.' : `Filled in for ${recipient.label} (${recipient.note.toLowerCase()}), with fallbacks for anything missing.`}>
              <Segmented label="Merge fields" value={fill} onChange={(next) => setFill(next)} options={[{ value: 'raw', label: 'Keep {{placeholders}}' }, { value: 'merge', label: 'Fill with sample' }]} />
            </Field>
          )}
          <Field label="Where the pictures are hosted" hint="Ignite’s artwork is linked from this address, so it must be live there before a real send." htmlFor="es-asset-base">
            <input id="es-asset-base" className="es-input" value={assetBase} onChange={(event) => setAssetBase(event.target.value)} spellCheck={false} />
          </Field>

          {hasUploads && format !== 'text' && (
            <Toggle label="Embed uploaded pictures in the file" checked={embed} onChange={setEmbed}
              hint="Good for checking the file in a browser. Gmail and Outlook don’t show embedded pictures, and with this off they are left out." />
          )}

          <h3 className="es-export__title">Checks{errors > 0 && <span className="es-count es-count--error">{errors}</span>}</h3>
          {checks.length === 0 ? <p className="es-check es-check--ok"><Check size={16} aria-hidden="true" /><span>Nothing to fix.</span></p> : (
            <ul className="es-checks">
              {checks.map((check, index) => {
                const Icon = LEVEL_ICON[check.level];
                const body = <><Icon size={16} aria-hidden="true" /><span><span className="es-sr">{LEVEL_LABEL[check.level]}: </span>{check.message}</span></>;
                return (
                  <li key={index}>
                    {check.blockId
                      ? <button type="button" className={`es-check es-check--${check.level}`} onClick={() => show(check)} title="Show this block">{body}</button>
                      : <p className={`es-check es-check--${check.level}`}>{body}</p>}
                  </li>
                );
              })}
            </ul>
          )}
          {used.length > 0 && (
            <>
              <h3 className="es-export__title">Merge fields in this version</h3>
              <p className="es-tokens">{used.map((key) => <code key={key} title={mergeField(key)?.description}>{`{{${key}}}`}</code>)}</p>
            </>
          )}
        </div>

        <div className="es-export__main">
          <div className="es-export__bar">
            <p><strong>{result.name}</strong><span>{(result.bytes / 1024).toFixed(1)} KB of HTML. Tables and inline styles only, with no scripts.</span></p>
            <button type="button" className="es-btn es-btn--ghost es-btn--sm" onClick={() => void copy()}><Clipboard size={15} aria-hidden="true" />Copy</button>
            <button type="button" className="es-btn es-btn--primary es-btn--sm" onClick={() => { download(result.name, result.output, result.type); studio.notify(`Downloaded ${result.name}.`); }}><Download size={15} aria-hidden="true" />Download</button>
          </div>
          <textarea className="es-code" readOnly spellCheck={false} aria-label={`${result.name} contents`} value={result.output} onFocus={(event) => event.target.select()} />
        </div>
      </div>
    </Dialog>
  );
}

/** Change what the sample person's details are, to try long names, a launch date, or missing information. */
export function SampleDataDialog({ recipient, overrides, used, onChange, onClose }: {
  recipient: Recipient; overrides: MergeValues; used: string[]; onChange: (overrides: MergeValues) => void; onClose: () => void;
}) {
  const row = (key: string) => {
    const field = mergeField(key);
    if (!field) return null;
    const value = overrides[key] ?? recipient.values[key] ?? '';
    return (
      <div className="es-sample__row" key={key}>
        <label htmlFor={`es-sample-${key}`}><strong>{field.label}</strong><code>{`{{${key}}}`}</code></label>
        <input id={`es-sample-${key}`} className="es-input" value={value} onChange={(event) => onChange({ ...overrides, [key]: event.target.value })}
          placeholder={field.fallback ? `Empty, so it reads “${field.fallback}”` : 'Empty'} />
      </div>
    );
  };
  const others = MERGE_FIELDS.map((field) => field.key).filter((key) => !used.includes(key));
  return (
    <Dialog open onClose={onClose} title={`Sample details for ${recipient.label}`}
      footer={(
        <div className="es-form__actions">
          <button type="button" className="es-btn es-btn--quiet" disabled={Object.keys(overrides).length === 0} onClick={() => onChange({})}>Reset to the sample</button>
          <button type="button" className="es-btn es-btn--primary" onClick={onClose}>Done</button>
        </div>
      )}>
      <div className="es-sample">
        <p className="es-field__hint">These made-up details only change the preview. Clear a box to see how the email reads when that detail is missing.</p>
        {used.length > 0 && <h3>Used in this email</h3>}
        {used.map(row)}
        {others.length > 0 && (
          <details>
            <summary>Other merge fields</summary>
            {others.map(row)}
          </details>
        )}
      </div>
    </Dialog>
  );
}
