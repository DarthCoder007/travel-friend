/**
 * Live stays: SerpApi "google_hotels" engine → `StayOffer`.
 * SERVER ONLY — used by src/app/api/accommodations/route.ts.
 *
 * One search spends 2 SerpApi searches: hotels + vacation rentals
 * (`vacation_rentals=true`, Google's listings from Airbnb, Vrbo, Booking…).
 * If the rentals call fails, hotels are still shown (and vice versa).
 *
 * Mapping notes
 * - Google Hotels has no "rooms" parameter. For N rooms we search with the
 *   group split per room (ceil) and multiply the room price by N.
 * - Prices are `lowest` (incl. taxes and fees where Google knows them), in TRY.
 * - Google's 0–5 rating becomes the app's 0–10 scale (×2). Listings without a
 *   rating or a price are skipped.
 * - Free cancellation is only known when Google says so; the card then does
 *   not claim "İade edilemez" for live listings.
 */
import { daysBetween } from '@/lib/dates';
import { serpSearch, type SerpResult } from '@/lib/server/serpapi';
import { findStayCity } from '../cities';
import { ACCENTS } from '../mock/generator';
import type { AirbnbType, Listing, StayCity, StayFeature, StayOffer, StayQuery } from '../types';

type Rate = { extracted_lowest?: number };
type Property = {
  type?: string;
  name?: string;
  link?: string;
  property_token?: string;
  rate_per_night?: Rate;
  total_rate?: Rate;
  extracted_hotel_class?: number;
  overall_rating?: number;
  reviews?: number;
  amenities?: string[];
  essential_info?: string[];
  free_cancellation?: boolean;
  prices?: { source?: string; free_cancellation?: boolean }[];
};

export type LiveStays = { ok: true; offers: StayOffer[] } | Extract<SerpResult, { ok: false }>;

export async function searchLiveStays(q: StayQuery): Promise<LiveStays> {
  const city = findStayCity(q.city)!;
  const nights = daysBetween(q.checkIn, q.checkOut);
  const perRoomAdults = Math.ceil(q.adults / q.rooms);
  const perRoomChildren = Math.ceil(q.children / q.rooms);

  const base = {
    engine: 'google_hotels',
    q: `${city.name}, ${city.country}`,
    check_in_date: q.checkIn,
    check_out_date: q.checkOut,
    currency: 'TRY',
    gl: 'tr',
    hl: 'en', // English amenity names are what we parse below
  };
  const guests = (adults: number, children: number) => ({
    adults: String(adults),
    children: String(children),
    // Ages are required when children > 0; the form doesn't ask, so assume 8.
    ...(children > 0 ? { children_ages: Array(children).fill('8').join(',') } : {}),
  });

  const [hotels, rentals] = await Promise.all([
    serpSearch({ ...base, ...guests(perRoomAdults, perRoomChildren) }),
    serpSearch({ ...base, ...guests(q.adults, q.children), vacation_rentals: 'true' }),
  ]);
  if (!hotels.ok && !rentals.ok) return hotels;

  const offers: StayOffer[] = [];
  const seen = new Set<string>();
  const add = (res: SerpResult, rental: boolean) => {
    if (!res.ok) return;
    const list = Array.isArray(res.data.properties) ? (res.data.properties as Property[]) : [];
    for (const p of list) {
      const offer = toOffer(p, rental, city, q, nights, perRoomAdults + perRoomChildren);
      if (!offer || seen.has(offer.listing.id)) continue;
      seen.add(offer.listing.id);
      offers.push(offer);
    }
  };
  add(hotels, false);
  add(rentals, true);
  return { ok: true, offers };
}

function toOffer(
  p: Property,
  rental: boolean,
  city: StayCity,
  q: StayQuery,
  nights: number,
  guestsPerRoom: number,
): StayOffer | null {
  const nightly = p.rate_per_night?.extracted_lowest;
  if (!p.name || !nightly || nightly <= 0 || !p.overall_rating) return null;

  const isRental = rental || p.type === 'vacation rental';
  const units = isRental ? 1 : q.rooms;
  const unitTotal = p.total_rate?.extracted_lowest ?? nightly * nights;
  const total = Math.round(unitTotal * units);
  const amenities = (p.amenities ?? []).map((a) => a.toLowerCase());
  const info = (p.essential_info ?? []).join(' · ').toLowerCase();
  const stars = p.extracted_hotel_class;

  const features: StayFeature[] = [];
  const has = (re: RegExp) => amenities.some((a) => re.test(a));
  if (p.free_cancellation || p.prices?.some((x) => x.free_cancellation)) features.push('freeCancellation');
  if (has(/^(free )?breakfast$|free breakfast/)) features.push('breakfast');
  if (has(/wi-?fi/)) features.push('wifi');
  if (has(/pool/)) features.push('pool');
  if (has(/kitchen/)) features.push('kitchen');
  if (has(/parking/)) features.push('parking');
  if (has(/air conditioning/)) features.push('airConditioning');

  const sleeps = Number(info.match(/sleeps (\d+)/)?.[1]);
  const bedrooms = Number(info.match(/(\d+) bedrooms?/)?.[1]);
  const maxGuests = isRental ? (sleeps || q.adults + q.children) : guestsPerRoom;

  const id = `live-${p.property_token ?? `${city.id}-${p.name}`}`;
  const listing: Listing = {
    id,
    provider: isRental ? 'airbnb' : 'hotel',
    type: isRental ? rentalType(info) : stars === 5 ? '5 Yıldızlı Otel' : stars === 4 ? '4 Yıldızlı Otel' : /apart|suites/i.test(p.name) ? 'Apart Otel' : 'Butik Otel',
    typeLabel: isRental ? undefined : stars && stars < 4 ? `${stars} Yıldızlı Otel` : !stars && !/apart|suites/i.test(p.name) ? 'Otel' : undefined,
    name: p.name,
    cityId: city.id,
    neighborhood: city.name,
    distanceKm: null,
    rating: Math.round(p.overall_rating * 20) / 10,
    reviews: p.reviews ?? 0,
    stars: stars === 4 || stars === 5 ? stars : undefined,
    features,
    maxGuests,
    maxAdults: maxGuests,
    bedrooms: bedrooms || 1,
    baseNightly: nightly,
    cleaningFee: 0,
    accent: ACCENTS[hash(id) % ACCENTS.length],
    live: { sourceName: p.prices?.[0]?.source ?? 'Google Hotels', url: safeUrl(p.link) },
  };

  return {
    listing,
    nights,
    units,
    unitNightly: Math.round(unitTotal / nights),
    nightlyTotal: Math.round(total / nights),
    cleaningFee: 0,
    totalPrice: total,
    currency: 'TRY',
    left: null,
  };
}

function rentalType(info: string): AirbnbType {
  if (/villa/.test(info)) return 'Villa';
  if (/bungalow/.test(info)) return 'Bungalov';
  if (/cabin|chalet/.test(info)) return 'Dağ Evi';
  if (/cave/.test(info)) return 'Mağara Ev';
  if (/loft/.test(info)) return 'Loft';
  if (/studio/.test(info)) return 'Stüdyo';
  if (/house|home|cottage/.test(info)) return 'Müstakil Ev';
  return 'Daire';
}

/** Only http(s) links reach the page. */
function safeUrl(u: string | undefined): string | undefined {
  try {
    return u && /^https?:$/.test(new URL(u).protocol) ? u : undefined;
  } catch {
    return undefined;
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
