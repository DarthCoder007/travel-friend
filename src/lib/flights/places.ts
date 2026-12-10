import type { Airport, Place } from './types';

export const AIRPORTS: Record<string, Airport> = Object.fromEntries(
  (
    [
      // Türkiye (UTC+3)
      ['IST', 'İstanbul Havalimanı', 'İstanbul', 'Türkiye', 41.26, 28.74, 3],
      ['SAW', 'Sabiha Gökçen', 'İstanbul', 'Türkiye', 40.9, 29.31, 3],
      ['ESB', 'Esenboğa', 'Ankara', 'Türkiye', 40.13, 32.99, 3],
      ['ADB', 'Adnan Menderes', 'İzmir', 'Türkiye', 38.29, 27.16, 3],
      ['AYT', 'Antalya Havalimanı', 'Antalya', 'Türkiye', 36.9, 30.8, 3],
      ['NAV', 'Kapadokya (Nevşehir)', 'Nevşehir', 'Türkiye', 38.77, 34.53, 3],
      ['ASR', 'Erkilet (Kayseri)', 'Kayseri', 'Türkiye', 38.77, 35.5, 3],
      ['BJV', 'Milas-Bodrum', 'Bodrum', 'Türkiye', 37.25, 27.66, 3],
      ['DLM', 'Dalaman', 'Dalaman', 'Türkiye', 36.71, 28.79, 3],
      ['TZX', 'Trabzon Havalimanı', 'Trabzon', 'Türkiye', 40.99, 39.79, 3],
      ['MQM', 'Mardin Havalimanı', 'Mardin', 'Türkiye', 37.22, 40.64, 3],
      ['GZT', 'Gaziantep Havalimanı', 'Gaziantep', 'Türkiye', 36.95, 37.48, 3],
      // Yakın yurt dışı
      ['TBS', 'Tiflis Uluslararası', 'Tiflis', 'Gürcistan', 41.67, 44.95, 4],
      ['BUS', 'Batum Havalimanı', 'Batum', 'Gürcistan', 41.6, 41.6, 4],
      ['GYD', 'Haydar Aliyev', 'Bakü', 'Azerbaycan', 40.47, 50.05, 4],
      ['BEG', 'Nikola Tesla', 'Belgrad', 'Sırbistan', 44.82, 20.31, 1],
      ['SJJ', 'Saraybosna Uluslararası', 'Saraybosna', 'Bosna-Hersek', 43.82, 18.33, 1],
      // Avrupa
      ['ATH', 'Eleftherios Venizelos', 'Atina', 'Yunanistan', 37.94, 23.94, 2],
      ['BUD', 'Ferenc Liszt', 'Budapeşte', 'Macaristan', 47.44, 19.26, 1],
      ['FCO', 'Fiumicino', 'Roma', 'İtalya', 41.8, 12.25, 1],
      ['VIE', 'Viyana Uluslararası', 'Viyana', 'Avusturya', 48.11, 16.57, 1],
      ['PRG', 'Václav Havel', 'Prag', 'Çekya', 50.1, 14.26, 1],
      ['BER', 'Brandenburg', 'Berlin', 'Almanya', 52.36, 13.5, 1],
      ['AMS', 'Schiphol', 'Amsterdam', 'Hollanda', 52.31, 4.76, 1],
      ['CDG', 'Charles de Gaulle', 'Paris', 'Fransa', 49.01, 2.55, 1],
      ['BCN', 'El Prat', 'Barselona', 'İspanya', 41.3, 2.08, 1],
      ['LIS', 'Humberto Delgado', 'Lizbon', 'Portekiz', 38.78, -9.13, 0],
      ['LHR', 'Heathrow', 'Londra', 'Birleşik Krallık', 51.47, -0.45, 0],
      // Uzak
      ['DXB', 'Dubai Uluslararası', 'Dubai', 'BAE', 25.25, 55.36, 4],
      ['BKK', 'Suvarnabhumi', 'Bangkok', 'Tayland', 13.69, 100.75, 7],
      ['HND', 'Haneda', 'Tokyo', 'Japonya', 35.55, 139.78, 9],
      ['JFK', 'John F. Kennedy', 'New York', 'ABD', 40.64, -73.78, -5],
    ] as const
  ).map(([code, name, city, country, lat, lon, tz]) => [code, { code, name, city, country, lat, lon, tz }]),
);

function airportPlace(code: string, extra: Partial<Place> & Pick<Place, 'scope'>): Place {
  const a = AIRPORTS[code];
  return { id: code, label: a.city, city: a.city, country: a.country, airports: [code], ...extra };
}

