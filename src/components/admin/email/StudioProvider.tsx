import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isUpload, UPLOAD_PREFIX } from '../../../lib/email/assets';
import { createTemplate } from '../../../lib/email/blocks';
import { createLocalTemplateStore, duplicateTemplate, TEMPLATE_STORAGE_KEY } from '../../../lib/email/store';
import type { EmailTemplate } from '../../../lib/email/types';
import { createBrowserAssetStore, prepareUpload, type UploadedAsset } from '../../../lib/email/uploads';
import { StudioContext, type Studio } from './studioContext';

interface Toast { id: number; message: string; tone: 'ok' | 'error' }

export function StudioProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => createLocalTemplateStore(window.localStorage), []);
  const assets = useMemo(() => createBrowserAssetStore(), []);
  const [ready, setReady] = useState(false);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [uploads, setUploads] = useState<UploadedAsset[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const notify = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = ++toastId.current;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), tone === 'error' ? 6000 : 2600);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([store.list(), assets.list()]).then(([savedTemplates, savedUploads]) => {
      if (!active) return;
      setTemplates(savedTemplates);
      setUploads(savedUploads);
      setReady(true);
    });
    // Keep two open tabs in step with each other.
    const sync = (event: StorageEvent) => {
      if (event.key === TEMPLATE_STORAGE_KEY) void store.list().then((next) => active && setTemplates(next));
    };
    window.addEventListener('storage', sync);
    return () => { active = false; window.removeEventListener('storage', sync); };
  }, [store, assets]);

  const uploadUrls = useMemo(() => new Map(uploads.map((asset) => [`${UPLOAD_PREFIX}${asset.id}`, asset.dataUrl])), [uploads]);

  const studio = useMemo<Studio>(() => {
    const resolveAsset = (src: string) => (isUpload(src) ? uploadUrls.get(src) ?? '' : undefined);
    const put = async (template: EmailTemplate) => {
      const saved = await store.save(template);
      setTemplates((current) => (current.some((existing) => existing.id === saved.id)
        ? current.map((existing) => (existing.id === saved.id ? saved : existing))
        : [saved, ...current]));
      return saved;
    };
    return {
      ready, templates, uploads, notify, resolveAsset,
      assetUrl: (src) => resolveAsset(src) ?? src,
      save: put,
      createBlank: () => put(createTemplate()),
      duplicate: (template) => put(duplicateTemplate(template, templates.map((existing) => existing.name))),
      remove: async (id) => {
        await store.remove(id);
        setTemplates((current) => current.filter((template) => template.id !== id));
      },
      restoreStarters: async () => {
        const next = await store.restoreStarters();
        const added = next.length - templates.length;
        setTemplates(next);
        return Math.max(0, added);
      },
      addUpload: async (file) => {
        const asset = await prepareUpload(file);
        await assets.add(asset);
        setUploads((current) => [asset, ...current]);
        return asset;
      },
      removeUpload: async (id) => {
        await assets.remove(id);
        setUploads((current) => current.filter((asset) => asset.id !== id));
      },
    };
  }, [ready, templates, uploads, uploadUrls, store, assets, notify]);

  return (
    <StudioContext.Provider value={studio}>
      {children}
      <div className="es-toasts" aria-live="polite">
        {toasts.map((toast) => <p key={toast.id} className={`es-toast es-toast--${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>{toast.message}</p>)}
      </div>
    </StudioContext.Provider>
  );
}
