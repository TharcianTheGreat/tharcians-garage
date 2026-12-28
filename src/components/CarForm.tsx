import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import type { Car, Condition, Rarity } from '../types';
import { COLOR_NAMES, CONDITION_LABEL, RARITY_LABEL } from '../lib/labels';
import { distinct, similarCars } from '../lib/search';
import { carHref, leaveTo, listHref, setLeaveGuard } from '../lib/useRoute';
import { ConfirmDialog } from './ConfirmDialog';
import { PhotoPicker, type FormPhoto, type NewPhotos } from './PhotoPicker';

/** What is typed in the form, still as text. */
interface Draft {
  name: string; brand: string; year: string; series: string; series_no: string; code: string; color: string;
  rarity: Rarity; condition: Condition | ''; quantity: string; location: string; bought_on: string; price: string; note: string;
}
type Errors = Partial<Record<keyof Draft, string>>;

const BLANK: Draft = {
  name: '', brand: '', year: '', series: '', series_no: '', code: '', color: '', rarity: 'normal', condition: '',
  quantity: '1', location: '', bought_on: '', price: '', note: '',
};

function toDraft(c: Car): Draft {
  return {
    name: c.name, brand: c.brand, year: c.year === null ? '' : String(c.year), series: c.series, series_no: c.series_no,
    code: c.code, color: c.color, rarity: c.rarity, condition: c.condition ?? '', quantity: String(c.quantity),
    location: c.location, bought_on: c.bought_on ?? '', price: c.price === null ? '' : String(c.price), note: c.note,
  };
}

/** A whole number within the limits; null when empty, undefined when wrong. "1 290" is fine too. */
function whole(text: string, min: number, max: number): number | null | undefined {
  const t = text.replace(/\s/g, '');
  if (!t) return null;
  const n = Number(t);
  return /^\d+$/.test(t) && n >= min && n <= max ? n : undefined;
}

function check(d: Draft): { errors: Errors; values: Omit<Car, 'id' | 'created_at' | 'photos' | 'wanted'> } {
  const errors: Errors = {};
  const maxYear = new Date().getFullYear() + 2;
  const year = whole(d.year, 1968, maxYear);
  const quantity = whole(d.quantity, 1, 999);
  const price = whole(d.price, 0, 100_000_000);
  if (!d.name.trim()) errors.name = 'Írd be az autó nevét.';
  if (year === undefined) errors.year = `Négyjegyű évszám kell, 1968 és ${maxYear} között.`;
  if (!quantity) errors.quantity = 'Egész szám kell, 1 és 999 között.';
  if (price === undefined) errors.price = 'Csak egész számot írj, például 890.';
  return {
    errors,
    values: {
      name: d.name.trim(), brand: d.brand.trim(), year: year ?? null, series: d.series.trim(), series_no: d.series_no.trim(),
      code: d.code.trim(), color: d.color.trim(), rarity: d.rarity, condition: d.condition || null, quantity: quantity ?? 1,
      location: d.location.trim(), bought_on: d.bought_on || null, price: price ?? null, note: d.note.trim(),
    },
  };
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  suggestions?: string[];
}

