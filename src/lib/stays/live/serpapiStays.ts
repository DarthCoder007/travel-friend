/**
 * Live stays — SERVER ONLY, used by src/app/api/accommodations/route.ts.
 *
 * Hotels always come from SerpApi "google_hotels". Rentals come from:
 *   1. Airbnb via RapidAPI, when RAPIDAPI_KEY + RAPIDAPI_AIRBNB_HOST are set
 *      (real photos, rooms/beds, cleaning fee, direct Airbnb link);
 *   2. otherwise, or if that fails, Google Hotels vacation rentals
 *      (`vacation_rentals=true`: Vrbo, Booking, local agencies…).
 * Both end up in one list.
 *
 * Mapping notes (checked against live responses with hl=tr, gl=tr, TRY)
 * - Google Hotels has no "rooms" parameter. For N rooms we search with the
 *   group split per room (ceil) and multiply the room price by N.
 * - Prices are `lowest`, in TRY. With gl=tr Google doesn't split taxes out,
 *   so nothing is claimed about taxes unless an after-tax figure is present.
 * - Amenities arrive mixed: English for hotels, Turkish for rentals.
 * - Google's 0–5 rating becomes the app's 0–10 scale (×2). Listings without a
 *   rating or a price are skipped.
 */
import { daysBetween } from '@/lib/dates';
import { airbnbProviderEnabled, logRapidFailure } from '@/lib/server/rapidapi';
import { serpSearch, type SerpResult } from '@/lib/server/serpapi';
import { findStayCity } from '../cities';
import type { Listing, StayCity, StayOffer, StayQuery } from '../types';
import { searchAirbnb } from './airbnbRapid';
import { accentFor, countIn, featuresFromAmenities, photoUrls, rentalType, safeUrl } from './shared';

type Rate = { extracted_lowest?: number; extracted_after_taxes_fees?: number };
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
  images?: { thumbnail?: string; original_image?: string }[];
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
    hl: 'tr',
  };
  const guests = (adults: number, children: number) => ({
    adults: String(adults),
    children: String(children),
    // Ages are required when children > 0; the form doesn't ask, so assume 8.
    ...(children > 0 ? { children_ages: Array(children).fill('8').join(',') } : {}),
  });
  const googleRentals = () => serpSearch({ ...base, ...guests(q.adults, q.children), vacation_rentals: 'true' });

  const useAirbnb = airbnbProviderEnabled();
  const [hotels, airbnb] = await Promise.all([
    serpSearch({ ...base, ...guests(perRoomAdults, perRoomChildren) }),
    useAirbnb ? searchAirbnb(q, city, nights) : null,
  ]);

  let airbnbOffers: StayOffer[] | null = null;
  if (airbnb?.ok && airbnb.offers.length > 0) airbnbOffers = airbnb.offers;
  else if (airbnb && !airbnb.ok) logRapidFailure('api/accommodations', airbnb);
  else if (airbnb?.ok) console.warn('[api/accommodations] Airbnb (RapidAPI) yanıtında ilan bulunamadı; Google kiralık evlerine geçildi.');

  const rentals = airbnbOffers ? null : await googleRentals();
  if (!hotels.ok && !airbnbOffers && !rentals?.ok) return hotels;

  const offers: StayOffer[] = [];
  const seen = new Set<string>();
  const push = (o: StayOffer | null) => {
    if (!o || seen.has(o.listing.id)) return;
    seen.add(o.listing.id);
    offers.push(o);
  };
  const props = (res: SerpResult | null) =>
    res?.ok && Array.isArray(res.data.properties) ? (res.data.properties as Property[]) : [];

  for (const p of props(hotels)) {
    // With Airbnb on, rentals come from Airbnb only: keep the hotel search's hotels.
    if (airbnbOffers && p.type === 'vacation rental') continue;
    push(fromGoogle(p, false, city, q, nights, perRoomAdults + perRoomChildren));
  }
  for (const o of airbnbOffers ?? []) push(o);
  for (const p of props(rentals)) push(fromGoogle(p, true, city, q, nights, perRoomAdults + perRoomChildren));
  return { ok: true, offers };
}

function fromGoogle(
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
  const info = (p.essential_info ?? []).join(' · ');
  const stars = p.extracted_hotel_class;

  const features = featuresFromAmenities(p.amenities ?? []);
  if (p.free_cancellation || p.prices?.some((x) => x.free_cancellation)) features.unshift('freeCancellation');

  const sleeps = countIn(info, /(\d+)\s*kişilik/i) ?? countIn(info, /sleeps\s*(\d+)/i);
  const bedrooms = countIn(info, /(\d+)\s*(?:yatak odası|bedrooms?)/i);
  const beds = countIn(info, /(\d+)\s*(?:yatak(?! odası)|beds?\b)/i);
  const bathrooms = countIn(info, /(\d+)\s*(?:banyo|bathrooms?)/i);
  const maxGuests = isRental ? (sleeps ?? q.adults + q.children) : guestsPerRoom;
  const apart = /apart|suites/i.test(p.name);

  const id = `live-${p.property_token ?? `${city.id}-${p.name}`}`;
  const listing: Listing = {
    id,
    provider: isRental ? 'airbnb' : 'hotel',
    type: isRental
      ? rentalType(`${info} ${p.name}`)
      : stars === 5
        ? '5 Yıldızlı Otel'
        : stars === 4
          ? '4 Yıldızlı Otel'
          : apart
            ? 'Apart Otel'
            : 'Butik Otel',
    typeLabel: isRental || stars === 4 || stars === 5 ? undefined : stars ? `${stars} Yıldızlı Otel` : apart ? undefined : 'Otel',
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
    bedrooms: bedrooms ?? 1,
    beds,
    bathrooms,
    baseNightly: nightly,
    cleaningFee: 0,
    accent: accentFor(id),
    live: { sourceName: p.prices?.[0]?.source ?? 'Google Hotels', url: safeUrl(p.link) },
    photos: photoUrls(p.images ?? [], (i) => (i as { thumbnail?: string }).thumbnail),
  };

  const taxesKnown = p.total_rate?.extracted_after_taxes_fees != null || p.rate_per_night?.extracted_after_taxes_fees != null;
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
    priceIncludes: taxesKnown ? { taxes: true, cleaning: !isRental } : undefined,
  };
}
