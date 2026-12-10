/**
 * Deterministic mock stays.
 * Listings are fixed per city (same properties on every search); only the
 * price reacts to dates (season, weekends, how far ahead). Prices are anchored
 * to the /planla destination data, so plan estimates and listings agree.
 */
import { daysBetween } from '@/lib/dates';
import { findDestination } from '@/lib/trip/destinations';
import { findStayCity } from '../cities';
import type {
  AirbnbType,
  HotelType,
  Listing,
  StayCity,
  StayFeature,
  StayOffer,
  StayQuery,
} from '../types';

/* ---------------- seeded RNG (same approach as flights) ---------------- */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rngFrom(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = ReturnType<typeof rngFrom>;
const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const chance = (rng: Rng, p: number) => rng() < p;
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

/* ---------------- property profiles ---------------- */

interface Profile {
  priceFactor: number;
  maxGuests: number;
  maxAdults: number;
  bedrooms: number;
  adjectives: string[];
}

const AIRBNB: Record<AirbnbType, Profile> = {
  Stüdyo: { priceFactor: 0.62, maxGuests: 2, maxAdults: 2, bedrooms: 1, adjectives: ['Şirin', 'Modern', 'Kompakt', 'Merkezi'] },
  Daire: { priceFactor: 0.95, maxGuests: 4, maxAdults: 4, bedrooms: 2, adjectives: ['Aydınlık', 'Teraslı', 'Balkonlu', 'Şık', 'Manzaralı', 'Ferah'] },
  Loft: { priceFactor: 1.05, maxGuests: 3, maxAdults: 2, bedrooms: 1, adjectives: ['Endüstriyel', 'Tasarım', 'Çatı Katı'] },
  'Müstakil Ev': { priceFactor: 1.55, maxGuests: 6, maxAdults: 6, bedrooms: 3, adjectives: ['Bahçeli', 'Geniş', 'Huzurlu', 'Aile Dostu'] },
  Villa: { priceFactor: 2.6, maxGuests: 8, maxAdults: 8, bedrooms: 4, adjectives: ['Havuzlu', 'Deniz Manzaralı', 'Özel Havuzlu'] },
  Bungalov: { priceFactor: 0.8, maxGuests: 3, maxAdults: 2, bedrooms: 1, adjectives: ['Ahşap', 'Doğa İçinde', 'Bahçeli'] },
  'Dağ Evi': { priceFactor: 1.2, maxGuests: 5, maxAdults: 4, bedrooms: 2, adjectives: ['Yayla Manzaralı', 'Şömineli', 'Ahşap'] },
  'Mağara Ev': { priceFactor: 1.25, maxGuests: 4, maxAdults: 4, bedrooms: 2, adjectives: ['Vadi Manzaralı', 'Teraslı', 'Tarihi'] },
  'Taş Konak': { priceFactor: 1.35, maxGuests: 6, maxAdults: 6, bedrooms: 3, adjectives: ['Avlulu', 'Tarihi', 'Ova Manzaralı'] },
};

const HOTEL: Record<HotelType, Profile & { suffix: string }> = {
  'Butik Otel': { priceFactor: 1.15, maxGuests: 3, maxAdults: 2, bedrooms: 1, adjectives: [], suffix: 'Butik Otel' },
  '4 Yıldızlı Otel': { priceFactor: 1.0, maxGuests: 3, maxAdults: 2, bedrooms: 1, adjectives: [], suffix: 'Otel' },
  '5 Yıldızlı Otel': { priceFactor: 1.9, maxGuests: 3, maxAdults: 2, bedrooms: 1, adjectives: [], suffix: 'Hotel & Spa' },
  'Apart Otel': { priceFactor: 0.9, maxGuests: 4, maxAdults: 4, bedrooms: 1, adjectives: [], suffix: 'Suites' },
};

const NAMES_TR = ['Lavanta', 'Defne', 'Mavi Liman', 'Akasya', 'Zeytin', 'Nar Çiçeği', 'Leylak', 'Safir', 'Kervan', 'Asmalı', 'Lal', 'Pera Taş'];
const NAMES_INTL = ['Aurora', 'Atlas', 'Vista', 'Corso', 'Lumen', 'Nova', 'Orion', 'Solis', 'Terra', 'Alba', 'Verde', 'Marlow'];

export const ACCENTS = [
  'from-sky-300 to-ocean-600',
  'from-amber-200 to-coral-400',
  'from-emerald-200 to-teal-600',
  'from-rose-200 to-rose-500',
  'from-indigo-200 to-indigo-600',
  'from-orange-200 to-amber-600',
  'from-cyan-200 to-sky-600',
  'from-violet-200 to-violet-600',
];

function airbnbMix(city: StayCity): AirbnbType[] {
  const base: AirbnbType[] =
    city.kind === 'coastal'
      ? ['Daire', 'Stüdyo', 'Villa', 'Müstakil Ev', 'Daire', 'Bungalov', 'Loft']
      : city.kind === 'nature'
        ? ['Bungalov', 'Müstakil Ev', 'Daire', 'Bungalov', 'Stüdyo', 'Daire']
        : ['Daire', 'Stüdyo', 'Loft', 'Daire', 'Müstakil Ev', 'Daire', 'Stüdyo'];
  return city.specialAirbnb ? [city.specialAirbnb, ...base.slice(0, -1), city.specialAirbnb] : base;
}

const HOTEL_MIX: HotelType[] = ['Butik Otel', '4 Yıldızlı Otel', '5 Yıldızlı Otel', 'Apart Otel', 'Butik Otel', '4 Yıldızlı Otel', '5 Yıldızlı Otel'];

function cityBaseNightly(city: StayCity): number {
  const d = city.destinationId ? findDestination(city.destinationId) : undefined;
  return d?.prices.stayPerRoomNight ?? city.baseNightly ?? 3500;
}

const roundPrice = (x: number) => Math.max(400, Math.round(x / 50) * 50);

function airbnbFeatures(rng: Rng, type: AirbnbType, city: StayCity): StayFeature[] {
  const f: StayFeature[] = [];
  if (chance(rng, 0.5)) f.push('freeCancellation');
  if (chance(rng, 0.06)) f.push('breakfast');
  if (chance(rng, 0.96)) f.push('wifi');
  const pool = type === 'Villa' ? 1 : type === 'Müstakil Ev' && city.kind === 'coastal' ? 0.45 : 0.04;
  if (chance(rng, pool)) f.push('pool');
  if (type !== 'Stüdyo' || chance(rng, 0.7)) f.push('kitchen');
  const parking = ['Müstakil Ev', 'Villa', 'Bungalov', 'Dağ Evi', 'Taş Konak'].includes(type) ? 0.85 : 0.3;
  if (chance(rng, parking)) f.push('parking');
  if (chance(rng, city.kind === 'nature' ? 0.3 : 0.75)) f.push('airConditioning');
  return f;
}

function hotelFeatures(rng: Rng, type: HotelType, city: StayCity): StayFeature[] {
  const f: StayFeature[] = [];
  if (chance(rng, 0.6)) f.push('freeCancellation');
  const breakfast = { 'Butik Otel': 0.85, '4 Yıldızlı Otel': 0.65, '5 Yıldızlı Otel': 0.7, 'Apart Otel': 0.2 }[type];
  if (chance(rng, breakfast)) f.push('breakfast');
  f.push('wifi');
  const pool = {
    'Butik Otel': 0.15,
    '4 Yıldızlı Otel': city.kind === 'coastal' ? 0.7 : 0.3,
    '5 Yıldızlı Otel': 0.85,
    'Apart Otel': city.kind === 'coastal' ? 0.5 : 0.1,
  }[type];
  if (chance(rng, pool)) f.push('pool');
  if (type === 'Apart Otel') f.push('kitchen');
  if (chance(rng, 0.5)) f.push('parking');
  if (chance(rng, 0.95)) f.push('airConditioning');
  return f;
}

/** Fixed listings for a city. */
export function listingsForCity(cityId: string): Listing[] {
  const city = findStayCity(cityId);
  if (!city) return [];
  const rng = rngFrom(`stays|${city.id}`);
  const base = cityBaseNightly(city);
  const domestic = city.country === 'Türkiye';
  const listings: Listing[] = [];

  airbnbMix(city).forEach((type, i) => {
    const p = AIRBNB[type];
    const neighborhood = pick(rng, city.neighborhoods);
    const rating = Math.round(between(rng, 8.8, 9.95) * 100) / 100; // 4.40 – 4.98 ★
    const features = airbnbFeatures(rng, type, city);
    listings.push({
      id: `${city.id}-a${i}`,
      provider: 'airbnb',
      type,
      name: `${pick(rng, p.adjectives)} ${type} · ${neighborhood}`,
      cityId: city.id,
      neighborhood,
      distanceKm: Math.round(between(rng, 0.2, 4.5) * 10) / 10,
      rating,
      reviews: Math.floor(between(rng, 6, 420)),
      superhost: chance(rng, 0.35),
      features,
      maxGuests: p.maxGuests,
      maxAdults: p.maxAdults,
      bedrooms: p.bedrooms,
      baseNightly: roundPrice(base * p.priceFactor * between(rng, 0.85, 1.2) * (rating > 9.7 ? 1.08 : 1)),
      cleaningFee: roundPrice(base * between(rng, 0.25, 0.45) * Math.sqrt(p.bedrooms)),
      accent: pick(rng, ACCENTS),
    });
  });

  const names = [...(domestic ? NAMES_TR : NAMES_INTL)];
  HOTEL_MIX.forEach((type, i) => {
    const p = HOTEL[type];
    const neighborhood = pick(rng, city.neighborhoods);
    const name = names.splice(Math.floor(rng() * names.length), 1)[0];
    const special = type === 'Butik Otel' && city.specialAirbnb === 'Mağara Ev' ? 'Cave Suites' : p.suffix;
    const rating = Math.round(between(rng, type === '5 Yıldızlı Otel' ? 8.3 : 7.4, 9.6) * 10) / 10;
    const features = hotelFeatures(rng, type, city);
    listings.push({
      id: `${city.id}-h${i}`,
      provider: 'hotel',
      type,
      name: `${name} ${special}`,
      cityId: city.id,
      neighborhood,
      distanceKm: Math.round(between(rng, 0.1, 5) * 10) / 10,
      rating,
      reviews: Math.floor(between(rng, 90, 3600)),
      stars: type === '5 Yıldızlı Otel' ? 5 : type === '4 Yıldızlı Otel' ? 4 : undefined,
      features,
      maxGuests: p.maxGuests,
      maxAdults: p.maxAdults,
      bedrooms: p.bedrooms,
      baseNightly: roundPrice(
        base *
          p.priceFactor *
          between(rng, 0.85, 1.2) *
          (features.includes('breakfast') ? 1.08 : 1) *
          (features.includes('freeCancellation') ? 1.05 : 1),
      ),
      cleaningFee: 0,
      accent: pick(rng, ACCENTS),
    });
  });

  return listings;
}

/* ---------------- pricing for dates ---------------- */

function nightFactor(city: StayCity, date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const weekend = day === 5 || day === 6 ? 1.15 : 1; // Fri & Sat nights
  const summer = m >= 6 && m <= 9;
  const winter = m === 12 || m <= 2;
  const season =
    city.kind === 'coastal' ? (summer ? 1.4 : winter ? 0.75 : 1) : city.kind === 'nature' ? (summer ? 1.2 : 1) : summer ? 1.1 : 1;
  const holidays = (m === 12 && d >= 28) || (m === 1 && d <= 2) ? 1.3 : 1;
  return weekend * season * holidays;
}

function nightsOf(q: StayQuery): string[] {
  const n = daysBetween(q.checkIn, q.checkOut);
  const [y, m, d] = q.checkIn.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}

/** How many units of a listing this group needs, or null if it can't host them. */
export function unitsNeeded(l: Listing, q: StayQuery): number | null {
  const guests = q.adults + q.children;
  if (l.provider === 'airbnb') {
    return guests <= l.maxGuests && q.adults <= l.maxAdults && q.rooms <= l.bedrooms ? 1 : null;
  }
  const rooms = Math.max(q.rooms, Math.ceil(q.adults / l.maxAdults), Math.ceil(guests / l.maxGuests));
  return rooms === q.rooms ? rooms : null; // ask for more rooms instead of silently adding them
}

export function generateStayOffers(q: StayQuery): { offers: StayOffer[]; tooSmall: number } {
  const city = findStayCity(q.city);
  if (!city) return { offers: [], tooSmall: 0 };
  const nights = nightsOf(q);
  const daysAhead = daysBetween(new Date().toISOString().slice(0, 10), q.checkIn);
  const advance = daysAhead < 7 ? 1.15 : daysAhead > 60 ? 0.94 : 1;

  let tooSmall = 0;
  const offers: StayOffer[] = [];
  for (const listing of listingsForCity(city.id)) {
    const units = unitsNeeded(listing, q);
    if (units == null) {
      tooSmall++;
      continue;
    }
    const rng = rngFrom(`${listing.id}|${q.checkIn}|${q.checkOut}`);
    const noise = between(rng, 0.95, 1.06);
    const unitTotal = nights.reduce((s, n) => s + listing.baseNightly * nightFactor(city, n) * advance * noise, 0);
    const unitNightly = roundPrice(unitTotal / nights.length);
    const totalPrice = unitNightly * nights.length * units + listing.cleaningFee;
    offers.push({
      listing,
      nights: nights.length,
      units,
      unitNightly,
      nightlyTotal: Math.round(totalPrice / nights.length),
      cleaningFee: listing.cleaningFee,
      totalPrice,
      currency: 'TRY',
      left: listing.provider === 'hotel' && chance(rng, 0.25) ? 1 + Math.floor(rng() * 4) : null,
    });
  }
  return { offers, tooSmall };
}
