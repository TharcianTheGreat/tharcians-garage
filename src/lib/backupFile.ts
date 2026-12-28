import { strFromU8, strToU8, unzip, zipSync, type Unzipped, type Zippable } from 'fflate';
import type { PhotoSize } from '../data/backend';
import { MAX_PHOTOS, type Car } from '../types';
import { CONDITION_LABEL, RARITY_LABEL } from './labels';
import type { ShrunkPhoto } from './shrinkPhoto';

/** The backup is an ordinary ZIP: the cars in one JSON file, the photos as JPEG files anyone can open. */
const FORMAT = 'tharcians-garage-mentes';
const LIST = 'autok.json';
const photoName = (id: string, size: PhotoSize) => `kepek/${size === 'thumb' ? 'kicsi/' : ''}${id}.jpg`;
const MAX_PHOTO_BYTES = 2_097_152; // what the photo store accepts

export interface MadeBackup {
  file: Blob;
  photos: number;
  /** Photos that could not be read, so they are not in the file. */
  missing: number;
}

export async function makeBackup(cars: Car[], readPhoto: (id: string, size: PhotoSize) => Promise<Blob>, onProgress: (done: number, all: number) => void): Promise<MadeBackup> {
  const files: Zippable = {
    [LIST]: strToU8(JSON.stringify({ format: FORMAT, version: 1, exported_at: new Date().toISOString(), cars }, null, 1)),
  };
  const ids = cars.flatMap((c) => c.photos);
  let next = 0;
  let done = 0;
  let missing = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      try {
        const [full, thumb] = await Promise.all([readPhoto(id, 'full'), readPhoto(id, 'thumb')]);
        // Level 0: JPEG does not get any smaller.
        files[photoName(id, 'full')] = [new Uint8Array(await full.arrayBuffer()), { level: 0 }];
        files[photoName(id, 'thumb')] = [new Uint8Array(await thumb.arrayBuffer()), { level: 0 }];
      } catch {
        missing++;
      }
      onProgress(++done, ids.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { file: new Blob([zipSync(files)], { type: 'application/zip' }), photos: ids.length - missing, missing };
}

type Row = Record<string, unknown>;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const whole = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) ? v : null);

/** A car from the file, with every field checked; null when it has no usable id or name. */
function toCar(v: unknown): Car | null {
  const r = (v && typeof v === 'object' ? v : {}) as Row;
  const name = text(r.name).trim();
  if (typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id) || !name) return null;
  return {
    id: r.id, name, brand: text(r.brand), year: whole(r.year, 1900, 2100), series: text(r.series), series_no: text(r.series_no),
    code: text(r.code), color: text(r.color),
    rarity: typeof r.rarity === 'string' && Object.keys(RARITY_LABEL).includes(r.rarity) ? (r.rarity as Car['rarity']) : 'normal',
    condition: typeof r.condition === 'string' && Object.keys(CONDITION_LABEL).includes(r.condition) ? (r.condition as Car['condition']) : null,
    quantity: whole(r.quantity, 1, 999) ?? 1, location: text(r.location), bought_on: day(r.bought_on), price: whole(r.price, 0, 100_000_000),
    note: text(r.note, 5000), wanted: r.wanted === true,
    photos: Array.isArray(r.photos) ? [...new Set(r.photos.filter((p): p is string => typeof p === 'string' && UUID.test(p)))].slice(0, MAX_PHOTOS) : [],
    created_at: typeof r.created_at === 'string' && !Number.isNaN(Date.parse(r.created_at)) ? r.created_at : new Date().toISOString(),
  };
}

export interface ReadBackup {
  exportedAt: string | null;
  cars: Car[];
  /** Broken entries that were left out. */
  skipped: number;
  photosOf(car: Car): Map<string, ShrunkPhoto>;
}

export async function readBackup(file: Blob): Promise<ReadBackup> {
  const wrong = new Error('Ez nem a Garázs mentésfájlja, vagy a fájl sérült.');
  let files: Unzipped;
  let json: Row;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    files = await new Promise<Unzipped>((resolve, reject) => {
      unzip(bytes, { filter: (f) => f.name === LIST ? f.originalSize < 50_000_000 : f.name.startsWith('kepek/') && f.originalSize <= MAX_PHOTO_BYTES },
        (err, data) => (err ? reject(err) : resolve(data)));
    });
    json = JSON.parse(strFromU8(files[LIST])) as Row;
  } catch {
    throw wrong;
  }
  if (json?.format !== FORMAT || !Array.isArray(json.cars)) throw wrong;
  const seen = new Set<string>();
  const cars = json.cars.map(toCar).filter((c): c is Car => !!c && !seen.has(c.id) && !!seen.add(c.id));
  const jpeg = (name: string) => (files[name] ? new Blob([files[name]], { type: 'image/jpeg' }) : null);
  return {
    exportedAt: typeof json.exported_at === 'string' && !Number.isNaN(Date.parse(json.exported_at)) ? json.exported_at : null,
    cars,
    skipped: json.cars.length - cars.length,
    photosOf(car) {
      return new Map(car.photos.flatMap((id) => {
        const full = jpeg(photoName(id, 'full'));
        return full ? [[id, { full, thumb: jpeg(photoName(id, 'thumb')) ?? full }] as const] : [];
      }));
    },
  };
}
