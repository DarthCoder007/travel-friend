import { isValidIsoDate } from '@/lib/dates';
import { isRecord } from '@/lib/store/persistedStore';
import { CUSTOM_SCOPES, findDestination } from './destinations';
import { initialLines, initialTripPlan } from './state';
import type {
  CostLines,
  CostSource,
  CustomScope,
  DateInput,
  ExtraBasis,
  ExtraItem,
  FlightLine,
  FlightSelection,
  FoodLine,
  FoodStatus,
  RouteChoice,
  StayLine,
  StaySelection,
  Travelers,
  TripPlanState,
} from './types';

const SHARE_VERSION = 1;
const MAX_TOKEN_LENGTH = 8192;
const MAX_EXTRAS = 30;
const MAX_MONEY = 99_999_999;

const CUSTOM_SCOPE_KEYS = new Set<string>(Object.keys(CUSTOM_SCOPES));
const COST_SOURCES = new Set<string>(['estimate', 'manual', 'imported']);
const FOOD_STATUSES = new Set<string>(['pending', 'accepted', 'custom']);
const EXTRA_BASES = new Set<string>(['trip', 'person', 'day', 'person-day']);

function toBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  const pad = (4 - (token.length % 4)) % 4;
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function cleanString(v: unknown, maxLen: number): string | undefined {
  return typeof v === 'string' ? v.trim().slice(0, maxLen) : undefined;
}

function cleanMoney(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
  return Math.min(Math.round(v), MAX_MONEY);
}

