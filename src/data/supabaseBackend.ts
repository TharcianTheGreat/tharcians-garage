import { createClient, type User as SbUser } from '@supabase/supabase-js';
import type { Car } from '../types';
import type { Backend, PhotoSize, User } from './backend';

const TABLE = 'garage_cars';
const BUCKET = 'garage';
const PAGE = 1000; // Supabase returns at most 1000 rows per request

/** Hungarian wording for the errors a user can meet. Unknown ones stay as they are. */
const MESSAGES: [RegExp, string][] = [
  [/invalid login credentials/i, 'Hibás e-mail-cím vagy jelszó.'],
  [/rate limit|too many requests/i, 'Túl sok próbálkozás rövid idő alatt. Várj egy kicsit, majd próbáld újra.'],
  [/fetch|network|load failed/i, 'Nincs internetkapcsolat, vagy a szerver most nem érhető el.'],
  [/jwt|refresh token/i, 'A belépésed lejárt. Lépj be újra.'],
  [/row-level security|permission denied/i, 'Ehhez nincs jogosultságod.'],
  [/could not find the table|does not exist|bucket not found/i, 'A garázs táblái még nincsenek létrehozva az adatbázisban.'],
];
const problem = (message: string) => new Error(MESSAGES.find(([re]) => re.test(message))?.[1] ?? message);

const toUser = (u: SbUser | null | undefined): User | null => (u ? { id: u.id, email: u.email ?? '' } : null);

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb = createClient(url, key);

  const path = async (id: string, size: PhotoSize) => {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error('A belépésed lejárt. Lépj be újra.');
    return `${data.session.user.id}/${id}/${size}.jpg`;
  };

  const urls = new Map<string, Promise<string>>();

  return {
    mode: 'supabase',
    auth: {
      async getUser() {
        const { data, error } = await sb.auth.getSession();
        if (error && !data.session && /fetch|network/i.test(error.message)) throw problem(error.message);
        return toUser(data.session?.user);
      },
      onChange(cb) {
        const { data } = sb.auth.onAuthStateChange((event, session) => {
          // Without internet a login may look missing for a while; only a real sign-out counts.
          if (session || event === 'SIGNED_OUT') cb(toUser(session?.user));
        });
        return () => data.subscription.unsubscribe();
      },
      async signIn(email, password) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw problem(error.message);
      },
      async signOut() {
        const { error } = await sb.auth.signOut({ scope: 'local' }); // the other devices stay signed in
        if (error) throw problem(error.message);
      },
    },

    async load() {
      const cars: Car[] = [];
      for (;;) {
        const { data, error } = await sb.from(TABLE)
          .select('id,name,brand,year,series,series_no,code,color,rarity,condition,quantity,location,bought_on,price,note,photos,created_at')
          .order('id').range(cars.length, cars.length + PAGE - 1);
        if (error) throw problem(error.message);
        cars.push(...(data as Car[]));
        if (data.length < PAGE) return cars;
      }
    },
    async insert(car) {
      // Upsert: if the answer to a first attempt was lost on the way, saving again is not an error.
      const { error } = await sb.from(TABLE).upsert(car);
      if (error) throw problem(error.message);
    },
    async update(car) {
      const { data, error } = await sb.from(TABLE).update(car).eq('id', car.id).select('id');
      if (error) throw problem(error.message);
      if (!data.length) throw new Error('Ez az autó már nincs meg, közben törölték.');
    },
    async remove(id) {
      const { error } = await sb.from(TABLE).delete().eq('id', id);
      if (error) throw problem(error.message);
    },

    async savePhoto(id, photo) {
      for (const size of ['full', 'thumb'] as const) {
        const { error } = await sb.storage.from(BUCKET)
          .upload(await path(id, size), photo[size], { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
        if (error) throw problem(error.message);
      }
    },
    photoUrl(id, size) {
      const key = `${size}/${id}`;
      let found = urls.get(key);
      if (!found) {
        found = path(id, size).then(async (p) => {
          const { data, error } = await sb.storage.from(BUCKET).download(p);
          if (error) throw problem(error.message);
          return URL.createObjectURL(data);
        });
        urls.set(key, found);
        found.catch(() => urls.delete(key));
      }
      return found;
    },
    async removePhotos(ids) {
      if (!ids.length) return;
      const paths = await Promise.all(ids.flatMap((id) => [path(id, 'full'), path(id, 'thumb')]));
      const { error } = await sb.storage.from(BUCKET).remove(paths);
      if (error) throw problem(error.message);
      for (const id of ids) for (const size of ['full', 'thumb']) {
        urls.get(`${size}/${id}`)?.then(URL.revokeObjectURL, () => {});
        urls.delete(`${size}/${id}`);
      }
    },
  };
}
