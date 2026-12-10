import { normalize } from '@/lib/flights/places';
import type { RouteChoice } from '@/lib/trip/types';
import type { StayCity } from './types';

/**
 * Cities with stay data. The first twelve match the /planla destinations,
 * the rest match other /ucuslar places so a custom route lines up on both pages.
 */
export const STAY_CITIES: readonly StayCity[] = [
  {
    id: 'antalya',
    name: 'Antalya',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'coastal',
    neighborhoods: ['Kaleiçi', 'Konyaaltı', 'Lara', 'Muratpaşa', 'Beldibi'],
    destinationId: 'antalya',
    flightPlaceId: 'AYT',
  },
  {
    id: 'kapadokya',
    name: 'Kapadokya',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'nature',
    neighborhoods: ['Göreme', 'Uçhisar', 'Ürgüp', 'Ortahisar', 'Avanos'],
    destinationId: 'kapadokya',
    flightPlaceId: 'CAPPADOCIA',
    specialAirbnb: 'Mağara Ev',
    aliases: ['göreme', 'nevşehir', 'ürgüp'],
  },
  {
    id: 'bodrum',
    name: 'Bodrum',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'coastal',
    neighborhoods: ['Bodrum Merkez', 'Gümbet', 'Yalıkavak', 'Türkbükü', 'Bitez'],
    destinationId: 'bodrum',
    flightPlaceId: 'BJV',
  },
  {
    id: 'trabzon',
    name: 'Trabzon & Uzungöl',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'nature',
    neighborhoods: ['Ortahisar', 'Uzungöl', 'Akçaabat', 'Boztepe', 'Maçka'],
    destinationId: 'trabzon',
    flightPlaceId: 'TZX',
    specialAirbnb: 'Dağ Evi',
    aliases: ['trabzon', 'uzungöl', 'karadeniz'],
  },
  {
    id: 'mardin',
    name: 'Mardin',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'city',
    neighborhoods: ['Eski Mardin', 'Artuklu', 'Midyat', 'Yenişehir'],
    destinationId: 'mardin',
    flightPlaceId: 'MQM',
    specialAirbnb: 'Taş Konak',
  },
  {
    id: 'tiflis',
    name: 'Tiflis',
    country: 'Gürcistan',
    scope: 'nearby',
    kind: 'city',
    neighborhoods: ['Eski Tiflis', 'Sololaki', 'Vake', 'Marjanishvili', 'Abanotubani'],
    destinationId: 'tiflis',
    flightPlaceId: 'TBS',
    aliases: ['tbilisi'],
  },
  {
    id: 'belgrad',
    name: 'Belgrad',
    country: 'Sırbistan',
    scope: 'nearby',
    kind: 'city',
    neighborhoods: ['Stari Grad', 'Dorćol', 'Savamala', 'Vračar', 'Zemun'],
    destinationId: 'belgrad',
    flightPlaceId: 'BEG',
    aliases: ['belgrade'],
  },
  {
    id: 'saraybosna',
    name: 'Saraybosna',
    country: 'Bosna-Hersek',
    scope: 'nearby',
    kind: 'city',
    neighborhoods: ['Başçarşı', 'Bistrik', 'Marijin Dvor', 'Ilidža'],
    destinationId: 'saraybosna',
    flightPlaceId: 'SJJ',
    aliases: ['sarajevo'],
  },
  {
    id: 'baku',
    name: 'Bakü',
    country: 'Azerbaycan',
    scope: 'nearby',
    kind: 'city',
    neighborhoods: ['İçerişehir', 'Sahil', 'Nizami', 'Yasamal'],
    destinationId: 'baku',
    flightPlaceId: 'GYD',
    aliases: ['baku'],
  },
  {
    id: 'atina',
    name: 'Atina',
    country: 'Yunanistan',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Plaka', 'Monastiraki', 'Koukaki', 'Kolonaki', 'Psirri'],
    destinationId: 'atina',
    flightPlaceId: 'ATH',
    aliases: ['athens'],
  },
  {
    id: 'budapeste',
    name: 'Budapeşte',
    country: 'Macaristan',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Belváros', 'Erzsébetváros', 'Terézváros', 'Buda Kalesi'],
    destinationId: 'budapeste',
    flightPlaceId: 'BUD',
    aliases: ['budapest'],
  },
  {
    id: 'roma',
    name: 'Roma',
    country: 'İtalya',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Trastevere', 'Monti', 'Centro Storico', 'Prati', 'Testaccio'],
    destinationId: 'roma',
    flightPlaceId: 'FCO',
    aliases: ['rome'],
  },
  // Other popular cities
  {
    id: 'istanbul',
    name: 'İstanbul',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'city',
    neighborhoods: ['Sultanahmet', 'Beyoğlu', 'Karaköy', 'Kadıköy', 'Beşiktaş'],
    flightPlaceId: 'ISTANBUL',
    baseNightly: 4200,
  },
  {
    id: 'izmir',
    name: 'İzmir',
    country: 'Türkiye',
    scope: 'domestic',
    kind: 'coastal',
    neighborhoods: ['Alsancak', 'Konak', 'Karşıyaka', 'Bornova'],
    flightPlaceId: 'ADB',
    baseNightly: 3200,
  },
  {
    id: 'lizbon',
    name: 'Lizbon',
    country: 'Portekiz',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Alfama', 'Baixa', 'Bairro Alto', 'Belém', 'Príncipe Real'],
    flightPlaceId: 'LIS',
    baseNightly: 5200,
    aliases: ['lisbon', 'lisboa'],
  },
  {
    id: 'barselona',
    name: 'Barselona',
    country: 'İspanya',
    scope: 'europe',
    kind: 'coastal',
    neighborhoods: ['Gòtic', 'El Born', 'Eixample', 'Gràcia', 'Barceloneta'],
    flightPlaceId: 'BCN',
    baseNightly: 6200,
    aliases: ['barcelona'],
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'Fransa',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Le Marais', 'Saint-Germain', 'Montmartre', 'Quartier Latin', 'Bastille'],
    flightPlaceId: 'CDG',
    baseNightly: 7800,
  },
  {
    id: 'amsterdam',
    name: 'Amsterdam',
    country: 'Hollanda',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Centrum', 'Jordaan', 'De Pijp', 'Oud-West'],
    flightPlaceId: 'AMS',
    baseNightly: 8200,
  },
  {
    id: 'prag',
    name: 'Prag',
    country: 'Çekya',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Staré Město', 'Malá Strana', 'Vinohrady', 'Žižkov'],
    flightPlaceId: 'PRG',
    baseNightly: 4300,
    aliases: ['prague', 'praha'],
  },
  {
    id: 'viyana',
    name: 'Viyana',
    country: 'Avusturya',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Innere Stadt', 'Leopoldstadt', 'Neubau', 'Mariahilf'],
    flightPlaceId: 'VIE',
    baseNightly: 5600,
    aliases: ['vienna', 'wien'],
  },
  {
    id: 'londra',
    name: 'Londra',
    country: 'Birleşik Krallık',
    scope: 'europe',
    kind: 'city',
    neighborhoods: ['Westminster', 'Soho', 'Shoreditch', 'Kensington', 'Camden'],
    flightPlaceId: 'LHR',
    baseNightly: 9500,
    aliases: ['london'],
  },
  {
    id: 'dubai',
    name: 'Dubai',
    country: 'BAE',
    scope: 'longhaul',
    kind: 'coastal',
    neighborhoods: ['Downtown', 'Dubai Marina', 'Deira', 'JBR'],
    flightPlaceId: 'DXB',
    baseNightly: 6500,
  },
];

const BY_ID = new Map(STAY_CITIES.map((c) => [c.id, c]));

export function findStayCity(id: string | null | undefined): StayCity | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** The stay city that matches the plan's current route, if any. */
export function stayCityForRoute(route: RouteChoice | null): StayCity | undefined {
  if (!route) return undefined;
  if (route.kind === 'preset') return STAY_CITIES.find((c) => c.destinationId === route.destinationId);
  const name = normalize(route.name);
  return STAY_CITIES.find((c) => normalize(c.name) === name || c.aliases?.some((a) => normalize(a) === name));
}

export function searchStayCities(query: string, limit = 8): StayCity[] {
  const q = normalize(query);
  if (!q) return STAY_CITIES.slice(0, limit);
  return STAY_CITIES.map((c) => {
    const hay = [c.name, c.country, ...c.neighborhoods, ...(c.aliases ?? [])].map(normalize);
    const score = hay[0] === q ? 0 : hay.some((h) => h.startsWith(q)) ? 1 : hay.some((h) => h.includes(q)) ? 2 : 9;
    return { c, score };
  })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((x) => x.c);
}
