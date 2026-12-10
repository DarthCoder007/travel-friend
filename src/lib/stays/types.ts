import type { CustomScope } from '@/lib/trip/types';

export type StayProvider = 'airbnb' | 'hotel';

export type AirbnbType =
  | 'Daire'
  | 'Stüdyo'
  | 'Loft'
  | 'Müstakil Ev'
  | 'Villa'
  | 'Bungalov'
  | 'Dağ Evi'
  | 'Mağara Ev'
  | 'Taş Konak';

export type HotelType = 'Butik Otel' | '4 Yıldızlı Otel' | '5 Yıldızlı Otel' | 'Apart Otel';

export type PropertyType = AirbnbType | HotelType;

export type StayFeature =
  | 'freeCancellation'
  | 'breakfast'
  | 'wifi'
  | 'pool'
  | 'kitchen'
  | 'parking'
  | 'airConditioning';

export type CityKind = 'coastal' | 'city' | 'nature';

export interface StayCity {
  id: string;
  /**
   * Display name. For cities without `destinationId` it must equal the flight
   * place's city name, so both pages open the same custom route in the plan.
   */
  name: string;
  country: string;
  scope: CustomScope;
  kind: CityKind;
  neighborhoods: string[];
  /** Links to a /planla preset destination (its price data anchors the mock). */
  destinationId?: string;
  /** Matching /ucuslar place id. */
  flightPlaceId?: string;
  /** Mid-range room per night in TRY, for cities without a preset destination. */
  baseNightly?: number;
  /** A local twist for one Airbnb and one hotel listing (Mağara Ev, Taş Konak…). */
  specialAirbnb?: AirbnbType;
  aliases?: string[];
}

/** A property, independent of dates. */
export interface Listing {
  id: string;
  provider: StayProvider;
  type: PropertyType;
  /** Live data: shown instead of `type` when no PropertyType fits ("3 Yıldızlı Otel"). */
  typeLabel?: string;
  name: string;
  cityId: string;
  neighborhood: string;
  distanceKm: number | null; // to the centre; null when unknown (live data)
  /** 0–10 for every listing; Airbnb also shows it as stars (÷2). */
  rating: number;
  reviews: number;
  stars?: 4 | 5; // hotels with a star class
  superhost?: boolean; // Airbnb
  features: StayFeature[];
  /** Airbnb: whole place. Hotel: one room. */
  maxGuests: number;
  maxAdults: number;
  bedrooms: number;
  /** Base price per night (Airbnb: whole place, hotel: one room), before date effects. */
  baseNightly: number;
  cleaningFee: number; // Airbnb only, once per stay
  /** Tailwind gradient for the photo placeholder. */
  accent: string;
  /** Live data: where the price comes from and where to check it. */
  live?: { sourceName: string; url?: string };
  /** Live data: photo URLs (https), best first. The card falls back to the gradient. */
  photos?: string[];
  beds?: number;
  bathrooms?: number;
}

/** A listing priced for a concrete query. */
export interface StayOffer {
  listing: Listing;
  nights: number;
  /** Rooms booked (hotels); Airbnb is always 1 unit. */
  units: number;
  /** Price per night per unit, date effects applied. */
  unitNightly: number;
  /** Average per night for the whole booking incl. fees. */
  nightlyTotal: number;
  cleaningFee: number;
  totalPrice: number;
  currency: 'TRY';
  /** "Son 2 oda" style scarcity hint. */
  left: number | null;
  /**
   * Live data: what the source says `totalPrice` includes. Undefined = the
   * source doesn't say, so the card makes no claim.
   */
  priceIncludes?: { taxes: boolean; cleaning: boolean };
}

export interface StayQuery {
  city: string; // StayCity id
  checkIn: string; // yyyy-mm-dd
  checkOut: string; // yyyy-mm-dd
  adults: number;
  children: number;
  rooms: number;
}

export interface StaySearchResult {
  query: StayQuery;
  offers: StayOffer[];
  /** Listings hidden because they can't host this group. */
  tooSmall: number;
  source: 'mock' | 'live';
  /** Why sample data is shown (no key, quota…), in Turkish. */
  notice?: string;
  searchedAt: string;
}

export type StaySortKey = 'recommended' | 'price' | 'rating';
