import { useSyncExternalStore } from 'react';

export type Route = { page: 'garage' | 'wanted' | 'stats' | 'backup' } | { page: 'new'; wanted: boolean } | { page: 'car' | 'edit'; id: string };

export const GARAGE = '#/';
export const WANTED = '#/kivansaglista';
export const STATS = '#/statisztika';
export const BACKUP = '#/mentes';
export const NEW_CAR = '#/uj';
export const NEW_WANTED = '#/uj-kivansag';
/** The list a car belongs to. */
export const listHref = (wanted: boolean) => (wanted ? WANTED : GARAGE);
export const carHref = (id: string) => `#/auto/${encodeURIComponent(id)}`;
export const editHref = (id: string) => `${carHref(id)}/szerkesztes`;

function parse(hash: string): Route {
  if (hash === WANTED) return { page: 'wanted' };
  if (hash === STATS) return { page: 'stats' };
  if (hash === BACKUP) return { page: 'backup' };
  if (hash === NEW_CAR || hash === NEW_WANTED) return { page: 'new', wanted: hash === NEW_WANTED };
  const m = /^#\/auto\/([^/]+)(\/szerkesztes)?$/.exec(hash);
  if (m) {
    try {
      return { page: m[2] ? 'edit' : 'car', id: decodeURIComponent(m[1]) };
    } catch {
      // A damaged link: show the garage.
    }
  }
  return { page: 'garage' };
}

let current = window.location.hash || GARAGE;
let previous: string | null = null;
let route = parse(current);
let guard: ((target: string) => void) | null = null;
const listeners = new Set<() => void>();

window.addEventListener('hashchange', () => {
  const target = window.location.hash || GARAGE;
  if (target === current) return;
  if (guard) {
    // Unsaved form: stay here and let the form ask first. This also covers the browser's Back button.
    history.pushState(null, '', current);
    previous = target;
    guard(target);
    return;
  }
  previous = current;
  current = target;
  route = parse(target);
  listeners.forEach((l) => l());
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useRoute = () => useSyncExternalStore(subscribe, () => route);

/** While set, leaving the page is stopped and `ask` receives the address the user wanted. */
export function setLeaveGuard(ask: ((target: string) => void) | null) {
  guard = ask;
}

/** Leaves a finished form or a deleted car without keeping it in the browser's history. */
export function leaveTo(hash: string) {
  if (previous === hash) history.back();
  else window.location.replace(hash);
}
