/**
 * Pure campaign rules, safe on server and client:
 * status, labels, which flights a campaign applies to and how a search
 * for it is built.
 */
import { addDays, daysBetween } from '@/lib/dates';
import type { AirlineCode } from '@/lib/flights/types';
import type { CustomScope } from '@/lib/trip/types';
import type { Campaign, CampaignStatus } from './types';

export function campaignStatus(c: Campaign, today: string): CampaignStatus {
  if (today < c.bookingStart) return 'upcoming';
  if (today > c.bookingEnd) return 'expired';
  return 'active';
}

/** Days left to book (0 = last day). */
export function daysLeft(c: Campaign, today: string): number {
  return daysBetween(today, c.bookingEnd);
}

export function discountLabel(c: Campaign): { big: string; small: string } {
  const tl = (n: number) => n.toLocaleString('tr-TR');
  switch (c.kind) {
    case 'percent':
      return { big: `%${c.value}`, small: 'indirim' };
    case 'from-price':
      return { big: `${tl(c.value)} TL`, small: '’den başlayan' };
    case 'fixed-off':
      return { big: `${tl(c.value)} TL`, small: 'indirim' };
  }
}

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export interface FlightContext {
  airline: AirlineCode;
  from: string; // place id
  to: string; // place id
  routeScope: CustomScope;
  departDate: string;
  returnDate: string | null;
  today: string;
}

/** The campaign that prices this trip, if any (best value wins). */
export function campaignForFlight(campaigns: Campaign[], ctx: FlightContext): Campaign | null {
  const matches = campaigns.filter(
    (c) =>
      c.airline === ctx.airline &&
      !c.eligibility &&
      campaignStatus(c, ctx.today) === 'active' &&
      c.scopes.includes(ctx.routeScope) &&
      (c.destinations.length === 0 || c.destinations.includes(ctx.to)) &&
      (c.origins.length === 0 || c.origins.includes(ctx.from)) &&
      ctx.departDate >= c.travelStart &&
      ctx.departDate <= c.travelEnd &&
      (!ctx.returnDate || ctx.returnDate <= c.travelEnd) &&
      (c.weekdays.length === 0 || c.weekdays.includes(weekday(ctx.departDate))),
  );
  // Prefer the biggest percentage, then the rest.
  return matches.sort((a, b) => (b.kind === 'percent' ? b.value : 0) - (a.kind === 'percent' ? a.value : 0))[0] ?? null;
}

/** Discounted one-way leg fare. `first` marks the first leg (fixed amounts apply once per ticket). */
export function discountedFare(fare: number, c: Campaign, first: boolean): number {
  switch (c.kind) {
    case 'percent':
      return fare * (1 - c.value / 100);
    case 'from-price':
      // "…'den başlayan": the cheapest seats sit at the advertised price.
      return Math.max(c.value, fare * 0.72);
    case 'fixed-off':
      return first ? Math.max(fare * 0.4, fare - c.value) : fare;
  }
}

const SCOPE_FALLBACK: Record<CustomScope, string> = {
  domestic: 'AYT',
  nearby: 'TBS',
  europe: 'FCO',
  longhaul: 'DXB',
};

/**
 * /ucuslar query for a campaign: a date inside the travel window (≥ a week
 * ahead, on an allowed weekday) and a 4-night round trip when it fits.
 * Passengers are left out so the flights page uses the plan's travellers.
 */
export function campaignSearchParams(c: Campaign, destination: string | undefined, today: string): URLSearchParams {
  let depart = c.travelStart > addDays(today, 7) ? c.travelStart : addDays(today, 7);
  for (let i = 0; i < 7 && c.weekdays.length > 0 && !c.weekdays.includes(weekday(depart)); i++) {
    depart = addDays(depart, 1);
  }
  if (depart > c.travelEnd) depart = c.travelEnd;
  const ret = addDays(depart, 4);

  const p = new URLSearchParams({
    from: c.origins.includes('ISTANBUL') || c.origins.length === 0 ? 'ISTANBUL' : c.origins[0],
    to: destination ?? c.destinations[0] ?? SCOPE_FALLBACK[c.scopes[0] ?? 'domestic'],
    depart,
  });
  if (ret <= c.travelEnd) p.set('return', ret);
  p.set('campaign', c.id);
  p.set('airline', c.airline);
  return p;
}