function Field({ label, error, suggestions, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} autoComplete="off" maxLength={120} {...input}
        list={suggestions?.length ? `${id}-list` : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
      />
      {suggestions && suggestions.length > 0 && <datalist id={`${id}-list`}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>}
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

interface Props {
  cars: Car[];
  /** The car to edit; missing for a new one. */
  car?: Car;
  /** The car is for the wish list: what only an owned car has is not asked. */
  wanted: boolean;
  /** Name to start a new car with (from an unsuccessful search). */
  startName?: string;
  onSave: (car: Car, newPhotos: NewPhotos) => Promise<void>;
}

export function CarForm({ cars, car, wanted, startName = '', onSave }: Props) {
  const [start, setStart] = useState<Draft>(() => (car ? toDraft(car) : BLANK));
  const [draft, setDraft] = useState<Draft>(() => (car ? toDraft(car) : { ...BLANK, name: startName }));
  const [photos, setPhotos] = useState<FormPhoto[]>(() => (car?.photos ?? []).map((id) => ({ id })));
  const [shrinking, setShrinking] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const ids = { rarity: useId(), condition: useId(), note: useId() };

  const home = car ? carHref(car.id) : listHref(wanted);
  const photosChanged = photos.map((p) => p.id).join() !== (car?.photos ?? []).join();
  const dirty = photosChanged || shrinking || (Object.keys(draft) as (keyof Draft)[]).some((k) => draft[k] !== start[k]);
  const similar = similarCars(cars.filter((c) => c.id !== car?.id), draft.name);

  useEffect(() => {
    // Braces matter: newer browsers return a promise from scrollTo, which React would take for a clean-up function.
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    setLeaveGuard(setLeaveTarget);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      setLeaveGuard(null);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const bind = (key: Exclude<keyof Draft, 'rarity' | 'condition'>) => ({
    name: key, value: draft[key], error: errors[key], onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });
  const known = (key: 'brand' | 'series' | 'location') => distinct(cars.map((c) => c[key]));

  const leave = (hash: string) => {
    setLeaveGuard(null);
    leaveTo(hash);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving || shrinking) return;
    const another = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'next';
    const { errors: found, values } = check(draft);
    setErrors(found);
    const firstWrong = (Object.keys(draft) as (keyof Draft)[]).find((k) => found[k]);
    if (firstWrong) {
      form.current?.querySelector<HTMLElement>(`[name="${firstWrong}"]`)?.focus();
      return;
    }
    const newPhotos: NewPhotos = new Map(photos.flatMap((p) => (p.fresh ? [[p.id, { full: p.fresh.full, thumb: p.fresh.thumb }] as const] : [])));
    const saved: Car = { ...values, wanted, photos: photos.map((p) => p.id), id: car?.id ?? crypto.randomUUID(), created_at: car?.created_at ?? new Date().toISOString() };
    setSaving(true);
    setFailure('');
    try {
      await onSave(saved, newPhotos);
    } catch (err) {
      setSaving(false);
      setFailure(`Nem sikerült menteni. ${err instanceof Error ? err.message : ''} Amit beírtál, itt maradt.`);
      return;
    }
    setSaving(false);
    if (!another) {
      leave(carHref(saved.id));
      return;
    }
    // The next car is often from the same shelf: keep what is likely to repeat.
    const next: Draft = { ...BLANK, series: draft.series, year: draft.year, location: draft.location };
    setStart(next);
    setDraft(next);
    setPhotos([]);
    photos.forEach((p) => p.fresh && URL.revokeObjectURL(p.fresh.url));
    window.scrollTo(0, 0);
    form.current?.querySelector<HTMLElement>('[name="name"]')?.focus({ preventScroll: true });
  };

  return (
    <main className="page">
      <a className="back" href={home} onClick={(e) => { if (!dirty) { e.preventDefault(); leave(home); } }}>
        ← {car ? 'Vissza az autóhoz' : wanted ? 'Vissza a kívánságlistához' : 'Vissza a garázsba'}
      </a>
      <form ref={form} className="car" onSubmit={submit} noValidate>
        <PhotoPicker photos={photos} color={draft.color} busy={shrinking} onBusy={setShrinking} onChange={setPhotos} />
        <div>
          <h1>{car ? 'Autó szerkesztése' : wanted ? 'Új kívánság' : 'Új autó'}</h1>
          <p className="hint">Csak a név kötelező, a többit később is kitöltheted.</p>
          <div className="fields">
            <div className="wide">
              <Field label="Név" required autoFocus {...bind('name')} />
              <div aria-live="polite">
                {similar.length > 0 && (
                  <p className="similar">
                    Hasonló már van: {similar.slice(0, 3).map((c) => `${c.name} (${[c.wanted ? 'a kívánságlistán' : 'a garázsban', c.year, c.color, !c.wanted && `${c.quantity} db`].filter(Boolean).join(', ')})`).join('; ')}
                    {similar.length > 3 && ` és még ${similar.length - 3}`}.
                  </p>
                )}
              </div>
            </div>
            <Field label="Autómárka" suggestions={known('brand')} {...bind('brand')} />
            <Field label="Évjárat" inputMode="numeric" {...bind('year')} />
            <Field label="Sorozat" suggestions={known('series')} {...bind('series')} />
            <Field label="Sorszám" placeholder="pl. 123/250" {...bind('series_no')} />
            <Field label="Szín" suggestions={COLOR_NAMES} {...bind('color')} />
            <Field label="Gyári kód" {...bind('code')} />
            <div className="field">
              <label htmlFor={ids.rarity}>Ritkaság</label>
              <select id={ids.rarity} value={draft.rarity} onChange={(e) => set('rarity', e.target.value as Rarity)}>
                {Object.entries(RARITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {!wanted && (
              <>
                <div className="field">
                  <label htmlFor={ids.condition}>Állapot</label>
                  <select id={ids.condition} value={draft.condition} onChange={(e) => set('condition', e.target.value as Condition | '')}>
                    <option value="">Nincs megadva</option>
                    {Object.entries(CONDITION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <Field label="Darabszám" inputMode="numeric" {...bind('quantity')} />
                <Field label="Hol van" placeholder="pl. 3. doboz" suggestions={known('location')} {...bind('location')} />
                <Field label="Vétel ideje" type="date" {...bind('bought_on')} />
                <Field label="Ár darabonként (Ft)" inputMode="numeric" {...bind('price')} />
              </>
            )}
            <div className="field wide">
              <label htmlFor={ids.note}>Megjegyzés</label>
              <textarea id={ids.note} rows={3} maxLength={2000} value={draft.note} onChange={(e) => set('note', e.target.value)} />
            </div>
          </div>
          {failure && <p className="error" role="alert">{failure}</p>}
          <div className="actions sticky">
            <button type="submit" value="save" disabled={saving || shrinking}>Mentés</button>
            {!car && <button type="submit" value="next" className="quiet" disabled={saving || shrinking}>Mentés, és jöhet a következő</button>}
          </div>
        </div>
      </form>
      {leaveTarget !== null && (
        <ConfirmDialog
          title="Elveted, amit beírtál?" text="A módosításaid még nincsenek elmentve."
          confirm="Elvetem" cancel="Folytatom a kitöltést"
          onCancel={() => setLeaveTarget(null)} onConfirm={() => leave(leaveTarget)}
        />
      )}
    </main>
  );
}
