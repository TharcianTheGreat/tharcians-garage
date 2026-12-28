/** The most photos one car can have. */
export const MAX_PHOTOS = 4;

export type Rarity = 'normal' | 'th' | 'sth' | 'premium' | 'other';
export type Condition = 'sealed' | 'opened' | 'played' | 'damaged';

/** One model in the garage. Only the name is required; unknown details are empty ('' or null). */
export interface Car {
  id: string;
  name: string;
  brand: string;
  year: number | null;
  series: string;
  /** Number within the series or year, as printed on the card, e.g. "123/250". */
  series_no: string;
  /** Factory code on the packaging. */
  code: string;
  color: string;
  rarity: Rarity;
  condition: Condition | null;
  quantity: number;
  location: string;
  /** ISO date (YYYY-MM-DD). */
  bought_on: string | null;
  /** Price of one car, in forints. */
  price: number | null;
  note: string;
  /** Photo ids in order; the first one is the cover. */
  photos: string[];
  /** On the wish list: not owned yet. */
  wanted: boolean;
  created_at: string;
}
