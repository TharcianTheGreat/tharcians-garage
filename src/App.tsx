import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Backup } from './components/Backup';
import { CarForm } from './components/CarForm';
import { CarPage } from './components/CarPage';
import { Garage } from './components/Garage';
import { Login } from './components/Login';
import { backend } from './data';
import type { User } from './data/backend';
import { removePhotos } from './data/photoUrls';
import type { NewPhotos } from './components/PhotoPicker';
import { Stats } from './components/Stats';
import { NO_FILTERS, type Filters } from './lib/search';
import { BACKUP, GARAGE, STATS, useRoute, WANTED } from './lib/useRoute';
import type { Car } from './types';

/** Asks for a login first, where one is needed. */
export default function App() {
  const { auth } = backend;
  const [user, setUser] = useState<User | null | undefined>(auth ? undefined : null); // undefined: not known yet
  const [failed, setFailed] = useState(false);

  const check = useCallback(() => {
    setFailed(false);
    auth?.getUser().then(setUser, () => setFailed(true));
  }, [auth]);
  useEffect(check, [check]);
  useEffect(() => auth?.onChange((u) => {
    // The same user again (e.g. a renewed login) must not redraw the page.
    setUser((old) => (old && u && old.id === u.id ? old : u));
  }), [auth]);

  if (!auth) return <CarApp />;
  if (user) return <CarApp key={user.id} user={user} />;
  return (
    <>
      <header className="top"><span className="logo">Tharcian’s Garage</span></header>
      {failed ? (
        <main className="page message" role="alert"><p>Nincs internetkapcsolat, vagy a szerver most nem érhető el.</p><button onClick={check}>Újrapróbálom</button></main>
      ) : user === undefined ? <main className="page message"><p>Betöltés…</p></main> : <Login auth={auth} />}
    </>
  );
}

