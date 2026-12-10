/**
 * Travel Friend — shared trip-planning types.
 *
 * The plan state is deliberately split into:
 *  - `params`  : what the user told us (budget, dates, travelers)
 *  - `route`   : where they want to go (a preset destination or a custom one)
 *  - `lines`   : the cost lines of the calculator
 *
 * Each priced line has a `source` so that selections coming from the
 * Uçuşlar (/ucuslar) and Konaklama (/konaklama) pages can be dropped in as
 * `imported` values without touching the calculator UI.
 */

export type Scope = 'domestic' | 'abroad';

export type VisaInfo = 'none' | 'id-card' | 'e-visa' | 'schengen';

/** Average prices in TRY. Flight is round-trip from İstanbul. */
export interface PriceProfile {
  /** Round-trip ticket, per adult. */
  flightPerAdult: number;
  /** Mid-range room (2 adults) per night. */
  stayPerRoomNight: number;
  /** Three meals + coffee/water, per adult per day. */
  foodPerAdultDay: number;
  /** Public transport, taxis, small entry fees — per adult per day. */
  localPerAdultDay: number;
}

export type ExtraBasis = 'trip' | 'person' | 'day' | 'person-day';

export interface ExtraTemplate {
  label: string;
  amount: number;
  basis: ExtraBasis;
}

export interface Destination {
  id: string;
  name: string;
  country: string;
  /** ISO 3166-1 alpha-2, used for a small badge. */
  countryCode: string;
  scope: Scope;
  region: string;
  tagline: string;
  airport: string;
  visa: VisaInfo;
  prices: PriceProfile;
  suggestedExtras: ExtraTemplate[];
  /** Tailwind gradient classes for the card header. */
  accent: string;
}

/** Generic profiles for a route the user types in themselves. */
export type CustomScope = 'domestic' | 'nearby' | 'europe' | 'longhaul';

export type RouteChoice =
  | { kind: 'preset'; destinationId: string }
  | { kind: 'custom'; name: string; scope: CustomScope };

export type DateInput =
  | { mode: 'range'; start: string; end: string } // yyyy-mm-dd
  | { mode: 'days'; days: number | null };

export interface Travelers {
  adults: number;
  children: number;
}

export interface TripParams {
  budget: number | null;
  dates: DateInput;
  travelers: Travelers;
}

/* ------------------------------------------------------------------ */
/* Selections that the other pages will hand over                      */
/* ------------------------------------------------------------------ */

/** A concrete flight picked on /ucuslar. Prices are totals for all passengers. */
export interface FlightSelection {
  id: string;
  airline: string;
  fareName?: string;
  from: string; // IATA
  to: string; // IATA
  departAt: string; // local ISO, yyyy-mm-ddTHH:mm
  returnAt: string | null; // local ISO; null → one-way
  stops: number;
  totalPrice: number;
  passengers: number;
  /** Who the price was calculated for; copied into the plan on import. */
  travelers?: Travelers;
  /** One of the preset destinations, when the flight goes there. */
  destinationId?: string;
  /** Otherwise the plan opens a custom route with these. */
  destinationName?: string;
  destinationScope?: CustomScope;
}

/** A concrete stay picked on /konaklama. Prices are totals for the whole stay. */
export interface StaySelection {
  id: string;
  provider: 'hotel' | 'airbnb';
  name: string;
  /** "Butik Otel", "Daire", "Bungalov"… */
  propertyType?: string;
  /** Neighbourhood, e.g. "Kaleiçi". */
  location?: string;
  /** Average price per night for the whole booking (all rooms, fees spread out). */
  nightlyPrice: number;
  nights: number;
  rooms?: number;
  /** Everything included: all rooms, all nights, cleaning fee. */
  totalPrice: number;
  checkIn?: string; // yyyy-mm-dd
  checkOut?: string; // yyyy-mm-dd
  /** Who the price was calculated for; copied into the plan on import. */
  travelers?: Travelers;
  /** One of the preset destinations, when the stay is there. */
  destinationId?: string;
  /** Otherwise the plan opens a custom route with these. */
  destinationName?: string;
  destinationScope?: CustomScope;
}

/* ------------------------------------------------------------------ */
/* Calculator lines                                                    */
/* ------------------------------------------------------------------ */

/** estimate: from our data pool · manual: user typed it · imported: from another page */
export type CostSource = 'estimate' | 'manual' | 'imported';

export interface FlightLine {
  source: CostSource;
  manualPerAdult: number | null;
  imported: FlightSelection | null;
}

export interface StayLine {
  source: CostSource;
  manualPerRoomNight: number | null;
  rooms: number | null; // null → auto (one room per 2 adults)
  imported: StaySelection | null;
}

/** pending: suggestion shown but not added yet */
export type FoodStatus = 'pending' | 'accepted' | 'custom';

export interface FoodLine {
  status: FoodStatus;
  customPerAdultDay: number | null;
}

export interface ExtraItem {
  id: string;
  label: string;
  amount: number | null;
  basis: ExtraBasis;
}

export interface CostLines {
  flight: FlightLine;
  stay: StayLine;
  food: FoodLine;
  extras: ExtraItem[];
}

export interface TripPlanState {
  params: TripParams;
  route: RouteChoice | null;
  lines: CostLines;
}
