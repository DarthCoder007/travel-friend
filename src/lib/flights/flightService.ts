/**
 * Single entry point for flight data.
 *
 * The UI only talks to `flightService`, which calls /api/flights. The Route
 * Handler uses live prices (SerpApi → Google Flights) when SERPAPI_API_KEY
 * is set, and the sample generator otherwise. `result.source` says which.
 * To add another provider, map it to `FlightOffer` next to
 * lib/flights/live/serpapiFlights.ts and choose it in the route.
 */
import { isValidIsoDate } from '@/lib/dates';
import type { FlightSelection } from '@/lib/trip/types';
import { AIRLINES } from './airlines';
import { generateOffers } from './mock/generator';
import { findPlace } from './places';
import type { FlightOffer, FlightQuery, FlightSearchResult } from './types';

export interface FlightService {
  search(query: FlightQuery, options?: { signal?: AbortSignal }): Promise<FlightSearchResult>;
}

export class FlightQueryError extends Error {}

/** Returns a Turkish error message, or null when the query can be searched. */
export function validateQuery(q: FlightQuery): string | null {
  const from = findPlace(q.from);
  const to = findPlace(q.to);
  if (!from) return 'Kalkış noktasını seç.';
  if (!to) return 'Varış noktasını listeden seç.';
  if (from.airports.some((a) => to.airports.includes(a)) || from.city === to.city) {
    return 'Kalkış ve varış aynı şehir olamaz.';
  }
  if (!q.departDate) return 'Gidiş tarihini seç.';
  if (!isValidIsoDate(q.departDate)) return 'Geçerli bir gidiş tarihi seç.';
  if (q.returnDate && !isValidIsoDate(q.returnDate)) return 'Geçerli bir dönüş tarihi seç.';
  if (q.returnDate && q.returnDate < q.departDate) return 'Dönüş tarihi gidişten önce olamaz.';
  if (!Number.isInteger(q.adults) || q.adults < 1) return 'En az bir yetişkin yolcu olmalı.';
  if (!Number.isInteger(q.children) || q.children < 0) return 'Çocuk sayısı geçersiz.';
  if (q.adults + q.children > 9) return 'Tek seferde en fazla 9 yolcu aranabilir.';
  return null;
}

/** In-browser sample data; also the safety net when /api/flights can't be reached. */
export const mockFlightService: FlightService = {
  search(query, options) {
    return new Promise((resolve, reject) => {
      const error = validateQuery(query);
      if (error) return reject(new FlightQueryError(error));
      // Simulated network latency so loading states are exercised.
      const timer = setTimeout(() => {
        resolve({
          query,
          offers: withVerifyUrl(generateOffers(query), query),
          source: 'mock',
          searchedAt: new Date().toISOString(),
        });
      }, 450 + Math.random() * 350);
      options?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  },
};

/**
 * Asks the server (/api/flights). The server picks live data when a key is
 * configured and falls back to sample data otherwise; if the server itself
 * is unreachable, the browser falls back to sample data too.
 */
const apiFlightService: FlightService = {
  async search(query, options) {
    const error = validateQuery(query);
    if (error) throw new FlightQueryError(error);
    let res: Response;
    try {
      res = await fetch(`/api/flights?${queryToSearchParams(query).toString()}`, { signal: options?.signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      return withNotice(await mockFlightService.search(query, options), 'Sunucuya ulaşılamadı; örnek veriler gösteriliyor.');
    }
    if (res.status === 400) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new FlightQueryError(body?.error ?? 'Arama bilgileri geçersiz.');
    }
    if (!res.ok) {
      return withNotice(await mockFlightService.search(query, options), 'Sunucuda bir sorun oluştu; örnek veriler gösteriliyor.');
    }
    const result = (await res.json()) as FlightSearchResult;
    // Keep the caller's query object (same values) so comparisons stay simple.
    return { ...result, query };
  },
};

/** Sample offers link to the real Google Flights search for the same query. */
export function withVerifyUrl(offers: FlightOffer[], q: FlightQuery): FlightOffer[] {
  const verifyUrl = googleFlightsSearchUrl(q);
  return offers.map((o) => ({ ...o, verifyUrl }));
}

function withNotice(r: FlightSearchResult, notice: string): FlightSearchResult {
  return { ...r, notice };
}

export const flightService: FlightService = apiFlightService;

/* ---------------- adapters ---------------- */

/** Shape an offer for the trip planner (`tripImports.sendFlight`). */
export function toFlightSelection(offer: FlightOffer, query: FlightQuery): FlightSelection {
  const dest = findPlace(query.to);
  return {
    id: offer.id,
    airline: AIRLINES[offer.airline].name,
    fareName: offer.fareName,
    from: offer.outbound.from,
    to: offer.outbound.to,
    departAt: offer.outbound.departAt,
    // Live round trips know only the return date (the flight is picked at the source).
    returnAt: offer.inbound?.departAt ?? (offer.returnDate ? `${offer.returnDate}T00:00` : null),
    stops: Math.max(offer.outbound.stops, offer.inbound?.stops ?? 0),
    totalPrice: offer.totalPrice,
    passengers: query.adults + query.children,
    travelers: { adults: query.adults, children: query.children },
    destinationId: dest?.destinationId,
    destinationName: dest?.destinationId ? undefined : dest?.city,
    destinationScope: dest?.scope,
  };
}

/* ---------------- query <-> URL ---------------- */

/**
 * Google Flights search for a query, for sample data (live results use the
 * exact URL SerpApi returns). Google parses the natural-language `q`.
 */
export function googleFlightsSearchUrl(q: FlightQuery): string {
  const from = findPlace(q.from);
  const to = findPlace(q.to);
  const text = `Flights from ${from?.airports.join(',') ?? q.from} to ${to?.airports.join(',') ?? q.to} on ${q.departDate}${
    q.returnDate ? ` through ${q.returnDate}` : ' one way'
  } ${q.adults} adults${q.children ? ` ${q.children} children` : ''}`;
  return `https://www.google.com/travel/flights?${new URLSearchParams({ q: text, hl: 'tr', gl: 'tr', curr: 'TRY' })}`;
}


export function queryToSearchParams(q: FlightQuery): URLSearchParams {
  const p = new URLSearchParams({ from: q.from, to: q.to, depart: q.departDate });
  if (q.returnDate) p.set('return', q.returnDate);
  // Always write passengers: a missing value would fall back to the plan's.
  p.set('adults', String(q.adults));
  p.set('children', String(q.children));
  return p;
}

/** Parse whatever is in the URL; missing pieces stay undefined. */
export function queryFromSearchParams(p: URLSearchParams): Partial<FlightQuery> & { oneWay?: boolean } {
  const date = (k: string) => {
    const v = p.get(k);
    return v && isValidIsoDate(v) ? v : undefined;
  };
  const int = (k: string, min: number, max: number) => {
    const raw = p.get(k)?.trim();
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
  };
  const from = p.get('from') ?? undefined;
  const to = p.get('to') ?? undefined;
  const ret = date('return');
  return {
    from: findPlace(from) ? from : undefined,
    to: findPlace(to) ? to : undefined,
    departDate: date('depart'),
    returnDate: ret ?? null,
    oneWay: p.has('depart') && !ret,
    adults: int('adults', 1, 9),
    children: int('children', 0, 8),
  };
}
