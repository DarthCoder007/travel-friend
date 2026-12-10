/**
 * Single entry point for accommodation data.
 *
 * The UI only talks to `accommodationService`, which calls
 * /api/accommodations. The Route Handler uses live prices (SerpApi → Google
 * Hotels: hotels + vacation rentals) when SERPAPI_API_KEY is set, and the
 * sample generator otherwise. `result.source` says which. To add another
 * provider (e.g. a RapidAPI Booking.com API), map its response to
 * `StayOffer` next to lib/stays/live/serpapiStays.ts and choose it in the
 * route. API keys stay on the server.
 */
import { daysBetween, isValidIsoDate } from '@/lib/dates';
import type { StaySelection } from '@/lib/trip/types';
import { findStayCity } from './cities';
import { generateStayOffers } from './mock/generator';
import type { StayOffer, StayQuery, StaySearchResult } from './types';

export interface AccommodationService {
  search(query: StayQuery, options?: { signal?: AbortSignal }): Promise<StaySearchResult>;
}

export const MAX_NIGHTS = 30;

/** Returns a Turkish error message, or null when the query can be searched. */
export function validateStayQuery(q: StayQuery): string | null {
  if (!findStayCity(q.city)) return 'Şehir veya bölgeyi listeden seç.';
  if (!q.checkIn || !q.checkOut) return 'Giriş ve çıkış tarihlerini seç.';
  if (!isValidIsoDate(q.checkIn) || !isValidIsoDate(q.checkOut)) return 'Geçerli giriş ve çıkış tarihleri seç.';
  const nights = daysBetween(q.checkIn, q.checkOut);
  if (!Number.isFinite(nights) || nights < 1) return 'Çıkış tarihi girişten en az bir gün sonra olmalı.';
  if (nights > MAX_NIGHTS) return `En fazla ${MAX_NIGHTS} gece aranabilir.`;
  if (!Number.isInteger(q.adults) || q.adults < 1) return 'En az bir yetişkin olmalı.';
  if (!Number.isInteger(q.children) || q.children < 0) return 'Çocuk sayısı geçersiz.';
  if (!Number.isInteger(q.rooms) || q.rooms < 1) return 'En az bir oda seç.';
  if (q.rooms > q.adults) return 'Her oda için en az bir yetişkin gerekir.';
  return null;
}

/** In-browser sample data; also the safety net when /api/accommodations can't be reached. */
export const mockAccommodationService: AccommodationService = {
  search(query, options) {
    return new Promise((resolve, reject) => {
      const error = validateStayQuery(query);
      if (error) return reject(new Error(error));
      const timer = setTimeout(() => {
        const { offers, tooSmall } = generateStayOffers(query);
        resolve({ query, offers, tooSmall, source: 'mock', searchedAt: new Date().toISOString() });
      }, 450 + Math.random() * 350);
      options?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
  },
};

/**
 * Asks the server (/api/accommodations). The server picks live data when a
 * key is configured and falls back to sample data otherwise; if the server
 * itself is unreachable, the browser falls back to sample data too.
 */
const apiAccommodationService: AccommodationService = {
  async search(query, options) {
    const error = validateStayQuery(query);
    if (error) throw new Error(error);
    let res: Response;
    try {
      res = await fetch(`/api/accommodations?${stayQueryToSearchParams(query).toString()}`, { signal: options?.signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      const r = await mockAccommodationService.search(query, options);
      return { ...r, notice: 'Sunucuya ulaşılamadı; örnek veriler gösteriliyor.' };
    }
    if (res.status === 400) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? 'Arama bilgileri geçersiz.');
    }
    if (!res.ok) {
      const r = await mockAccommodationService.search(query, options);
      return { ...r, notice: 'Sunucuda bir sorun oluştu; örnek veriler gösteriliyor.' };
    }
    const result = (await res.json()) as StaySearchResult;
    return { ...result, query };
  },
};

export const accommodationService: AccommodationService = apiAccommodationService;

/* ---------------- adapters ---------------- */

/** Shape an offer for the trip planner (`tripImports.sendStay`). */
export function toStaySelection(offer: StayOffer, query: StayQuery): StaySelection {
  const { listing } = offer;
  const city = findStayCity(listing.cityId);
  return {
    id: listing.id,
    provider: listing.provider,
    name: listing.name,
    propertyType: listing.type,
    location: listing.neighborhood,
    nightlyPrice: offer.nightlyTotal,
    nights: offer.nights,
    rooms: offer.units,
    totalPrice: offer.totalPrice,
    checkIn: query.checkIn,
    checkOut: query.checkOut,
    travelers: { adults: query.adults, children: query.children },
    destinationId: city?.destinationId,
    destinationName: city?.destinationId ? undefined : city?.name,
    destinationScope: city?.scope,
  };
}

/* ---------------- query <-> URL ---------------- */

export function stayQueryToSearchParams(q: StayQuery): URLSearchParams {
  // Always write every field: a missing value would fall back to the plan's.
  return new URLSearchParams({
    city: q.city,
    checkin: q.checkIn,
    checkout: q.checkOut,
    adults: String(q.adults),
    children: String(q.children),
    rooms: String(q.rooms),
  });
}

/** Parse whatever is in the URL; missing or invalid pieces stay undefined. */
export function stayQueryFromSearchParams(p: URLSearchParams): Partial<StayQuery> {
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
  const city = p.get('city');
  return {
    city: findStayCity(city) ? city! : undefined,
    checkIn: date('checkin'),
    checkOut: date('checkout'),
    adults: int('adults', 1, 16),
    children: int('children', 0, 10),
    rooms: int('rooms', 1, 8),
  };
}
