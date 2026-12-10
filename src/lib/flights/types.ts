import type { CustomScope } from '@/lib/trip/types';

export interface Airport {
  code: string; // IATA
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  /** UTC offset in hours (winter time). */
  tz: number;
}

/** What the user picks in "Nereden / Nereye": a city that may have several airports. */
export interface Place {
  id: string; // IATA airport code, or a city code such as "ISTANBUL"
  label: string; // "İstanbul (Tümü)", "Roma"
  city: string;
  country: string;
  airports: string[];
  scope: CustomScope;
  /** Links the place to a /planla preset destination. */
  destinationId?: string;
  /** Extra search terms (Turkish/English names, region). */
  aliases?: string[];
  popular?: boolean;
}

export type AirlineCode = 'TK' | 'PC' | 'VF' | 'XQ';

export interface FareServices {
  personalItem: boolean; // el bagajı (çanta)
  cabinBagKg: number | null; // kabin bagajı
  checkedBagKg: number | null; // uçak altı bagaj
  meal: boolean; // ikram
  seatSelection: boolean; // ücretsiz koltuk seçimi
}

export interface Segment {
  flightNo: string;
  from: string;
  to: string;
  departAt: string; // local time, yyyy-mm-ddTHH:mm
  arriveAt: string; // local time
  durationMin: number;
}

export interface Itinerary {
  from: string;
  to: string;
  departAt: string;
  arriveAt: string;
  durationMin: number; // door-to-door incl. layovers
  stops: number;
  segments: Segment[];
  layovers: { airport: string; minutes: number }[];
}

export interface FlightOffer {
  id: string;
  airline: AirlineCode;
  fareName: string;
  services: FareServices;
  /** Live data: services come from the airline's base fare rules, not the ticket. */
  servicesEstimated?: boolean;
  outbound: Itinerary;
  /** Return legs; null for one-way, and for live round trips (see `returnDate`). */
  inbound: Itinerary | null;
  /**
   * Live round trip priced as one combined ticket: the return date is known,
   * the exact return flight is picked on the source site.
   */
  returnDate?: string;
  /** Where to check this fare (Google Flights search for the same query). */
  verifyUrl?: string;
  pricePerAdult: number;
  totalPrice: number;
  /** Set when an airline campaign lowered the price. */
  campaign?: { id: string; title: string; label: string };
  totalBeforeDiscount?: number;
  currency: 'TRY';
  seatsLeft: number | null;
}

export interface FlightQuery {
  from: string; // Place id
  to: string; // Place id
  departDate: string; // yyyy-mm-dd
  returnDate: string | null; // null → one-way
  adults: number;
  children: number;
}

export interface FlightSearchResult {
  query: FlightQuery;
  offers: FlightOffer[];
  source: 'mock' | 'live';
  /** Why sample data is shown (no key, quota…), in Turkish. */
  notice?: string;
  searchedAt: string;
}

export type SortKey = 'recommended' | 'price' | 'duration' | 'departure';
