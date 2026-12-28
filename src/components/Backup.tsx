import { useRef, useState, type ChangeEvent } from 'react';
import { backend } from '../data';
import { makeBackup, readBackup, type ReadBackup } from '../lib/backupFile';
import type { Car } from '../types';
import type { NewPhotos } from './PhotoPicker';

interface Props {
  cars: Car[];
  /** Separate "last saved" notes for separate accounts. */
  account: string;
  onRestore: (car: Car, photos: NewPhotos) => Promise<void>;
}

const when = (iso: string) => new Date(iso).toLocaleString('hu-HU', { dateStyle: 'long', timeStyle: 'short' });

export function Backup({ cars, account, onRestore }: Props) {
  const lastKey = `tharcians-garage-mentve-${account}`;
  const [last, setLast] = useState(() => localStorage.getItem(lastKey));
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');
  const [problem, setProblem] = useState('');
  const [found, setFound] = useState<ReadBackup | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const have = new Set(cars.map((c) => c.id));
  const toAdd = found?.cars.filter((c) => !have.has(c.id)) ?? [];
  const start = (text: string) => {
    setBusy(text);
    setDone('');
    setProblem('');
  };

  const save = async () => {
    start('Mentés készítése…');
    try {
      const made = await makeBackup(cars, backend.photoBlob, (n, all) => setBusy(`Képek összegyűjtése: ${n} / ${all}`));
      const now = new Date();
      const url = URL.createObjectURL(made.file);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tharcians-garage-mentes-${now.toLocaleDateString('sv-SE')}.zip`; // sv-SE: 2026-12-29
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      if (made.missing) {
        setProblem(`${made.missing} képet nem sikerült letölteni, ezek nincsenek benne a mentésben. Ellenőrizd az internetet, és mentsd le újra.`);
      } else {
        localStorage.setItem(lastKey, now.toISOString());
        setLast(now.toISOString());
        setDone(`Elkészült: ${cars.length} autó és ${made.photos} kép van a fájlban.`);
      }
    } catch {
      setProblem('Nem sikerült elkészíteni a mentést. Próbáld újra.');
    }
    setBusy('');
  };

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    start('Mentés beolvasása…');
    setFound(null);
    try {
      setFound(await readBackup(file));
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy('');
  };

  const restore = async () => {
    if (!found) return;
    let n = 0;
    let lost = 0;
    start(`Visszaállítás: 0 / ${toAdd.length}`);
    try {
      for (const car of toAdd) {
        const photos = found.photosOf(car);
        lost += car.photos.length - photos.size;
        await onRestore({ ...car, photos: car.photos.filter((id) => photos.has(id)) }, photos);
        setBusy(`Visszaállítás: ${++n} / ${toAdd.length}`);
      }
      setDone(`Visszakerült ${n} autó.${lost ? ` ${lost} kép hiányzott a mentésből.` : ''}`);
      setFound(null);
    } catch (err) {
      setProblem(`${n} autó visszakerült, utána elakadt. ${err instanceof Error ? err.message : ''} Nyomd meg újra, és onnan folytatja.`);
    }
    setBusy('');
  };

  return (
    <main className="page narrow">
      <h1>Mentés</h1>
      <section>
        <h2>Mentés letöltése</h2>
        <p>Az összes autó, a kívánságlista és a képek egy ZIP-fájlban. Tedd el biztos helyre, például egy külső meghajtóra.</p>
        <p className="hint">{last ? `Utoljára mentve ezen az eszközön: ${when(last)}` : 'Ezen az eszközön még nem készült mentés.'}</p>
        <button type="button" disabled={!!busy || cars.length === 0} onClick={save}>Letöltöm a mentést</button>
      </section>
      <section>
        <h2>Visszaállítás mentésből</h2>
        <p>Csak azt teszi vissza, ami most hiányzik. A meglévő autóidhoz nem nyúl.</p>
        <input ref={input} type="file" accept=".zip,application/zip" hidden onChange={open} />
        <div className="actions"><button type="button" className="quiet" disabled={!!busy} onClick={() => input.current?.click()}>Mentésfájl kiválasztása</button></div>
        {found && (
          <div className="found">
            <p>
              {found.exportedAt && `A mentés ideje: ${when(found.exportedAt)}. `}{found.cars.length} autó van benne, ebből {toAdd.length} hiányzik most.
              {found.skipped > 0 && ` ${found.skipped} sérült bejegyzést kihagytam.`}
            </p>
            {toAdd.length > 0 && <button type="button" disabled={!!busy} onClick={restore}>Visszateszem a hiányzó {toAdd.length} autót</button>}
          </div>
        )}
      </section>
      <p role="status">{busy || done}</p>
      {problem && <p className="error" role="alert">{problem}</p>}
    </main>
  );
}
