import type { ShrunkPhoto } from '../lib/shrinkPhoto';
import type { PhotoSize } from './backend';

/** The demo's photos, in the browser's own database (localStorage is too small for pictures). */
const STORE = 'photos';
let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('tharcians-garage-demo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    opening = null; // so the next attempt can succeed
    throw e;
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? req.error);
  });
}

const urls = new Map<string, Promise<string>>();

export async function savePhoto(id: string, photo: ShrunkPhoto): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(photo, id));
  } catch (e) {
    const full = e instanceof DOMException && e.name === 'QuotaExceededError';
    throw new Error(full ? 'Betelt a böngésző tárhelye.' : 'A képet nem sikerült eltárolni.');
  }
}

export function photoUrl(id: string, size: PhotoSize): Promise<string> {
  const key = `${size}/${id}`;
  let url = urls.get(key);
  if (!url) {
    url = run<ShrunkPhoto | undefined>('readonly', (s) => s.get(id)).then((p) => {
      if (!p) throw new Error('Nincs meg a kép.');
      return URL.createObjectURL(p[size]);
    });
    urls.set(key, url);
    url.catch(() => urls.delete(key));
  }
  return url;
}

export async function removePhotos(ids: string[]): Promise<void> {
  for (const id of ids) {
    await run('readwrite', (s) => s.delete(id));
    for (const size of ['full', 'thumb'] as const) {
      const key = `${size}/${id}`;
      urls.get(key)?.then(URL.revokeObjectURL, () => {});
      urls.delete(key);
    }
  }
}
