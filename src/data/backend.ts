import type { ShrunkPhoto } from '../lib/shrinkPhoto';
import type { Car } from '../types';

export type PhotoSize = keyof ShrunkPhoto;

export interface User {
  id: string;
  email: string;
}

export interface Auth {
  getUser(): Promise<User | null>;
  onChange(cb: (user: User | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Where the cars live: in this browser (demo) or in Supabase. */
export interface Backend {
  mode: 'demo' | 'supabase';
  /** Missing when no login is needed (demo). */
  auth?: Auth;
  load(): Promise<Car[]>;
  insert(car: Car): Promise<void>;
  update(car: Car): Promise<void>;
  remove(id: string): Promise<void>;
  savePhoto(id: string, photo: ShrunkPhoto): Promise<void>;
  /** An address usable in <img>; fails when the photo is missing. */
  photoUrl(id: string, size: PhotoSize): Promise<string>;
  removePhotos(ids: string[]): Promise<void>;
}