function CarApp({ user }: { user?: User }) {
  const [cars, setCars] = useState<Car[] | null>(null);
  const [failure, setFailure] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [wantedFilters, setWantedFilters] = useState<Filters>(NO_FILTERS);
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const route = useRoute();
  const lastOpen = useRef<string | null>(null);

  const load = useCallback(() => {
    setFailure('');
    backend.load().then(setCars, (e) => setFailure(e instanceof Error ? e.message : 'Ismeretlen hiba.'));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Photos first, then the car, so a saved car never points to a photo that is not there. */
  const store = async (photos: NewPhotos, saveCar: () => Promise<void>) => {
    try {
      for (const [id, photo] of photos) await backend.savePhoto(id, photo);
      await saveCar();
    } catch (e) {
      // The form still has the photos; a retry saves them again.
      await removePhotos([...photos.keys()]).catch(() => {});
      throw e;
    }
  };

  const add = async (car: Car, photos: NewPhotos) => {
    await store(photos, () => backend.insert(car));
    setCars((list) => [...(list ?? []), car]);
    // Clear the search, so the new car is visible in its list.
    (car.wanted ? setWantedFilters : setFilters)((f) => ({ ...NO_FILTERS, sort: f.sort }));
    setNotice({ text: `Elmentve: ${car.name}` });
  };
  const change = async (car: Car, photos: NewPhotos) => {
    await store(photos, () => backend.update(car));
    const dropped = cars?.find((c) => c.id === car.id)?.photos.filter((id) => !car.photos.includes(id)) ?? [];
    // The car is already saved: a leftover photo file is not worth an error message.
    await removePhotos(dropped).catch(() => {});
    setCars((list) => list?.map((c) => (c.id === car.id ? car : c)) ?? null);
    setNotice({ text: `Elmentve: ${car.name}` });
  };
  const remove = async (car: Car) => {
    await backend.remove(car.id);
    await removePhotos(car.photos).catch(() => {});
    setCars((list) => list?.filter((c) => c.id !== car.id) ?? null);
    setNotice({ text: `Törölve: ${car.name}` });
  };

  const bought = async (car: Car) => {
    // Now it is new in the garage: it goes to the front, bought today.
    const now = new Date();
    const owned: Car = { ...car, wanted: false, created_at: now.toISOString(), bought_on: now.toLocaleDateString('sv-SE') };
    await backend.update(owned);
    setCars((list) => list?.map((c) => (c.id === car.id ? owned : c)) ?? null);
    setNotice({ text: `A garázsba került: ${car.name}` });
  };
  const restore = async (car: Car, photos: NewPhotos) => {
    // New photo ids: if saving fails because the car is already back (restored on another
    // device), the clean-up must not remove the photos that car is using.
    const fresh: NewPhotos = new Map();
    const ids = car.photos.flatMap((old) => {
      const photo = photos.get(old);
      if (!photo) return [];
      const id = crypto.randomUUID();
      fresh.set(id, photo);
      return [id];
    });
    const restored = { ...car, photos: ids };
    await store(fresh, () => backend.insert(restored));
    setCars((list) => [...(list ?? []), restored]);
  };

  const openId = 'id' in route ? route.id : null;
  const car = cars?.find((c) => c.id === openId);

  useEffect(() => {
    const names = { garage: '', wanted: 'Kívánságlista', stats: 'Statisztika', backup: 'Mentés', new: 'Új autó', car: car?.name, edit: car?.name };
    const page = names[route.page];
    document.title = page ? `${page} – Tharcian's Garage` : "Tharcian's Garage";
  }, [car, route.page]);

  // Back in the garage: continue at the card that was opened.
  useLayoutEffect(() => {
    if (openId) {
      lastOpen.current = openId;
    } else if (route.page !== 'new') {
      const card = lastOpen.current && document.getElementById(`car-${lastOpen.current}`);
      lastOpen.current = null;
      if (card) {
        card.scrollIntoView({ block: 'center' });
        card.focus({ preventScroll: true });
      } else {
        window.scrollTo(0, 0);
      }
    }
  }, [openId, route.page]);

  const owned = cars?.filter((c) => !c.wanted) ?? [];
  const wanted = cars?.filter((c) => c.wanted) ?? [];
  const inWanted = route.page === 'wanted' || (route.page === 'new' ? route.wanted : !!car?.wanted);
  const inGarage = !inWanted && route.page !== 'stats' && route.page !== 'backup';
  let content;
  if (failure) {
    content = <main className="page message" role="alert"><p>Nem sikerült betölteni az autókat. {failure}</p><button onClick={load}>Újrapróbálom</button></main>;
  } else if (!cars) {
    content = <main className="page message"><p>Betöltés…</p></main>;
  } else if (route.page === 'new') {
    content = <CarForm key={route.wanted ? 'new-wanted' : 'new'} cars={cars} wanted={route.wanted} startName={(route.wanted ? wantedFilters : filters).text.trim()} onSave={add} />;
  } else if (route.page === 'garage') {
    content = <Garage key="garage" wanted={false} cars={owned} others={wanted} filters={filters} onFilters={setFilters} />;
  } else if (route.page === 'wanted') {
    content = <Garage key="wanted" wanted cars={wanted} others={owned} filters={wantedFilters} onFilters={setWantedFilters} />;
  } else if (route.page === 'stats') {
    content = <Stats cars={owned} />;
  } else if (route.page === 'backup') {
    content = <Backup cars={cars} account={user?.id ?? 'proba'} onRestore={restore} />;
  } else if (!car) {
    content = <main className="page message"><p>Ez az autó nincs a garázsban.</p><a className="back" href={GARAGE}>← Vissza a garázsba</a></main>;
  } else if (route.page === 'edit') {
    content = <CarForm key={car.id} cars={cars} car={car} wanted={car.wanted} onSave={change} />;
  } else {
    content = <CarPage key={car.id} car={car} onDelete={remove} onBought={bought} />;
  }

  return (
    <>
      <header className="top">
        <a className="logo" href={GARAGE}>Tharcian’s Garage</a>
        {user && (
          <span className="account">
            {user.email}
            <button type="button" className="quiet" onClick={() => backend.auth?.signOut().catch((e: Error) => setNotice({ text: `Nem sikerült kilépni. ${e.message}` }))}>Kilépés</button>
          </span>
        )}
        {backend.mode === 'demo' && <span className="demo">Próba mód: csak ebben a böngészőben ment</span>}
      </header>
      <nav aria-label="Oldalak">
        <a href={GARAGE} aria-current={inGarage ? 'page' : undefined}>Garázs</a>
        <a href={WANTED} aria-current={inWanted ? 'page' : undefined}>Kívánságlista</a>
        <a href={STATS} aria-current={route.page === 'stats' ? 'page' : undefined}>Statisztika</a>
        <a href={BACKUP} aria-current={route.page === 'backup' ? 'page' : undefined}>Mentés</a>
      </nav>
      {content}
      <div className="notice" role="status">{notice && <p>{notice.text}</p>}</div>
    </>
  );
}
