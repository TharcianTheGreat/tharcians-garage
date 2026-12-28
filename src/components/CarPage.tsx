import { useEffect, useRef, useState } from 'react';
import type { Car } from '../types';
import { CONDITION_LABEL, formatDate, formatPrice, litBy, RARITY_LABEL } from '../lib/labels';
import { editHref, leaveTo, listHref } from '../lib/useRoute';
import { CarDrawing } from './CarDrawing';
import { ConfirmDialog } from './ConfirmDialog';
import { StoredPhoto } from './StoredPhoto';

export function CarPage({ car, onDelete, onBought }: { car: Car; onDelete: (car: Car) => Promise<void>; onBought: (car: Car) => Promise<void> }) {
  const [shown, setShown] = useState(0);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState('');
  const [moving, setMoving] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [car.id]);

  const all: [string, string][] = [
    ['Autómárka', car.brand],
    ['Évjárat', car.year ? String(car.year) : ''],
    ['Sorozat', car.series],
    ['Sorszám', car.series_no],
    ['Gyári kód', car.code],
    ['Szín', car.color],
    ['Ritkaság', RARITY_LABEL[car.rarity]],
    // The rest is only known of an owned car.
    ...(car.wanted ? [] : ([
    ['Állapot', car.condition ? CONDITION_LABEL[car.condition] : ''],
    ['Darabszám', `${car.quantity} db`],
    ['Hol van', car.location],
    ['Vétel ideje', car.bought_on ? formatDate(car.bought_on) : ''],
    [car.quantity > 1 ? 'Ár darabonként' : 'Ár', car.price !== null ? formatPrice(car.price) : ''],
    ] satisfies [string, string][])),
  ];
  const known = all.filter(([, value]) => value);
  const missing = all.filter(([, value]) => !value).map(([label]) => label.toLocaleLowerCase('hu'));

  const remove = async () => {
    setAsking(false);
    setProblem('');
    try {
      await onDelete(car);
    } catch {
      setProblem('Nem sikerült törölni az autót. Próbáld újra.');
      return;
    }
    leaveTo(listHref(car.wanted));
  };

  const bought = async () => {
    setMoving(true);
    setProblem('');
    try {
      await onBought(car);
    } catch {
      setProblem('Nem sikerült áttenni a garázsba. Próbáld újra.');
    }
    setMoving(false);
  };

  return (
    <main className="page">
      <a className="back" href={listHref(car.wanted)}>← {car.wanted ? 'Vissza a kívánságlistához' : 'Vissza a garázsba'}</a>
      <article className="car">
        {car.photos.length === 0 ? (
          <div className="car-picture lit" style={litBy(car.color)}><CarDrawing color={car.color} /></div>
        ) : (
          <div>
            <div className="car-photo lit" style={litBy(car.color)}>
              <StoredPhoto id={car.photos[shown]} size="full" alt={`${car.name}, ${shown + 1}. kép`} color={car.color} />
            </div>
            {car.photos.length > 1 && (
              <div className="strip">
                {car.photos.map((id, i) => (
                  <button key={id} type="button" className="lit" style={litBy(car.color)} aria-label={`${i + 1}. kép`} aria-pressed={i === shown} onClick={() => setShown(i)}>
                    <StoredPhoto id={id} size="thumb" alt="" color={car.color} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div>
          <h1 ref={title} tabIndex={-1}>{car.name}</h1>
          <dl>
            {known.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          {car.note && <p className="note">{car.note}</p>}
          {missing.length > 0 && <p className="missing">Még nincs megadva: {missing.join(', ')}.</p>}
          {problem && <p className="error" role="alert">{problem}</p>}
          <div className="actions">
            {car.wanted && <button type="button" disabled={moving} onClick={bought}>Megvettem, mehet a garázsba</button>}
            <a className={car.wanted ? 'button quiet' : 'button'} href={editHref(car.id)}>Szerkesztés</a>
            <button type="button" className="quiet" onClick={() => setAsking(true)}>Törlés</button>
          </div>
        </div>
      </article>
      {asking && (
        <ConfirmDialog
          title={`Törlöd ezt: ${car.name}?`} text="Az autó minden adata elvész, és nem lehet visszahozni."
          confirm="Törlöm" cancel="Mégsem" onCancel={() => setAsking(false)} onConfirm={remove}
        />
      )}
    </main>
  );
}
