import { UPLOAD_PREFIX } from './assets';
import { newId } from './blocks';

// Artwork added in the editor. On the website it is kept in this browser (IndexedDB), so it must be
// hosted before a real send. Inside Moodle it is saved to Moodle, which gives it a web address.
export interface UploadedAsset {
  id: string;
  name: string;
  type: string;
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  createdAt: string;
  /** Its web address, when the picture is hosted. Blocks then point straight at it. */
  url?: string;
}

export interface AssetStore {
  list(): Promise<UploadedAsset[]>;
  /** Keep a picture and return it as stored. A hosted one comes back with its web address. */
  add(asset: UploadedAsset): Promise<UploadedAsset>;
  remove(id: string): Promise<void>;
}

const DATABASE = 'ignite-email-studio';
const STORE = 'uploads';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

/** Browser storage for uploads. If the browser blocks it, uploads last until the page is closed. */
export function createBrowserAssetStore(): AssetStore {
  const memory = new Map<string, UploadedAsset>();
  let usable = typeof indexedDB !== 'undefined';
  const attempt = async <T,>(work: () => Promise<T>, fallback: () => T): Promise<T> => {
    if (!usable) return fallback();
    try { return await work(); } catch { usable = false; return fallback(); }
  };
  return {
    list: () => attempt(async () => (await run('readonly', (store) => store.getAll() as IDBRequest<UploadedAsset[]>)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), () => [...memory.values()]),
    add: (asset) => attempt(async () => { await run('readwrite', (store) => store.put(asset)); return asset; }, () => { memory.set(asset.id, asset); return asset; }),
    remove: (id) => attempt(async () => { await run('readwrite', (store) => store.delete(id)); }, () => { memory.delete(id); }),
  };
}

/** What a block stores for an uploaded picture: its web address, or upload:<id> while it only exists in this browser. */
export const uploadSrc = (asset: UploadedAsset) => asset.url ?? `${UPLOAD_PREFIX}${asset.id}`;
/** Something a browser can show for an uploaded picture. */
export const uploadPreview = (asset: UploadedAsset) => asset.url ?? asset.dataUrl;

const ACCEPTED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
export const UPLOAD_ACCEPT = ACCEPTED.join(',');
const MAX_BYTES = 12 * 1024 * 1024;
const MAX_WIDTH = 1600;

const readDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

const loadImage = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('That file could not be read as an image.'));
  image.src = url;
});

/**
 * Get a picked file ready for email: PNG, JPG and GIF are kept, WebP becomes PNG, and anything
 * wider than 1600px is scaled down. Animated GIFs are stored untouched so they keep moving.
 */
export async function prepareUpload(file: File): Promise<UploadedAsset> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Use a PNG, JPG or GIF. Email apps cannot show other kinds of image.');
  if (file.size > MAX_BYTES) throw new Error('That image is over 12 MB. Export a smaller copy and try again.');
  let dataUrl = await readDataUrl(file);
  let type = file.type;
  const image = await loadImage(dataUrl);
  let { naturalWidth: width, naturalHeight: height } = image;
  if (type !== 'image/gif' && (width > MAX_WIDTH || type === 'image/webp')) {
    const scale = Math.min(1, MAX_WIDTH / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    type = type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    dataUrl = canvas.toDataURL(type, 0.86);
    ({ width, height } = canvas);
  }
  const bytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
  return { id: newId(), name: file.name, type, dataUrl, width, height, bytes, createdAt: new Date().toISOString() };
}
