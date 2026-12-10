/**
 * Deterministic mock flight generator.
 * The same query always yields the same flights (seeded RNG), so results
 * don't jump around between searches. Prices are anchored to the /planla
 * destination data where possible, otherwise derived from distance.
 */
import { getMockCampaigns } from '@/lib/campaigns/mockCampaigns';
import { campaignForFlight, discountedFare, discountLabel } from '@/lib/campaigns/rules';
import { isoDate } from '@/lib/dates';
import { CHILD_FACTOR } from '@/lib/trip/calc';
import { findDestination } from '@/lib/trip/destinations';
import { AIRLINE_CODES, AIRLINES, type Airline } from '../airlines';
import { AIRPORTS, findPlace } from '../places';
import type { FlightOffer, FlightQuery, Itinerary, Place, Segment } from '../types';

/* ---------------- seeded RNG ---------------- */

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

/* ---------------- geo & time ---------------- */

function distanceKm(a: string, b: string): number {
  const A = AIRPORTS[a];
  const B = AIRPORTS[b];
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(B.lat - A.lat);
  const dLon = toRad(B.lon - A.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(A.lat)) * Math.cos(toRad(B.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function blockMinutes(from: string, to: string): number {
  const raw = (distanceKm(from, to) / 780) * 60 + 30;
  return Math.max(50, Math.round(raw / 5) * 5);
}

const MIN = 60_000;

function localDateToUtc(date: string, minutes: number, tz: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) + minutes * MIN - tz * 60 * MIN;
}

function utcToLocal(utc: number, tz: number): string {
  return new Date(utc + tz * 60 * MIN).toISOString().slice(0, 16);
}

/* ---------------- pricing ---------------- */

const isIstanbul = (p: Place) => p.city === 'İstanbul';

/** Average one-way fare per adult for a city pair, before airline factors. */
function baseOneWay(origin: Place, dest: Place): number {
  const anchor = isIstanbul(origin) ? dest : isIstanbul(dest) ? origin : null;
  const destination = anchor?.destinationId ? findDestination(anchor.destinationId) : undefined;
  if (destination) return destination.prices.flightPerAdult / 2;
  const km = distanceKm(origin.airports[0], dest.airports[0]);
  return origin.country === 'Türkiye' && dest.country === 'Türkiye' ? 1100 + km * 1.2 : 2200 + km * 2.4;
}

function demandFactor(date: string, departMin: number): number {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const weekday = day === 5 || day === 0 ? 1.1 : day === 2 || day === 3 ? 0.94 : 1;
  const offPeak = departMin < 7 * 60 || departMin > 22 * 60 ? 0.9 : 1;
  const daysAhead = (Date.UTC(y, m - 1, d) - Date.now()) / (24 * 60 * MIN);
  const advance = daysAhead < 7 ? 1.3 : daysAhead < 21 ? 1.12 : daysAhead > 60 ? 0.92 : 1;
  return weekday * offPeak * advance;
}

const roundFare = (x: number) => Math.max(499, Math.round(x / 10) * 10 - 1);

/* ---------------- itineraries ---------------- */

function airportFor(airline: Airline, place: Place, rng: Rng): string {
  return airline.bases.find((b) => place.airports.includes(b)) ?? pick(rng, place.airports);
}

function departureTimes(rng: Rng, count: number): number[] {
  const times: number[] = [];
  for (let tries = 0; times.length < count && tries < 50; tries++) {
    const t = 330 + Math.floor(rng() * 217) * 5; // 05:30 – 23:30
    if (times.every((x) => Math.abs(x - t) >= 100)) times.push(t);
  }
  return times.sort((a, b) => a - b);
}

function flightNo(airline: Airline, rng: Rng): string {
  const n = airline.code === 'TK' ? 100 + Math.floor(rng() * 2800) : 1000 + Math.floor(rng() * 8000);
  return `${airline.code} ${n}`;
}

interface Leg {
  itinerary: Itinerary;
  fare: number; // per adult, one way
}

function buildLeg(
  airline: Airline,
  origin: Place,
  dest: Place,
  date: string,
  departMin: number,
  rng: Rng,
  longHaul: boolean,
): Leg | null {
  const from = airportFor(airline, origin, rng);
  const to = airportFor(airline, dest, rng);
  if (from === to) return null;

  const directPossible = airline.bases.includes(from) || airline.bases.includes(to);
  // Only connect through hubs that don't add a big detour.
  const direct = distanceKm(from, to);
  const detour = (h: string) => distanceKm(from, h) + distanceKm(h, to) - direct;
  const candidates = airline.hubs.filter((h) => h !== from && h !== to).sort((a, b) => detour(a) - detour(b));
  const sensible = candidates.filter((h) => detour(h) <= Math.max(300, direct * 0.15));
  const optionalStop = !longHaul && sensible.length > 0 && rng() < airline.stopChance;
  const hub = directPossible ? (optionalStop ? pick(rng, sensible) : null) : (sensible[0] ?? candidates[0] ?? null);
  if (!directPossible && !hub) return null;
  const withStop = hub != null;
  const path = hub ? [from, hub, to] : [from, to];

  const segments: Segment[] = [];
  const layovers: Itinerary['layovers'] = [];
  let depUtc = localDateToUtc(date, departMin, AIRPORTS[from].tz);
  const startUtc = depUtc;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dur = blockMinutes(a, b);
    const arrUtc = depUtc + dur * MIN;
    segments.push({
      flightNo: flightNo(airline, rng),
      from: a,
      to: b,
      departAt: utcToLocal(depUtc, AIRPORTS[a].tz),
      arriveAt: utcToLocal(arrUtc, AIRPORTS[b].tz),
      durationMin: dur,
    });
    if (i < path.length - 2) {
      const wait = 55 + Math.floor(rng() * 27) * 5; // 55 – 185 min
      layovers.push({ airport: b, minutes: wait });
      depUtc = arrUtc + wait * MIN;
    } else {
      depUtc = arrUtc;
    }
  }

  const itinerary: Itinerary = {
    from,
    to,
    departAt: segments[0].departAt,
    arriveAt: segments[segments.length - 1].arriveAt,
    durationMin: Math.round((depUtc - startUtc) / MIN),
    stops: path.length - 2,
    segments,
    layovers,
  };

  const noise = 0.92 + rng() * 0.2;
  const fare = baseOneWay(origin, dest) * airline.priceFactor * demandFactor(date, departMin) * (withStop ? 0.9 : 1) * noise;
  return { itinerary, fare };
}

export function generateOffers(q: FlightQuery): FlightOffer[] {
  const origin = findPlace(q.from);
  const dest = findPlace(q.to);
  if (!origin || !dest) return [];

  const international = origin.country !== dest.country;
  const routeScope = dest.scope !== 'domestic' ? dest.scope : origin.scope;
  const passengerUnits = q.adults + q.children * CHILD_FACTOR.flight;
  const offers: FlightOffer[] = [];
  const today = isoDate(new Date());
  const campaigns = getMockCampaigns();

  for (const code of AIRLINE_CODES) {
    const airline = AIRLINES[code];
    if (!airline.serves.includes(routeScope)) continue;

    const rng = rngFrom(`${q.from}|${q.to}|${q.departDate}|${q.returnDate ?? '-'}|${code}`);
    const count = routeScope === 'longhaul' ? 2 : airline.flightsPerDay;

    const outs = departureTimes(rng, count)
      .map((t) => buildLeg(airline, origin, dest, q.departDate, t, rng, routeScope === 'longhaul'))
      .filter((l): l is Leg => l !== null);
    const ins = q.returnDate
      ? departureTimes(rng, count)
          .map((t) => buildLeg(airline, dest, origin, q.returnDate!, t, rng, routeScope === 'longhaul'))
          .filter((l): l is Leg => l !== null)
      : [];
    if (q.returnDate && ins.length === 0) continue;

    const fare = airline.fare(international);
    // Active airline campaigns lower the mock fares, like a real promo would.
    const campaign = campaignForFlight(campaigns, {
      airline: code,
      from: q.from,
      to: q.to,
      routeScope,
      departDate: q.departDate,
      returnDate: q.returnDate,
      today,
    });
    outs.forEach((out, i) => {
      const back = q.returnDate ? ins[(i + 1) % ins.length] : null;
      const regular = roundFare(out.fare + (back?.fare ?? 0));
      const pricePerAdult = campaign
        ? roundFare(discountedFare(out.fare, campaign, true) + (back ? discountedFare(back.fare, campaign, false) : 0))
        : regular;
      const discounted = campaign != null && pricePerAdult < regular;
      offers.push({
        id: [code, ...out.itinerary.segments.map((s) => s.flightNo), ...(back?.itinerary.segments.map((s) => s.flightNo) ?? [])]
          .join('-')
          .replace(/\s/g, ''),
        airline: code,
        fareName: fare.name,
        services: fare.services,
        outbound: out.itinerary,
        inbound: back?.itinerary ?? null,
        pricePerAdult,
        totalPrice: Math.round(pricePerAdult * passengerUnits),
        ...(discounted && campaign
          ? {
              campaign: { id: campaign.id, title: campaign.title, label: discountLabel(campaign).big },
              totalBeforeDiscount: Math.round(regular * passengerUnits),
            }
          : {}),
        currency: 'TRY',
        seatsLeft: rng() < 0.25 ? 1 + Math.floor(rng() * 6) : null,
      });
    });
  }
  return offers;
}
