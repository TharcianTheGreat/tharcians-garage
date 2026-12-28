import { useState } from 'react';
import type { Car } from '../types';
import { CONDITION_LABEL, litBy, RARITY_LABEL } from '../lib/labels';
import { distinct, filterCars, NO_FILTERS, type Filters } from '../lib/search';
import { carHref, NEW_CAR, NEW_WANTED } from '../lib/useRoute';
import { CarDrawing } from './CarDrawing';
import { StoredPhoto } from './StoredPhoto';

function CarCard({ car }: { car: Car }) {
  const facts = [car.brand, car.year].filter(Boolean).join(', ');
  return (
    <li>
      <a className="card" href={carHref(car.id)} id={`car-${car.id}`}>
        <span className="card-picture lit" style={litBy(car.color)}>
          {car.photos.length > 0 ? <StoredPhoto id={car.photos[0]} size="thumb" alt="" color={car.color} /> : <CarDrawing color={car.color} />}
          {car.quantity > 1 && <span className="count">{car.quantity} db</span>}
        </span>
        <span className="card-text">
          <span className="card-name">{car.name}</span>
          <span className="card-facts">{facts || 'Adatok még nincsenek'}</span>
          {car.rarity !== 'normal' && <span className={`tag tag-${car.rarity}`}>{RARITY_LABEL[car.rarity]}</span>}
        </span>
      </a>
    </li>
  );
}

interface Props {
  /** True for the wish list, false for the owned cars. */
  wanted: boolean;
  cars: Car[];
  /** The cars of the other list, to mention when a search finds nothing here. */
  others: Car[];
  filters: Filters;
  onFilters: (f: Filters) => void;
}

export function Garage({ wanted, cars, others, filters, onFilters }: Props) {
  const [showFilters, setShowFilters] = useState(false);
  const shown = filterCars(cars, filters);
  const pieces = shown.reduce((sum, c) => sum + c.quantity, 0);
  const active = [filters.series, filters.year, filters.rarity, filters.condition].filter(Boolean).length;
  const narrowed = active > 0 || filters.text.trim() !== '';
  const title = wanted ? 'Kívánságlista' : 'Garázs';
  const newHref = wanted ? NEW_WANTED : NEW_CAR;
  const elsewhere = shown.length === 0 && active === 0 ? filterCars(others, { ...NO_FILTERS, text: filters.text }) : [];
  const set = (change: Partial<Filters>) => onFilters({ ...filters, ...change });
  const clear = () => onFilters({ ...NO_FILTERS, sort: filters.sort });

  if (cars.length === 0) {
    return (
      <main className="page message">
        <h1>{title}</h1>
        <p>{wanted ? 'Ide írhatod fel, milyen autókat keresel. Ha megvan valamelyik, egy gombbal átkerül a garázsba.' : 'Még üres a garázs.'}</p>
        <a className="button" href={newHref}>{wanted ? 'Felírom az első kívánságot' : 'Felveszem az első autót'}</a>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="heading">
        <h1>{title}</h1>
        <p role="status">{narrowed ? `${shown.length} találat a ${cars.length} modellből` : wanted ? `${cars.length} keresett autó` : `${cars.length} modell, összesen ${pieces} autó`}</p>
        <a className="button" href={newHref}>{wanted ? 'Új kívánság' : 'Új autó'}</a>
      </div>

      <search className="tools">
        <input
          type="search" className="search" placeholder={wanted ? 'Keresés a kívánságlistán' : 'Megvan már? Írd be a nevét'} aria-label={wanted ? 'Keresés a kívánságlistán' : 'Keresés a garázsban'}
          autoComplete="off" enterKeyHint="search" value={filters.text} onChange={(e) => set({ text: e.target.value })}
        />
        <button type="button" className="quiet toggle" aria-expanded={showFilters} aria-controls="filters" onClick={() => setShowFilters(!showFilters)}>
          Szűrés és rendezés{active > 0 && ` (${active})`}
        </button>
        <div id="filters" className={showFilters ? 'filters open' : 'filters'}>
          <select aria-label="Sorozat" value={filters.series} onChange={(e) => set({ series: e.target.value })}>
            <option value="">Minden sorozat</option>
            {distinct([...cars.map((c) => c.series), filters.series]).map((s) => <option key={s}>{s}</option>)}
          </select>
          <select aria-label="Évjárat" value={filters.year} onChange={(e) => set({ year: e.target.value })}>
            <option value="">Minden évjárat</option>
            {distinct([...cars.map((c) => String(c.year ?? '')), filters.year]).reverse().map((y) => <option key={y}>{y}</option>)}
          </select>
          <select aria-label="Ritkaság" value={filters.rarity} onChange={(e) => set({ rarity: e.target.value as Filters['rarity'] })}>
            <option value="">Minden ritkaság</option>
            {Object.entries(RARITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {!wanted && <select aria-label="Állapot" value={filters.condition} onChange={(e) => set({ condition: e.target.value as Filters['condition'] })}>
            <option value="">Minden állapot</option>
            {Object.entries(CONDITION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>}
          <select aria-label="Rendezés" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })}>
            <option value="newest">Legutóbb felvett elöl</option>
            <option value="name">Név szerint</option>
            <option value="year">Legújabb évjárat elöl</option>
          </select>
        </div>
      </search>

      {shown.length === 0 ? (
        <div className="message nothing">
          <p>{active > 0 ? 'Ezekkel a szűrőkkel nincs találat.' : wanted ? 'Ilyen autó nincs a kívánságlistán.' : 'Ilyen autó nincs a garázsban.'}</p>
          {elsewhere.length > 0 && (
            <p>
              {wanted ? 'A garázsban viszont megvan: ' : 'A kívánságlistádon viszont rajta van: '}
              {elsewhere.slice(0, 3).map((c, i) => <span key={c.id}>{i > 0 && ', '}<a href={carHref(c.id)}>{c.name}</a></span>)}
            </p>
          )}
          <div className="actions">
            <button type="button" className="quiet" onClick={clear}>Mutasd az összeset</button>
            {active === 0 && <a className="button" href={newHref}>{wanted ? 'Felírom ezt' : 'Felveszem ezt'}: {filters.text.trim()}</a>}
          </div>
        </div>
      ) : (
        <ul className="grid">{shown.map((c) => <CarCard key={c.id} car={c} />)}</ul>
      )}
    </main>
  );
}