function cleanInt(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isInteger(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

function cleanTravelers(v: unknown): Travelers | null {
  if (!isRecord(v)) return null;
  const adults = cleanInt(v.adults, 1, 12);
  const children = cleanInt(v.children, 0, 10);
  if (adults == null || children == null) return null;
  return { adults, children };
}

function cleanDates(v: unknown): DateInput | null {
  if (!isRecord(v)) return null;
  if (v.mode === 'days') {
    const days = v.days == null ? null : cleanInt(v.days, 1, 365);
    return { mode: 'days', days };
  }
  if (v.mode === 'range') {
    const start = typeof v.start === 'string' && (v.start === '' || isValidIsoDate(v.start)) ? v.start : '';
    const end = typeof v.end === 'string' && (v.end === '' || isValidIsoDate(v.end)) ? v.end : '';
    return { mode: 'range', start, end };
  }
  return null;
}

function cleanRoute(v: unknown): RouteChoice | null {
  if (v == null) return null;
  if (!isRecord(v)) return null;
  if (v.kind === 'preset' && typeof v.destinationId === 'string' && findDestination(v.destinationId)) {
    return { kind: 'preset', destinationId: v.destinationId };
  }
  if (v.kind === 'custom' && typeof v.scope === 'string' && CUSTOM_SCOPE_KEYS.has(v.scope)) {
    const name = cleanString(v.name, 40) ?? '';
    return { kind: 'custom', name, scope: v.scope as CustomScope };
  }
  return null;
}

function cleanFlightSelection(v: unknown): FlightSelection | null {
  if (!isRecord(v)) return null;
  const id = cleanString(v.id, 120);
  const airline = cleanString(v.airline, 60);
  const from = cleanString(v.from, 12);
  const to = cleanString(v.to, 12);
  const departAt = cleanString(v.departAt, 32);
  const totalPrice = cleanMoney(v.totalPrice);
  const passengers = cleanInt(v.passengers, 1, 22);
  const stops = cleanInt(v.stops, 0, 5);
  if (!id || !airline || !from || !to || !departAt || totalPrice == null || passengers == null || stops == null) {
    return null;
  }
  const returnAt = v.returnAt == null ? null : (cleanString(v.returnAt, 32) ?? null);
  const travelers = cleanTravelers(v.travelers) ?? undefined;
  const destinationId =
    typeof v.destinationId === 'string' && findDestination(v.destinationId) ? v.destinationId : undefined;
  const destinationName = cleanString(v.destinationName, 40) || undefined;
  const destinationScope =
    typeof v.destinationScope === 'string' && CUSTOM_SCOPE_KEYS.has(v.destinationScope)
      ? (v.destinationScope as CustomScope)
      : undefined;
  return {
    id,
    airline,
    fareName: cleanString(v.fareName, 40) || undefined,
    from,
    to,
    departAt,
    returnAt,
    stops,
    totalPrice,
    passengers,
    travelers,
    destinationId,
    destinationName,
    destinationScope,
  };
}

function cleanStaySelection(v: unknown): StaySelection | null {
  if (!isRecord(v)) return null;
  const id = cleanString(v.id, 120);
  const provider = v.provider === 'airbnb' || v.provider === 'hotel' ? v.provider : null;
  const name = cleanString(v.name, 120);
  const nightlyPrice = cleanMoney(v.nightlyPrice);
  const nights = cleanInt(v.nights, 1, 365);
  const totalPrice = cleanMoney(v.totalPrice);
  if (!id || !provider || !name || nightlyPrice == null || nights == null || totalPrice == null) return null;
  const rooms = v.rooms == null ? undefined : (cleanInt(v.rooms, 1, 10) ?? undefined);
  const checkIn = typeof v.checkIn === 'string' && isValidIsoDate(v.checkIn) ? v.checkIn : undefined;
  const checkOut = typeof v.checkOut === 'string' && isValidIsoDate(v.checkOut) ? v.checkOut : undefined;
  const travelers = cleanTravelers(v.travelers) ?? undefined;
  const destinationId =
    typeof v.destinationId === 'string' && findDestination(v.destinationId) ? v.destinationId : undefined;
  const destinationName = cleanString(v.destinationName, 40) || undefined;
  const destinationScope =
    typeof v.destinationScope === 'string' && CUSTOM_SCOPE_KEYS.has(v.destinationScope)
      ? (v.destinationScope as CustomScope)
      : undefined;
  return {
    id,
    provider,
    name,
    propertyType: cleanString(v.propertyType, 40) || undefined,
    location: cleanString(v.location, 60) || undefined,
    nightlyPrice,
    nights,
    rooms,
    totalPrice,
    checkIn,
    checkOut,
    travelers,
    destinationId,
    destinationName,
    destinationScope,
  };
}

function cleanFlightLine(v: unknown): FlightLine {
  if (!isRecord(v)) return initialLines.flight;
  const imported = cleanFlightSelection(v.imported);
  let source: CostSource =
    typeof v.source === 'string' && COST_SOURCES.has(v.source) ? (v.source as CostSource) : 'estimate';
  if (source === 'imported' && !imported) source = 'estimate';
  return {
    source,
    manualPerAdult: cleanMoney(v.manualPerAdult),
    imported,
  };
}

function cleanStayLine(v: unknown): StayLine {
  if (!isRecord(v)) return initialLines.stay;
  const imported = cleanStaySelection(v.imported);
  let source: CostSource =
    typeof v.source === 'string' && COST_SOURCES.has(v.source) ? (v.source as CostSource) : 'estimate';
  if (source === 'imported' && !imported) source = 'estimate';
  return {
    source,
    manualPerRoomNight: cleanMoney(v.manualPerRoomNight),
    rooms: v.rooms == null ? null : cleanInt(v.rooms, 1, 10),
    imported,
  };
}

function cleanFoodLine(v: unknown): FoodLine {
  if (!isRecord(v)) return initialLines.food;
  const status: FoodStatus =
    typeof v.status === 'string' && FOOD_STATUSES.has(v.status) ? (v.status as FoodStatus) : 'pending';
  return {
    status,
    customPerAdultDay: cleanMoney(v.customPerAdultDay),
  };
}

function cleanExtras(v: unknown): ExtraItem[] {
  if (!Array.isArray(v)) return [];
  const out: ExtraItem[] = [];
  for (let i = 0; i < v.length && out.length < MAX_EXTRAS; i++) {
    const item = v[i];
    if (!isRecord(item)) continue;
    const basis = typeof item.basis === 'string' && EXTRA_BASES.has(item.basis) ? (item.basis as ExtraBasis) : 'trip';
    const id = cleanString(item.id, 80) || `extra-${i + 1}`;
    const label = cleanString(item.label, 40) ?? '';
    out.push({ id, label, amount: cleanMoney(item.amount), basis });
  }
  return out;
}

/** Validate and normalize any untrusted TripPlanState (localStorage or share URL). */
export function sanitizeTripPlan(raw: unknown): TripPlanState | null {
  if (!isRecord(raw) || !isRecord(raw.params) || !isRecord(raw.lines)) return null;
  const dates = cleanDates(raw.params.dates) ?? initialTripPlan.params.dates;
  const travelers = cleanTravelers(raw.params.travelers) ?? initialTripPlan.params.travelers;
  const budget = raw.params.budget === null ? null : (cleanMoney(raw.params.budget) ?? initialTripPlan.params.budget);
  const route = cleanRoute(raw.route);
  const lines: CostLines = {
    flight: cleanFlightLine(raw.lines.flight),
    stay: cleanStayLine(raw.lines.stay),
    food: cleanFoodLine(raw.lines.food),
    extras: cleanExtras(raw.lines.extras),
  };
  return {
    params: { budget, dates, travelers },
    route,
    lines,
  };
}

interface ShareEnvelope {
  v: number;
  plan: TripPlanState;
}

export function encodeTripPlan(plan: TripPlanState): string {
  const payload: ShareEnvelope = { v: SHARE_VERSION, plan };
  return toBase64Url(JSON.stringify(payload));
}

export type DecodeShareResult = { ok: true; plan: TripPlanState } | { ok: false };

export function decodeTripPlan(token: string): DecodeShareResult {
  if (!token || token.length > MAX_TOKEN_LENGTH) return { ok: false };
  const json = fromBase64Url(token);
  if (!json) return { ok: false };
  try {
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.v !== SHARE_VERSION) return { ok: false };
    const plan = sanitizeTripPlan(parsed.plan);
    if (!plan || !plan.route) return { ok: false };
    return { ok: true, plan };
  } catch {
    return { ok: false };
  }
}

export function buildShareUrl(plan: TripPlanState, origin: string): string {
  const url = new URL('/planla', origin);
  url.searchParams.set('plan', encodeTripPlan(plan));
  return url.toString();
}
