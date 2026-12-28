import type { Car, Condition, Rarity } from '../types';

export interface Filters {
  text: string;
  series: string;
  year: string;
  rarity: Rarity | '';
  condition: Condition | '';
  sort: 'newest' | 'name' | 'year';
}

export const NO_FILTERS: Filters = { text: '', series: '', year: '', rarity: '', condition: '', sort: 'newest' };

/** Lower case, without accents. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Letters and digits only: "GT-R", "gt r" and "gtr" become the same. */
const compact = (s: string) => plain(s).replace(/[^\p{L}\p{N}]/gu, '');

export function filterCars(cars: Car[], f: Filters): Car[] {
  const words = f.text.split(/\s+/).map(compact).filter(Boolean);
  const found = cars.filter((c) => {
    if (f.series && c.series !== f.series) return false;
    if (f.year && String(c.year) !== f.year) return false;
    if (f.rarity && c.rarity !== f.rarity) return false;
    if (f.condition && c.condition !== f.condition) return false;
    if (!words.length) return true;
    const text = [c.name, c.brand, c.year ?? '', c.series, c.series_no, c.code, c.color, c.location, c.note]
      .join(' ').split(/\s+/).map(compact).join(' ');
    return words.every((w) => text.includes(w));
  });
  const newest = (a: Car, b: Car) => b.created_at.localeCompare(a.created_at);
  return found.sort((a, b) => {
    if (f.sort === 'name') return a.name.localeCompare(b.name, 'hu', { numeric: true, ignorePunctuation: true }) || newest(a, b);
    if (f.sort === 'year') return (b.year ?? 0) - (a.year ?? 0) || newest(a, b);
    return newest(a, b);
  });
}

/** Cars whose name is the same as, contains, or is contained in the given one ("Camaro" and "'67 Camaro"). */
export function similarCars(cars: Car[], name: string): Car[] {
  const n = compact(name);
  if (n.length < 3) return [];
  return cars.filter((c) => {
    const other = compact(c.name);
    return other === n || other.includes(n) || (other.length >= 4 && n.includes(other));
  });
}

/** The different non-empty values, in order, for lists and suggestions. */
export function distinct(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu', { numeric: true }));
}
