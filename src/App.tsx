import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CarForm } from './components/CarForm';
import { CarPage } from './components/CarPage';
import { Garage } from './components/Garage';
import { Login } from './components/Login';
import { backend } from './data';
import type { User } from './data/backend';
import type { NewPhotos } from './components/PhotoPicker';
import { NO_FILTERS, type Filters } from './lib/search';
import { GARAGE, useRoute } from './lib/useRoute';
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
      await backend.removePhotos([...photos.keys()]).catch(() => {});
      throw e;
    }
  };

  const add = async (car: Car, photos: NewPhotos) => {
    await store(photos, () => backend.insert(car));
    setCars((list) => [...(list ?? []), car]);
    setFilters((f) => ({ ...NO_FILTERS, sort: f.sort })); // so the new car is visible in the garage
    setNotice({ text: `Elmentve: ${car.name}` });
  };
  const change = async (car: Car, photos: NewPhotos) => {
    await store(photos, () => backend.update(car));
    const dropped = cars?.find((c) => c.id === car.id)?.photos.filter((id) => !car.photos.includes(id)) ?? [];
    // The car is already saved: a leftover photo file is not worth an error message.
    await backend.removePhotos(dropped).catch(() => {});
    setCars((list) => list?.map((c) => (c.id === car.id ? car : c)) ?? null);
    setNotice({ text: `Elmentve: ${car.name}` });
  };
  const remove = async (car: Car) => {
    await backend.remove(car.id);
    await backend.removePhotos(car.photos).catch(() => {});
    setCars((list) => list?.filter((c) => c.id !== car.id) ?? null);
    setNotice({ text: `Törölve: ${car.name}` });
  };

  const openId = 'id' in route ? route.id : null;
  const car = cars?.find((c) => c.id === openId);

  useEffect(() => {
    const page = route.page === 'new' ? 'Új autó' : car?.name;
    document.title = page ? `${page} – Tharcian's Garage` : "Tharcian's Garage";
  }, [car, route.page]);

  // Back in the garage: continue at the card that was opened.
  useLayoutEffect(() => {
    if (openId) {
      lastOpen.current = openId;
    } else if (route.page === 'garage') {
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

  let content;
  if (failure) {
    content = <main className="page message" role="alert"><p>Nem sikerült betölteni az autókat. {failure}</p><button onClick={load}>Újrapróbálom</button></main>;
  } else if (!cars) {
    content = <main className="page message"><p>Betöltés…</p></main>;
  } else if (route.page === 'new') {
    content = <CarForm key="new" cars={cars} startName={filters.text.trim()} onSave={add} />;
  } else if (route.page === 'garage') {
    content = <Garage cars={cars} filters={filters} onFilters={setFilters} />;
  } else if (!car) {
    content = <main className="page message"><p>Ez az autó nincs a garázsban.</p><a className="back" href={GARAGE}>← Vissza a garázsba</a></main>;
  } else if (route.page === 'edit') {
    content = <CarForm key={car.id} cars={cars} car={car} onSave={change} />;
  } else {
    content = <CarPage key={car.id} car={car} onDelete={remove} />;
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
      {content}
      <div className="notice" role="status">{notice && <p>{notice.text}</p>}</div>
    </>
  );
}
