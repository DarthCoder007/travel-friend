import { CUSTOM_SCOPES, findDestination } from './destinations';
import type {
  DateInput,
  Destination,
  ExtraBasis,
  ExtraItem,
  PriceProfile,
  RouteChoice,
  TripParams,
  TripPlanState,
  Travelers,
} from './types';

/** Children (2–11) pay a share of adult prices for these categories. */
export const CHILD_FACTOR = { flight: 0.75, food: 0.6, local: 0.5 } as const;

const DAY_MS = 86_400_000;

export interface Duration {
  days: number;
  nights: number;
  valid: boolean;
  error?: string;
}

export function getDuration(dates: DateInput): Duration {
  if (dates.mode === 'days') {
    const days = dates.days ?? 0;
    if (days < 1) return { days: 0, nights: 0, valid: false, error: 'Gün sayısı gir.' };
    return { days, nights: Math.max(days - 1, 0), valid: true };
  }
  if (!dates.start || !dates.end) return { days: 0, nights: 0, valid: false, error: 'Gidiş ve dönüş tarihini seç.' };
  const start = Date.parse(`${dates.start}T00:00:00Z`);
  const end = Date.parse(`${dates.end}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return { days: 0, nights: 0, valid: false, error: 'Geçersiz tarih.' };
  const nights = Math.round((end - start) / DAY_MS);
  if (nights < 0) return { days: 0, nights: 0, valid: false, error: 'Dönüş, gidişten önce olamaz.' };
  return { days: nights + 1, nights, valid: true };
}

export function headcount(t: Travelers): number {
  return t.adults + t.children;
}

/** "Adult equivalents" for a category with a child discount. */
export function weightedPeople(t: Travelers, childFactor: number): number {
  return t.adults + t.children * childFactor;
}

/** One mid-range room per two adults; children share. */
export function autoRooms(t: Travelers): number {
  return Math.max(1, Math.ceil(t.adults / 2));
}

export function getPriceProfile(route: RouteChoice | null): PriceProfile | null {
  if (!route) return null;
  if (route.kind === 'custom') return CUSTOM_SCOPES[route.scope].prices;
  return findDestination(route.destinationId)?.prices ?? null;
}

export function getRouteName(route: RouteChoice | null): string {
  if (!route) return '';
  if (route.kind === 'custom') return route.name || 'Özel rota';
  return findDestination(route.destinationId)?.name ?? 'Rota';
}

export function extraMultiplier(basis: ExtraBasis, people: number, days: number): number {
  switch (basis) {
    case 'trip':
      return 1;
    case 'person':
      return people;
    case 'day':
      return days;
    case 'person-day':
      return people * days;
  }
}

export const EXTRA_BASIS_LABELS: Record<ExtraBasis, string> = {
  trip: 'toplam',
  person: 'kişi başı',
  day: 'günlük',
  'person-day': 'kişi/gün',
};

/* ------------------------------------------------------------------ */
/* Full breakdown for the calculator                                   */
/* ------------------------------------------------------------------ */

export type LineKey = 'flight' | 'stay' | 'food' | 'extras';

export interface LineResult {
  /** Unit price currently in effect (null when the line is imported as a lump sum). */
  unit: number | null;
  /** What the unit price is multiplied by (people, rooms × nights, …). */
  multiplier: number;
  total: number;
  /** Whether the line is counted in the grand total. */
  counted: boolean;
}

export interface Breakdown {
  duration: Duration;
  people: number;
  rooms: number;
  flight: LineResult;
  stay: LineResult;
  food: LineResult & { suggested: number };
  extras: { items: (ExtraItem & { total: number; multiplier: number })[]; total: number };
  total: number;
  budget: number | null;
  /** budget − total (positive = money left over). */
  remaining: number | null;
  perPerson: number;
  perDay: number;
}

export function computeBreakdown(state: TripPlanState): Breakdown | null {
  const prices = getPriceProfile(state.route);
  if (!prices) return null;

  const { params, lines } = state;
  const duration = getDuration(params.dates);
  const { days, nights } = duration;
  const t = params.travelers;
  const people = headcount(t);

  // Flight
  const flightMul = weightedPeople(t, CHILD_FACTOR.flight);
  let flight: LineResult;
  if (lines.flight.source === 'imported' && lines.flight.imported) {
    flight = { unit: null, multiplier: 1, total: lines.flight.imported.totalPrice, counted: true };
  } else {
    const unit = lines.flight.source === 'manual' ? (lines.flight.manualPerAdult ?? 0) : prices.flightPerAdult;
    flight = { unit, multiplier: flightMul, total: Math.round(unit * flightMul), counted: true };
  }

  // Stay
  const rooms = lines.stay.rooms ?? autoRooms(t);
  let stay: LineResult;
  if (lines.stay.source === 'imported' && lines.stay.imported) {
    stay = { unit: null, multiplier: 1, total: lines.stay.imported.totalPrice, counted: true };
  } else {
    const unit = lines.stay.source === 'manual' ? (lines.stay.manualPerRoomNight ?? 0) : prices.stayPerRoomNight;
    stay = { unit, multiplier: rooms * nights, total: Math.round(unit * rooms * nights), counted: true };
  }

  // Food
  const foodMul = weightedPeople(t, CHILD_FACTOR.food) * days;
  const foodUnit =
    lines.food.status === 'custom' ? (lines.food.customPerAdultDay ?? 0) : prices.foodPerAdultDay;
  const foodCounted = lines.food.status !== 'pending';
  const food = {
    unit: foodUnit,
    multiplier: foodMul,
    total: foodCounted ? Math.round(foodUnit * foodMul) : 0,
    counted: foodCounted,
    suggested: prices.foodPerAdultDay,
  };

  // Extras
  const extraItems = lines.extras.map((x) => {
    const multiplier = extraMultiplier(x.basis, people, days);
    return { ...x, multiplier, total: Math.round((x.amount ?? 0) * multiplier) };
  });
  const extrasTotal = extraItems.reduce((s, x) => s + x.total, 0);

  const total = flight.total + stay.total + food.total + extrasTotal;
  const budget = params.budget;

  return {
    duration,
    people,
    rooms,
    flight,
    stay,
    food,
    extras: { items: extraItems, total: extrasTotal },
    total,
    budget,
    remaining: budget == null ? null : budget - total,
    perPerson: people > 0 ? Math.round(total / people) : 0,
    perDay: days > 0 ? Math.round(total / days) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Quick estimate for route suggestion cards                           */
/* ------------------------------------------------------------------ */

export interface RouteEstimate {
  destination: Destination;
  flight: number;
  stay: number;
  food: number;
  local: number;
  total: number;
  remaining: number;
  fit: 'fits' | 'tight' | 'over';
}

/** Within this share over budget a route is shown as "sınırda" (tight). */
const TIGHT_MARGIN = 0.1;

export function estimateRoute(d: Destination, params: TripParams): RouteEstimate | null {
  const duration = getDuration(params.dates);
  if (!duration.valid || params.budget == null) return null;
  const t = params.travelers;
  const p = d.prices;
  const flight = Math.round(p.flightPerAdult * weightedPeople(t, CHILD_FACTOR.flight));
  const stay = Math.round(p.stayPerRoomNight * autoRooms(t) * duration.nights);
  const food = Math.round(p.foodPerAdultDay * weightedPeople(t, CHILD_FACTOR.food) * duration.days);
  const local = Math.round(p.localPerAdultDay * weightedPeople(t, CHILD_FACTOR.local) * duration.days);
  const total = flight + stay + food + local;
  const remaining = params.budget - total;
  const fit = remaining >= 0 ? 'fits' : -remaining <= params.budget * TIGHT_MARGIN ? 'tight' : 'over';
  return { destination: d, flight, stay, food, local, total, remaining, fit };
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

export function formatTL(value: number): string {
  return tl.format(value);
}

export function formatNumber(value: number): string {
  return num.format(value);
}
