/**
 * Live flights: SerpApi "google_flights" engine → `FlightOffer`.
 * SERVER ONLY — used by src/app/api/flights/route.ts.
 *
 * Mapping notes
 * - Only THY (TK), Pegasus (PC), AJet (VF) and SunExpress (XQ) are asked for
 *   (`include_airlines`), the carriers the app compares.
 * - Google Flights returns a round trip's outbound legs first and needs one
 *   extra request per offer for the return legs. To keep quota use flat, a
 *   round trip is searched as two one-way searches (2 searches), and every
 *   outbound is paired with the cheapest return of the same airline. The
 *   price is then the sum of two one-way tickets, which for these carriers is
 *   usually what a round trip costs; it can differ slightly from a booked
 *   round-trip fare.
 * - `price` is taken as the total for all passengers in the search (what
 *   Google Flights displays when several passengers are selected).
 * - Google Flights does not say which baggage a fare includes, so services
 *   come from the airline's base fare rules and are flagged as estimated.
 */
import { CHILD_FACTOR } from '@/lib/trip/calc';
import { serpSearch, type SerpResult } from '@/lib/server/serpapi';
import { AIRLINES, AIRLINE_CODES } from '../airlines';
import { findPlace } from '../places';
import type { AirlineCode, FlightOffer, FlightQuery, Itinerary } from '../types';

type Leg = {
  departure_airport?: { id?: string; time?: string };
  arrival_airport?: { id?: string; time?: string };
  duration?: number;
  flight_number?: string;
};
type GfItinerary = {
  flights?: Leg[];
  layovers?: { duration?: number; id?: string }[];
  total_duration?: number;
  price?: number;
};

type OneWay = { airline: AirlineCode; itinerary: Itinerary; price: number };

export type LiveFlights = { ok: true; offers: FlightOffer[] } | Extract<SerpResult, { ok: false }>;

export async function searchLiveFlights(q: FlightQuery): Promise<LiveFlights> {
  const from = findPlace(q.from)!;
  const to = findPlace(q.to)!;

  const legs = [searchOneWay(from.airports, to.airports, q.departDate, q)];
  if (q.returnDate) legs.push(searchOneWay(to.airports, from.airports, q.returnDate, q));
  const [out, back] = await Promise.all(legs);
  if (!out.ok) return out;
  if (back && !back.ok) return back;

  const international = from.country !== to.country;
  const units = q.adults + q.children * CHILD_FACTOR.flight;

  const toOffer = (o: OneWay, i: OneWay | null): FlightOffer => {
    const fare = AIRLINES[o.airline].fare(international);
    const total = Math.round(o.price + (i?.price ?? 0));
    const flightNos = [...o.itinerary.segments, ...(i?.itinerary.segments ?? [])].map((s) => s.flightNo).join('-');
    return {
      id: `live-${q.departDate}-${flightNos}`,
      airline: o.airline,
      fareName: fare.name,
      services: fare.services,
      servicesEstimated: true,
      outbound: o.itinerary,
      inbound: i?.itinerary ?? null,
      pricePerAdult: Math.round(total / units),
      totalPrice: total,
      currency: 'TRY',
      seatsLeft: null,
    };
  };

  if (!back) return { ok: true, offers: out.flights.map((o) => toOffer(o, null)) };

  // Cheapest return per airline (earliest departure on a tie).
  const bestReturn = new Map<AirlineCode, OneWay>();
  for (const r of back.flights) {
    const cur = bestReturn.get(r.airline);
    if (!cur || r.price < cur.price || (r.price === cur.price && r.itinerary.departAt < cur.itinerary.departAt)) {
      bestReturn.set(r.airline, r);
    }
  }
  const offers = out.flights.flatMap((o) => {
    const r = bestReturn.get(o.airline);
    return r ? [toOffer(o, r)] : [];
  });
  return { ok: true, offers };
}

async function searchOneWay(
  fromAirports: string[],
  toAirports: string[],
  date: string,
  q: FlightQuery,
): Promise<{ ok: true; flights: OneWay[] } | Extract<SerpResult, { ok: false }>> {
  const res = await serpSearch({
    engine: 'google_flights',
    type: '2', // one way
    departure_id: fromAirports.join(','),
    arrival_id: toAirports.join(','),
    outbound_date: date,
    adults: String(q.adults),
    children: String(q.children),
    include_airlines: AIRLINE_CODES.join(','),
    currency: 'TRY',
    hl: 'tr',
    gl: 'tr',
  });
  if (!res.ok) return res;

  const all = [...asArray(res.data.best_flights), ...asArray(res.data.other_flights)] as GfItinerary[];
  const seen = new Set<string>();
  const flights: OneWay[] = [];
  for (const it of all) {
    const parsed = parseItinerary(it);
    if (!parsed) continue;
    const key = parsed.itinerary.segments.map((s) => s.flightNo).join('-');
    if (seen.has(key)) continue;
    seen.add(key);
    flights.push(parsed);
  }
  return { ok: true, flights };
}

function parseItinerary(it: GfItinerary): OneWay | null {
  const legs = it.flights ?? [];
  if (legs.length === 0 || typeof it.price !== 'number' || it.price <= 0) return null;

  const segments = [];
  for (const leg of legs) {
    const from = leg.departure_airport?.id;
    const to = leg.arrival_airport?.id;
    const departAt = toLocal(leg.departure_airport?.time);
    const arriveAt = toLocal(leg.arrival_airport?.time);
    if (!from || !to || !departAt || !arriveAt) return null;
    segments.push({
      flightNo: (leg.flight_number ?? '').replace(/\s+/g, ''),
      from,
      to,
      departAt,
      arriveAt,
      durationMin: leg.duration ?? 0,
    });
  }

  // The first leg's flight number decides the airline of the card (and the filters).
  const airline = segments[0].flightNo.slice(0, 2) as AirlineCode;
  if (!AIRLINE_CODES.includes(airline)) return null;

  const first = segments[0];
  const last = segments[segments.length - 1];
  return {
    airline,
    price: it.price,
    itinerary: {
      from: first.from,
      to: last.to,
      departAt: first.departAt,
      arriveAt: last.arriveAt,
      durationMin: it.total_duration ?? segments.reduce((sum, s) => sum + s.durationMin, 0),
      stops: segments.length - 1,
      segments,
      layovers: (it.layovers ?? []).map((l) => ({ airport: l.id ?? '', minutes: l.duration ?? 0 })),
    },
  };
}

/** "2026-12-20 07:05" → "2026-12-20T07:05" (local airport time, like the mock). */
function toLocal(t: string | undefined): string | null {
  const m = t?.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/);
  return m ? `${m[1]}T${m[2].padStart(2, '0')}:${m[3]}` : null;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
