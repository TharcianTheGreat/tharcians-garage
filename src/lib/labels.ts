import type { CSSProperties } from 'react';
import type { Condition, Rarity } from '../types';

export const RARITY_LABEL: Record<Rarity, string> = {
  normal: 'Normál',
  th: 'Treasure Hunt',
  sth: 'Super Treasure Hunt',
  premium: 'Prémium',
  other: 'Egyéb különlegesség',
};

export const CONDITION_LABEL: Record<Condition, string> = {
  sealed: 'Bontatlan',
  opened: 'Kibontott',
  played: 'Játszott',
  damaged: 'Sérült',
};

const PAINT: Record<string, string> = {
  piros: '#d3202e', narancs: '#f0701a', sárga: '#f5c211', zöld: '#23854a', kék: '#1f5fc4', világoskék: '#5db4e6',
  lila: '#7340a8', rózsaszín: '#ea6fa5', barna: '#7d5233', fekete: '#25282d', szürke: '#7f8890', ezüst: '#b9c1c7',
  arany: '#c69a3a', fehér: '#f8f8f5',
};

export const COLOR_NAMES = Object.keys(PAINT);

/** The drawing colour for a colour name typed by the user; neutral grey when it is not a known one. */
export function paintFor(color: string): string {
  return PAINT[color.trim().toLocaleLowerCase('hu')] ?? '#9aa5ae';
}

/** Passes the paint to the stylesheet, which lights the car's background with it. */
export function litBy(color: string): CSSProperties {
  return { '--paint': paintFor(color) } as CSSProperties;
}

export function formatPrice(price: number): string {
  return `${price.toLocaleString('hu-HU')} Ft`;
}

export function formatDate(iso: string): string {
  // Noon avoids the day shifting with the time zone.
  return new Date(`${iso}T12:00:00`).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
}
