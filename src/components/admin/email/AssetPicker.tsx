import { useRef, useState, type DragEvent } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { ASSET_GROUPS, BRAND_ASSETS, brandAsset, isUpload, type AssetGroup } from '../../../lib/email/assets';
import { safeHref } from '../../../lib/email/richText';
import { UPLOAD_ACCEPT, uploadPreview, uploadSrc } from '../../../lib/email/uploads';
import { Dialog, Field } from './fields';
import { explain, useStudio } from './studioContext';

export interface PickedImage { src: string; alt: string; width?: number }
type Tab = AssetGroup | 'Uploads';

function useUpload(onDone: (image: PickedImage) => void) {
  const studio = useStudio();
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const asset = await studio.addUpload(file);
      onDone({ src: uploadSrc(asset), alt: '' });
      studio.notify(`Added ${asset.name}. Describe it in the alt text box.`);
    } catch (error) {
      studio.notify(error instanceof Error ? error.message : 'That image could not be added.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return { busy, upload };
}

/** Choose from Ignite's own artwork, upload a picture, or paste the web address of one. */
export function AssetPicker({ open, onClose, onPick, current = '' }: { open: boolean; onClose: () => void; onPick: (image: PickedImage) => void; current?: string }) {
  const studio = useStudio();
  const [tab, setTab] = useState<Tab>(() => (isUpload(current) ? 'Uploads' : brandAsset(current)?.group ?? 'Sol'));
  const [address, setAddress] = useState('');
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const choose = (image: PickedImage) => { onPick(image); onClose(); };
  const { busy, upload } = useUpload(choose);
  const drop = (event: DragEvent) => { event.preventDefault(); setOver(false); void upload(event.dataTransfer.files[0]); };
  const pasted = safeHref(address);

  return (
    <Dialog open={open} onClose={onClose} title="Choose artwork" wide
      footer={(
        <form className="es-picker__address" onSubmit={(event) => { event.preventDefault(); if (/^https?:/i.test(pasted)) choose({ src: pasted, alt: '' }); }}>
          <label htmlFor="es-picker-address">Or use a picture that is already online</label>
          <input id="es-picker-address" className="es-input" placeholder="https://…" value={address} onChange={(event) => setAddress(event.target.value)} />
          <button type="submit" className="es-btn es-btn--ghost" disabled={!/^https?:/i.test(pasted)}>Use address</button>
        </form>
      )}>
      <div className="es-picker">
        <div className="es-picker__tabs" role="tablist" aria-label="Artwork">
          {[...ASSET_GROUPS, 'Uploads' as const].map((name) => (
            <button key={name} type="button" role="tab" aria-selected={tab === name} className="es-picker__tab" onClick={() => setTab(name)}>
              {name}{name === 'Uploads' && studio.uploads.length > 0 && <span className="es-count">{studio.uploads.length}</span>}
            </button>
          ))}
        </div>
        <div className="es-picker__grid" role="tabpanel" aria-label={tab}>
          {tab === 'Uploads' ? (
            <>
              <div className={`es-drop${over ? ' is-over' : ''}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
                <Upload size={22} aria-hidden="true" />
                <p><strong>Drop a picture here</strong> or</p>
                <button type="button" className="es-btn es-btn--primary es-btn--sm" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Adding…' : 'Choose a file'}</button>
                <p className="es-drop__note">{studio.environment.storage === 'moodle'
                  ? 'PNG, JPG or GIF. Uploads are saved in Moodle and get their own web address, so they work in a real send.'
                  : 'PNG, JPG or GIF. Uploads stay in this browser, so host them online before a real send.'}</p>
                <input ref={file} type="file" accept={UPLOAD_ACCEPT} hidden onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
              </div>
              {studio.uploads.map((asset) => (
                <div key={asset.id} className="es-asset">
                  <button type="button" className="es-asset__pick" aria-pressed={current === uploadSrc(asset)} onClick={() => choose({ src: uploadSrc(asset), alt: '' })}>
                    <span className="es-asset__thumb"><img src={uploadPreview(asset)} alt="" loading="lazy" /></span>
                    <span className="es-asset__label">{asset.name}</span>
                  </button>
                  <button type="button" className="es-btn es-btn--quiet es-btn--icon es-btn--sm es-asset__remove" aria-label={`Delete ${asset.name}`} title="Delete upload"
                    onClick={() => void studio.removeUpload(asset.id).catch((error: unknown) => studio.notify(explain(error, 'That picture could not be removed.'), 'error'))}><Trash2 size={14} aria-hidden="true" /></button>
                </div>
              ))}
            </>
          ) : BRAND_ASSETS.filter((asset) => asset.group === tab).map((asset) => (
            <div key={asset.id} className="es-asset">
              <button type="button" className="es-asset__pick" aria-pressed={current === asset.src} onClick={() => choose({ src: asset.src, alt: asset.alt, width: asset.width })}>
                <span className={`es-asset__thumb${asset.group === 'Sol' || asset.group === 'Logos' ? ' es-asset__thumb--contain' : ''}`}><img src={studio.assetUrl(asset.src)} alt={asset.alt} loading="lazy" /></span>
                <span className="es-asset__label">{asset.label}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

/** The picture a block uses, with buttons to replace or upload it, and its alt text. */
export function ImageField({ label, src, alt, onChange, optional }: {
  label: string; src: string; alt: string; onChange: (patch: Partial<PickedImage>) => void; optional?: boolean;
}) {
  const studio = useStudio();
  const [picking, setPicking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { busy, upload } = useUpload(onChange);
  const known = brandAsset(src);
  const name = !src ? 'No picture' : known?.label ?? studio.uploads.find((asset) => uploadSrc(asset) === src)?.name ?? (isUpload(src) ? 'Uploaded picture' : src.split('/').pop());
  return (
    <>
      <Field label={label}>
        <div className="es-image">
          <span className="es-image__thumb">{src ? <img src={studio.assetUrl(src)} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}</span>
          <div className="es-image__meta">
            <p title={name}>{name}</p>
            <div className="es-image__actions">
              <button type="button" className="es-btn es-btn--ghost es-btn--sm" onClick={() => setPicking(true)}>{src ? 'Replace' : 'Choose'}</button>
              <button type="button" className="es-btn es-btn--quiet es-btn--sm" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Adding…' : 'Upload'}</button>
              {optional && src && <button type="button" className="es-btn es-btn--quiet es-btn--sm" onClick={() => onChange({ src: '', alt: '' })}>Remove</button>}
            </div>
          </div>
          <input ref={file} type="file" accept={UPLOAD_ACCEPT} hidden onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} />
        </div>
      </Field>
      {src && (
        <Field label="Alt text" hint="Describes the picture for people who can’t see it. Leave empty if it is only decoration.">
          <textarea className="es-input es-textarea" rows={2} aria-label={`${label} alt text`} value={alt} onChange={(event) => onChange({ alt: event.target.value })} />
        </Field>
      )}
      {picking && <AssetPicker open onClose={() => setPicking(false)} onPick={onChange} current={src} />}
    </>
  );
}
