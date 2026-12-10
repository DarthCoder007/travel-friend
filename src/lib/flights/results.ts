import type { AirlineCode, FlightOffer, SortKey } from './types';

export const totalDuration = (o: FlightOffer) => o.outbound.durationMin + (o.inbound?.durationMin ?? 0);
export const maxStops = (o: FlightOffer) => Math.max(o.outbound.stops, o.inbound?.stops ?? 0);

export interface OfferHighlights {
  cheapestId: string | null;
  fastestId: string | null;
  minPrice: number;
  maxPrice: number;
}

export function analyzeOffers(offers: FlightOffer[]): OfferHighlights {
  if (offers.length === 0) return { cheapestId: null, fastestId: null, minPrice: 0, maxPrice: 0 };
  let cheapest = offers[0];
  let fastest = offers[0];
  let maxPrice = 0;
  for (const o of offers) {
    if (o.totalPrice < cheapest.totalPrice) cheapest = o;
    const d = totalDuration(o);
    const fd = totalDuration(fastest);
    if (d < fd || (d === fd && o.totalPrice < fastest.totalPrice)) fastest = o;
    maxPrice = Math.max(maxPrice, o.totalPrice);
  }
  return { cheapestId: cheapest.id, fastestId: fastest.id, minPrice: cheapest.totalPrice, maxPrice };
}

export interface OfferFilters {
  airlines: AirlineCode[]; // empty → all
  maxPrice: number | null;
  directOnly: boolean;
  checkedBagOnly: boolean;
}

export const EMPTY_FILTERS: OfferFilters = { airlines: [], maxPrice: null, directOnly: false, checkedBagOnly: false };

export function filterOffers(offers: FlightOffer[], f: OfferFilters): FlightOffer[] {
  return offers.filter(
    (o) =>
      (f.airlines.length === 0 || f.airlines.includes(o.airline)) &&
      (f.maxPrice == null || o.totalPrice <= f.maxPrice) &&
      (!f.directOnly || maxStops(o) === 0) &&
      (!f.checkedBagOnly || (o.services.checkedBagKg ?? 0) > 0),
  );
}

export function sortOffers(offers: FlightOffer[], key: SortKey, h: OfferHighlights): FlightOffer[] {
  const list = [...offers];
  switch (key) {
    case 'price':
      return list.sort((a, b) => a.totalPrice - b.totalPrice);
    case 'duration':
      return list.sort((a, b) => totalDuration(a) - totalDuration(b) || a.totalPrice - b.totalPrice);
    case 'departure':
      return list.sort((a, b) => a.outbound.departAt.localeCompare(b.outbound.departAt));
    case 'recommended': {
      // Pin the highlighted offers, then balance price and time.
      const minDur = Math.min(...list.map(totalDuration));
      const score = (o: FlightOffer) => o.totalPrice / Math.max(h.minPrice, 1) + 0.6 * (totalDuration(o) / minDur);
      const rank = (o: FlightOffer) => (o.id === h.cheapestId ? 0 : o.id === h.fastestId ? 1 : 2);
      return list.sort((a, b) => rank(a) - rank(b) || score(a) - score(b));
    }
  }
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m}dk` : m === 0 ? `${h}s` : `${h}s ${m}dk`;
}

/** Whole days between two local ISO date-times (for the "+1" marker). */
export function dayDiff(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso.slice(0, 10)}T00:00Z`) - Date.parse(`${fromIso.slice(0, 10)}T00:00Z`)) / 86_400_000);
}
