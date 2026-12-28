import { backend } from '.';
import type { PhotoSize } from './backend';

/** Addresses of already loaded photos, so moving between pages does not download them again. */
const urls = new Map<string, Promise<string>>();

/** An address usable in <img>; fails when the photo is missing. */
export function photoUrl(id: string, size: PhotoSize): Promise<string> {
  const key = `${size}/${id}`;
  let url = urls.get(key);
  if (!url) {
    url = backend.photoBlob(id, size).then((blob) => URL.createObjectURL(blob));
    urls.set(key, url);
    url.catch(() => urls.delete(key));
  }
  return url;
}

export async function removePhotos(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await backend.removePhotos(ids);
  for (const id of ids) for (const size of ['full', 'thumb']) {
    urls.get(`${size}/${id}`)?.then(URL.revokeObjectURL, () => {});
    urls.delete(`${size}/${id}`);
  }
}
