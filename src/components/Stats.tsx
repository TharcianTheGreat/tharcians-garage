import type { Car } from '../types';
import { formatPrice, RARITY_LABEL } from '../lib/labels';

interface Row {
  label: string;
  models: number;
  pieces: number;
  spent: number;
}

const spentOn = (c: Car) => (c.price ?? 0) * c.quantity;

/** Adds the cars up by a label of theirs. */
function groupBy(cars: Car[], label: (c: Car) => string): Row[] {
  const rows = new Map<string, Row>();
  for (const c of cars) {
    const key = label(c);
    const row = rows.get(key) ?? { label: key, models: 0, pieces: 0, spent: 0 };
    row.models++;
    row.pieces += c.quantity;
    row.spent += spentOn(c);
    rows.set(key, row);
  }
  return [...rows.values()];
}

function Table({ title, first, rows }: { title: string; first: string; rows: Row[] }) {
  return (
    <section>
      <h2>{title}</h2>
      <table>
        <thead><tr><th scope="col">{first}</th><th scope="col">Modell</th><th scope="col">Autó</th><th scope="col">Költés</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}><th scope="row">{r.label}</th><td>{r.models}</td><td>{r.pieces}</td><td>{r.spent ? formatPrice(r.spent) : '–'}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const UNKNOWN = 'Nincs megadva';
const unknownLast = (a: Row, b: Row) => Number(a.label === UNKNOWN) - Number(b.label === UNKNOWN);

/** Sums over the owned cars (the wish list is not counted). */
export function Stats({ cars }: { cars: Car[] }) {
  const pieces = cars.reduce((n, c) => n + c.quantity, 0);
  const priced = cars.filter((c) => c.price !== null);
  const spent = cars.reduce((n, c) => n + spentOn(c), 0);
  const bySeries = groupBy(cars, (c) => c.series || UNKNOWN).sort((a, b) => unknownLast(a, b) || b.pieces - a.pieces || a.label.localeCompare(b.label, 'hu'));
  const byYear = groupBy(cars, (c) => String(c.year ?? UNKNOWN)).sort((a, b) => unknownLast(a, b) || b.label.localeCompare(a.label));
  const byRarity = groupBy(cars, (c) => RARITY_LABEL[c.rarity]).sort((a, b) => b.pieces - a.pieces);

  return (
    <main className="page">
      <h1>Statisztika</h1>
      {cars.length === 0 ? <p className="hint">Ha már van autó a garázsban, itt látod az összesítést.</p> : (
        <>
          <dl className="totals">
            <div><dt>Modell</dt><dd>{cars.length}</dd></div>
            <div><dt>Autó összesen</dt><dd>{pieces}</dd></div>
            <div><dt>Költés összesen</dt><dd>{formatPrice(spent)}</dd></div>
          </dl>
          {priced.length < cars.length && (
            <p className="missing">{cars.length - priced.length} modellnél nincs megadva az ár, azok a költésben nem szerepelnek.</p>
          )}
          <div className="tables">
            <Table title="Sorozatok" first="Sorozat" rows={bySeries} />
            <div>
              <Table title="Évjáratok" first="Évjárat" rows={byYear} />
              <Table title="Ritkaság" first="Ritkaság" rows={byRarity} />
            </div>
          </div>
        </>
      )}
    </main>
  );
}