export const PLACES: readonly Place[] = [
  {
    id: 'ISTANBUL',
    label: 'İstanbul (Tümü)',
    city: 'İstanbul',
    country: 'Türkiye',
    airports: ['IST', 'SAW'],
    scope: 'domestic',
    aliases: ['istanbul', 'ist', 'saw'],
    popular: true,
  },
  airportPlace('IST', { label: 'İstanbul Havalimanı', scope: 'domestic' }),
  airportPlace('SAW', { label: 'İstanbul Sabiha Gökçen', scope: 'domestic' }),
  airportPlace('ESB', { scope: 'domestic' }),
  airportPlace('ADB', { scope: 'domestic' }),
  // /planla destinations
  airportPlace('AYT', { scope: 'domestic', destinationId: 'antalya', popular: true }),
  {
    id: 'CAPPADOCIA',
    label: 'Kapadokya',
    city: 'Kapadokya',
    country: 'Türkiye',
    airports: ['NAV', 'ASR'],
    scope: 'domestic',
    destinationId: 'kapadokya',
    aliases: ['nevşehir', 'kayseri', 'göreme', 'cappadocia'],
    popular: true,
  },
  airportPlace('BJV', { scope: 'domestic', destinationId: 'bodrum', popular: true }),
  airportPlace('TZX', { scope: 'domestic', destinationId: 'trabzon', aliases: ['uzungöl', 'karadeniz'], popular: true }),
  airportPlace('MQM', { scope: 'domestic', destinationId: 'mardin', popular: true }),
  airportPlace('TBS', { scope: 'nearby', destinationId: 'tiflis', aliases: ['tbilisi'], popular: true }),
  airportPlace('BEG', { scope: 'nearby', destinationId: 'belgrad', aliases: ['belgrade', 'beograd'], popular: true }),
  airportPlace('SJJ', { scope: 'nearby', destinationId: 'saraybosna', aliases: ['sarajevo', 'mostar'], popular: true }),
  airportPlace('GYD', { scope: 'nearby', destinationId: 'baku', aliases: ['baku'], popular: true }),
  airportPlace('ATH', { scope: 'europe', destinationId: 'atina', aliases: ['athens'], popular: true }),
  airportPlace('BUD', { scope: 'europe', destinationId: 'budapeste', aliases: ['budapest'], popular: true }),
  airportPlace('FCO', { scope: 'europe', destinationId: 'roma', aliases: ['rome', 'rom'], popular: true }),
  // Other popular routes
  airportPlace('DLM', { label: 'Dalaman (Fethiye)', scope: 'domestic', aliases: ['fethiye', 'göcek', 'marmaris'] }),
  airportPlace('GZT', { scope: 'domestic', aliases: ['antep'] }),
  airportPlace('BUS', { scope: 'nearby', aliases: ['batumi'] }),
  airportPlace('VIE', { scope: 'europe', aliases: ['vienna', 'wien'] }),
  airportPlace('PRG', { scope: 'europe', aliases: ['prague', 'praha'] }),
  airportPlace('BER', { scope: 'europe' }),
  airportPlace('AMS', { scope: 'europe' }),
  airportPlace('CDG', { scope: 'europe', aliases: ['paris'] }),
  airportPlace('BCN', { scope: 'europe', aliases: ['barcelona'] }),
  airportPlace('LIS', { scope: 'europe', aliases: ['lisbon', 'lisboa'] }),
  airportPlace('LHR', { scope: 'europe', aliases: ['london'] }),
  airportPlace('DXB', { scope: 'longhaul' }),
  airportPlace('BKK', { scope: 'longhaul' }),
  airportPlace('HND', { scope: 'longhaul', aliases: ['japonya'] }),
  airportPlace('JFK', { scope: 'longhaul', aliases: ['nyc', 'amerika'] }),
];

const BY_ID = new Map(PLACES.map((p) => [p.id, p]));

export function findPlace(id: string | null | undefined): Place | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function placeForDestination(destinationId: string): Place | undefined {
  return PLACES.find((p) => p.destinationId === destinationId);
}

/** Case/diacritic-insensitive search over city, country, label, codes and aliases. */
export function searchPlaces(query: string, limit = 8): Place[] {
  const q = normalize(query);
  if (!q) return PLACES.filter((p) => p.popular).slice(0, limit);
  const scored = PLACES.map((p) => {
    const hay = [p.label, p.city, p.country, p.id, ...p.airports, ...(p.aliases ?? [])].map(normalize);
    const score = hay.some((h) => h === q) ? 0 : hay.some((h) => h.startsWith(q)) ? 1 : hay.some((h) => h.includes(q)) ? 2 : 9;
    return { p, score };
  })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((x) => x.p);
}

export function normalize(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

export function placeCodeLabel(p: Place): string {
  return p.airports.length > 1 ? p.airports.join(' / ') : p.airports[0];
}
