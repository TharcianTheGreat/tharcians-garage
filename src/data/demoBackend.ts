import type { Car } from '../types';
import type { Backend } from './backend';
import { photoBlob, removePhotos, savePhoto } from './demoPhotos';

type Sample = Pick<Car, 'name'> & Partial<Car>;

/** Made-up samples: the numbers, codes and prices are not real catalogue data. The last one is the newest. */
const SAMPLES: Sample[] = [
  { name: 'Volkswagen Beetle', brand: 'Volkswagen', year: 2019, series: 'Bogárhátúak', series_no: '7/10', color: 'világoskék', condition: 'played', location: 'Polc' },
  { name: "'70 Dodge Charger", brand: 'Dodge', year: 2021, series: 'Izomautók', series_no: '3/10', code: 'MINTA-02', color: 'fekete', condition: 'opened', location: '1. doboz', bought_on: '2025-03-08', price: 690 },
  { name: 'Porsche 911 GT3', brand: 'Porsche', year: 2023, series: 'Versenypálya', series_no: '41/250', code: 'MINTA-03', color: 'sárga', condition: 'sealed', location: '2. doboz', bought_on: '2025-06-14', price: 790, quantity: 2 },
  { name: 'Ford Mustang GT', brand: 'Ford', year: 2022, series: 'Izomautók', series_no: '8/10', color: 'kék', condition: 'opened', location: '1. doboz', price: 690 },
  { name: 'Nissan Skyline GT-R (R34)', brand: 'Nissan', year: 2024, series: 'Japán legendák', series_no: '2/5', code: 'MINTA-05', color: 'ezüst', rarity: 'premium', condition: 'sealed', location: 'Vitrin', bought_on: '2025-11-29', price: 2990, note: 'Gumikerekes, bontatlanul marad.' },
  { name: 'Lamborghini Countach', brand: 'Lamborghini', year: 2020, series: 'Egzotikus autók', series_no: '5/10', color: 'fehér', condition: 'damaged', location: 'Polc', note: 'Letört a hátsó szárny.' },
  { name: "'67 Camaro", brand: 'Chevrolet', year: 2024, series: 'Izomautók', series_no: '123/250', code: 'MINTA-07', color: 'piros', rarity: 'sth', condition: 'sealed', location: 'Vitrin', bought_on: '2026-05-02', price: 890 },
  { name: 'Honda Civic EF', brand: 'Honda', year: 2025, series: 'Japán legendák', series_no: '88/250', color: 'zöld', rarity: 'th', condition: 'sealed', location: '2. doboz', bought_on: '2026-09-18', price: 890 },
  { name: 'Ismeretlen furgon' },
  { name: 'Mazda RX-7', brand: 'Mazda', series: 'Japán legendák', color: 'sárga', wanted: true, note: 'Csak bontatlanul.' },
  { name: 'Toyota Supra', brand: 'Toyota', year: 2026, series: 'Utcai versenyzők', series_no: '14/250', code: 'MINTA-10', color: 'narancs', condition: 'opened', location: '1. doboz', bought_on: '2026-12-20', price: 890 },
];

const EMPTY: Omit<Car, 'id' | 'name' | 'created_at'> = {
  brand: '', year: null, series: '', series_no: '', code: '', color: '', rarity: 'normal', condition: null,
  quantity: 1, location: '', bought_on: null, price: null, note: '', photos: [], wanted: false,
};

const KEY = 'tharcians-garage-demo-v1';

const samples = (): Car[] =>
  SAMPLES.map((s, i) => ({ ...EMPTY, ...s, id: `minta-${i + 1}`, created_at: new Date(Date.UTC(2026, 11, 1 + i)).toISOString() }));

/** Always read fresh, so a second open tab is not overwritten. */
function read(): Car[] {
  const saved = localStorage.getItem(KEY);
  return saved === null ? samples() : (JSON.parse(saved) as Car[]).map((c) => ({ ...EMPTY, ...c })); // EMPTY: fields added since it was saved
}
const write = (cars: Car[]) => localStorage.setItem(KEY, JSON.stringify(cars));

/** Keeps the cars in this browser only. */
export const demoBackend: Backend = {
  mode: 'demo',
  async load() {
    return read();
  },
  async insert(car) {
    write([...read(), car]);
  },
  async update(car) {
    const cars = read();
    if (!cars.some((c) => c.id === car.id)) throw new Error('Ez az autó már nincs meg, közben törölték.');
    write(cars.map((c) => (c.id === car.id ? car : c)));
  },
  async remove(id) {
    write(read().filter((c) => c.id !== id));
  },
  savePhoto,
  photoBlob,
  removePhotos,
};
