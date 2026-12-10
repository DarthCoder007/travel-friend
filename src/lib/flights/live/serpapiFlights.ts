/**
 * Live flights: SerpApi "google_flights" engine → `FlightOffer`.
 * SERVER ONLY — used by src/app/api/flights/route.ts.
 *
 * Mapping notes
 * - Only THY (TK), Pegasus (PC), AJet (VF) and SunExpress (XQ) are asked for
 *   (`include_airlines`), the carriers the app compares.
 * - Round trips are ONE search with `type=1` + `return_date`: `price` is the
 *   airline's combined round-trip fare (verified against the live API). Google
 *   lists outbound flights first; the return flight's times need one more
 *   request per offer (`departure_token`), so they are not fetched: the offer
 *   carries `returnDate` and the return flight is picked on Google Flights.
 * - `price` is the total for all passengers (verified: 2 adults = 2 × 1 adult).
 * - Google Flights does not say which baggage a fare includes, so services
 *   come from the airline's base fare rules and are flagged as estimated.
 * - Every offer links to the same Google Flights search (`verifyUrl`).
 */
import { CHILD_FACTOR } from '@/lib/trip/calc';
import { serpSearch, type SerpResult } from '@/lib/server/serpapi';
import { AIRLINES, AIRLINE_CODES } from '../airlines';
import { googleFlightsSearchUrl } from '../flightService';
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

export type LiveFlights = { ok: true; offers: FlightOffer[] } | Extract<SerpResult, { ok: false }>;

export async function searchLiveFlights(q: FlightQuery): Promise<LiveFlights> {
  const from = findPlace(q.from)!;
  const to = findPlace(q.to)!;

  const res = await serpSearch({
    engine: 'google_flights',
    ...(q.returnDate ? { type: '1', return_date: q.returnDate } : { type: '2' }),
    departure_id: from.airports.join(','),
    arrival_id: to.airports.join(','),
    outbound_date: q.departDate,
    adults: String(q.adults),
    children: String(q.children),
    include_airlines: AIRLINE_CODES.join(','),
    currency: 'TRY',
    hl: 'tr',
    gl: 'tr',
  });
  if (!res.ok) return res;

  const meta = res.data.search_metadata as { google_flights_url?: unknown } | undefined;
  const verifyUrl = httpsUrl(meta?.google_flights_url) ?? googleFlightsSearchUrl(q);
  const international = from.country !== to.country;
  const units = q.adults + q.children * CHILD_FACTOR.flight;

  const all = [...asArray(res.data.best_flights), ...asArray(res.data.other_flights)] as GfItinerary[];
  const seen = new Set<string>();
  const offers: FlightOffer[] = [];
  for (const it of all) {
    const parsed = parseItinerary(it);
    if (!parsed) continue;
    const flightNos = parsed.itinerary.segments.map((s) => s.flightNo).join('-');
    if (seen.has(flightNos)) continue;
    seen.add(flightNos);

    const fare = AIRLINES[parsed.airline].fare(international);
    const total = Math.round(parsed.price);
    offers.push({
      id: `live-${q.departDate}-${q.returnDate ?? 'ow'}-${flightNos}`,
      airline: parsed.airline,
      fareName: fare.name,
      services: fare.services,
      servicesEstimated: true,
      outbound: parsed.itinerary,
      inbound: null,
      returnDate: q.returnDate ?? undefined,
      verifyUrl,
      pricePerAdult: Math.round(total / units),
      totalPrice: total,
      currency: 'TRY',
      seatsLeft: null,
    });
  }
  return { ok: true, offers };
}

function parseItinerary(it: GfItinerary): { airline: AirlineCode; itinerary: Itinerary; price: number } | null {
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

function httpsUrl(v: unknown): string | undefined {
  return typeof v === 'string' && v.startsWith('https://www.google.com/travel/flights') ? v : undefined;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
