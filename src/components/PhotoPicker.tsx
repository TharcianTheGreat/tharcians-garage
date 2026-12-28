import { useId, useRef, useState, type ChangeEvent } from 'react';
import { litBy } from '../lib/labels';
import { shrinkPhoto, type ShrunkPhoto } from '../lib/shrinkPhoto';
import { MAX_PHOTOS } from '../types';
import { CarDrawing } from './CarDrawing';
import { StoredPhoto } from './StoredPhoto';

/** A photo in the form: already stored (only its id), or just picked. */
export interface FormPhoto {
  id: string;
  fresh?: ShrunkPhoto & { url: string };
}
/** Photos to be stored together with the car, by id. */
export type NewPhotos = Map<string, ShrunkPhoto>;

interface Props {
  photos: FormPhoto[];
  color: string;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onChange: (update: (photos: FormPhoto[]) => FormPhoto[]) => void;
}

export function PhotoPicker({ photos, color, busy, onBusy, onChange }: Props) {
  const [problem, setProblem] = useState('');
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const heading = useId();
  const free = MAX_PHOTOS - photos.length;

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = ''; // so the same file can be picked again
    if (!picked.length) return;
    const problems: string[] = [];
    if (picked.length > free) problems.push(`Egy autónak legfeljebb ${MAX_PHOTOS} képe lehet, ezért ${picked.length - free} kép kimaradt.`);
    setProblem('');
    onBusy(true);
    // One by one: several large photos at once could use up a phone's memory.
    for (const file of picked.slice(0, free)) {
      try {
        const small = await shrinkPhoto(file);
        onChange((list) => [...list, { id: crypto.randomUUID(), fresh: { ...small, url: URL.createObjectURL(small.full) } }]);
      } catch {
        problems.push(`Ezt a fájlt nem tudom képként megnyitni: ${file.name}. JPG vagy PNG képpel próbáld.`);
      }
    }
    setProblem(problems.join(' '));
    onBusy(false);
  };

  const drop = (photo: FormPhoto) => {
    onChange((list) => list.filter((p) => p.id !== photo.id));
    if (photo.fresh) URL.revokeObjectURL(photo.fresh.url);
    setProblem('');
  };
  const makeCover = (photo: FormPhoto) => onChange((list) => [photo, ...list.filter((p) => p.id !== photo.id)]);

  return (
    <section aria-labelledby={heading}>
      {photos.length === 0 ? (
        <div className="car-picture lit" style={litBy(color)}><CarDrawing color={color} /></div>
      ) : (
        <ul className="picked">
          {photos.map((p, i) => (
            <li key={p.id}>
              <div className="tile lit" style={litBy(color)}>
                {p.fresh ? <img className="photo" src={p.fresh.url} alt={`${i + 1}. kép`} /> : <StoredPhoto id={p.id} size="full" alt={`${i + 1}. kép`} color={color} />}
                {i === 0 && <span className="count">Borítókép</span>}
              </div>
              <div className="tile-actions">
                {i > 0 && <button type="button" className="quiet" aria-label={`${i + 1}. kép legyen a borítókép`} onClick={() => makeCover(p)}>Legyen borító</button>}
                <button type="button" className="quiet" aria-label={`${i + 1}. kép levétele`} onClick={() => drop(p)}>Levétel</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <h2 id={heading} className="photos-title">Képek <span>{photos.length} / {MAX_PHOTOS}</span></h2>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={files} type="file" accept="image/*" multiple hidden onChange={pick} />
      {free > 0 && (
        <div className="actions photo-actions">
          <button type="button" className="quiet camera" disabled={busy} onClick={() => camera.current?.click()}>Fotózás</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => files.current?.click()}>Kép kiválasztása</button>
        </div>
      )}
      <p className="hint" role="status">{busy ? 'Kép kicsinyítése…' : ''}</p>
      {problem && <p className="error" role="alert">{problem}</p>}
    </section>
  );
}
