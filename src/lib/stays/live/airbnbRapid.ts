/**
 * Optional live rentals: an Airbnb search API on RapidAPI → `StayOffer`.
 * SERVER ONLY. Enabled when RAPIDAPI_KEY and RAPIDAPI_AIRBNB_HOST are set.
 *
 * Expected API: the "Airbnb13"-style `GET /search-location` endpoint
 *   ?location&checkin&checkout&adults&children&infants&pets&page&currency
 * returning `{ results: [{ id, name, url, deeplink, type, bedrooms, beds,
 * bathrooms, persons, rating, reviewsCount, isSuperhost, images[],
 * previewAmenities[], cancelPolicy, price: { rate, total, currency,
 * priceItems: [{ title, amount }] } }] }`.
 *
 * NOT YET VERIFIED against a live response: these RapidAPI Airbnb APIs are
 * unofficial third-party services and their shapes vary. The parser is
 * therefore tolerant (alternative field names below), and if it can't read
 * any listing the caller falls back to Google Hotels rentals. A different
 * API needs only `parseResult` adjusted. See API_SETUP.md.
 */
import { rapidAirbnbGet, type RapidResult } from '@/lib/server/rapidapi';
import type { StayCity, StayFeature, StayOffer, StayQuery } from '../types';
import { accentFor, featuresFromAmenities, photoUrls, rentalType, safeUrl } from './shared';

const SEARCH_PATH = '/search-location';
const AIRBNB_HOST_RE = /(^|\.)airbnb\.[a-z.]+$/;

type PriceItem = { title?: string; amount?: number };
type AirbnbResult = {
  id?: string | number;
  listingId?: string | number;
  name?: string;
  title?: string;
  url?: string;
  deeplink?: string;
  type?: string;
  roomType?: string;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  persons?: number;
  maxGuests?: number;
  rating?: number | string;
  avgRating?: number;
  reviewsCount?: number;
  isSuperhost?: boolean;
  images?: (string | { url?: string; picture?: string })[];
  previewAmenities?: string[];
  cancelPolicy?: string;
  neighborhood?: string;
  price?: { rate?: number; total?: number; currency?: string; priceItems?: PriceItem[] };
};

export type AirbnbSearch = { ok: true; offers: StayOffer[] } | Extract<RapidResult, { ok: false }>;

export async function searchAirbnb(q: StayQuery, city: StayCity, nights: number): Promise<AirbnbSearch> {
  const res = await rapidAirbnbGet(SEARCH_PATH, {
    location: `${city.name}, ${city.country}`,
    checkin: q.checkIn,
    checkout: q.checkOut,
    adults: String(q.adults),
    children: String(q.children),
    infants: '0',
    pets: '0',
    page: '1',
    currency: 'TRY',
  });
  if (!res.ok) return res;

  const body = res.data as { error?: unknown; message?: unknown; results?: unknown; data?: unknown };
  if (body?.error === true) return { ok: false, reason: 'upstream', detail: String(body.message ?? 'error') };
  const list = Array.isArray(body?.results) ? body.results : Array.isArray(body?.data) ? body.data : [];
  if (list.length > 0 && typeof list[0] === 'object' && list[0]) {
    // Helps adapting the parser to another API: shows the shape once per search.
    if (process.env.NODE_ENV !== 'production') console.info('[airbnb] ilk ilan alanları:', Object.keys(list[0]).join(', '));
  }

  const offers: StayOffer[] = [];
  for (const r of list as AirbnbResult[]) {
    const o = parseResult(r, q, city, nights);
    if (o) offers.push(o);
  }
  return { ok: true, offers };
}

function imageUrl(i: unknown): unknown {
  if (typeof i === 'string') return i;
  const o = i as { url?: string; picture?: string } | null;
  return o?.url ?? o?.picture;
}

function parseResult(r: AirbnbResult, q: StayQuery, city: StayCity, nights: number): StayOffer | null {
  const rawId = r.id ?? r.listingId;
  const name = r.name ?? r.title;
  const rating = Number(r.rating ?? r.avgRating);
  const price = r.price;
  if (rawId == null || !name || !price || !(rating > 0)) return null;
  // Never mix currencies in one list.
  if (price.currency && price.currency.toUpperCase() !== 'TRY') return null;

  const items = price.priceItems ?? [];
  const sum = (re: RegExp) =>
    items.filter((i) => re.test(i.title ?? '') && typeof i.amount === 'number').reduce((s, i) => s + i.amount!, 0);
  const cleaningFee = Math.round(sum(/clean|temizlik/i));
  const hasTaxLine = items.some((i) => /tax|vergi|konaklama vergisi|occupancy/i.test(i.title ?? ''));

  const total = typeof price.total === 'number' && price.total > 0 ? price.total : null;
  const rate = typeof price.rate === 'number' && price.rate > 0 ? price.rate : null;
  const totalPrice = Math.round(total ?? (rate ? rate * nights : 0));
  if (totalPrice <= 0) return null;

  const features: StayFeature[] = featuresFromAmenities(r.previewAmenities ?? []);
  if (/flexible|moderate|esnek|orta/i.test(r.cancelPolicy ?? '')) features.unshift('freeCancellation');

  const id = `airbnb-${rawId}`;
  const roomUrl = `https://www.airbnb.com.tr/rooms/${encodeURIComponent(String(rawId))}?${new URLSearchParams({
    check_in: q.checkIn,
    check_out: q.checkOut,
    adults: String(q.adults),
    children: String(q.children),
  })}`;
  const persons = r.persons ?? r.maxGuests;
  const typeText = `${r.type ?? ''} ${r.roomType ?? ''} ${name}`;

  return {
    listing: {
      id,
      provider: 'airbnb',
      type: rentalType(typeText),
      name,
      cityId: city.id,
      neighborhood: r.neighborhood ?? city.name,
      distanceKm: null,
      rating: Math.round(rating * 20) / 10,
      reviews: r.reviewsCount ?? 0,
      superhost: r.isSuperhost === true,
      features,
      maxGuests: persons ?? q.adults + q.children,
      maxAdults: persons ?? q.adults,
      bedrooms: r.bedrooms ?? 1,
      beds: r.beds,
      bathrooms: r.bathrooms,
      baseNightly: Math.round(rate ?? totalPrice / nights),
      cleaningFee,
      accent: accentFor(id),
      // A direct room link with the dates; the API's own link if it's an Airbnb one.
      live: { sourceName: 'Airbnb', url: safeUrl(r.deeplink, AIRBNB_HOST_RE) ?? safeUrl(r.url, AIRBNB_HOST_RE) ?? roomUrl },
      photos: photoUrls(r.images ?? [], imageUrl),
    },
    nights,
    units: 1,
    unitNightly: Math.round(totalPrice / nights),
    nightlyTotal: Math.round(totalPrice / nights),
    cleaningFee,
    totalPrice,
    currency: 'TRY',
    left: null,
    // Airbnb's total includes the cleaning fee; taxes only when listed as a line.
    priceIncludes: total ? { taxes: hasTaxLine, cleaning: true } : undefined,
  };
}
