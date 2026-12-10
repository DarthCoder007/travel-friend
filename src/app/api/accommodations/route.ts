/**
 * GET /api/accommodations?city=roma&checkin=2027-01-10&checkout=2027-01-14&adults=2&children=0&rooms=1
 *
 * The browser's only door to stay prices (`accommodationService` calls it),
 * so the provider key stays on the server.
 *
 * - SERPAPI_API_KEY set  → live Google Hotels prices via SerpApi ("live"):
 *   hotels + vacation rentals.
 * - no key / LIVE_DATA=off / quota or provider error → the sample generator
 *   ("mock") with a `notice` saying why. The page never breaks.
 *
 * Same query string as the /konaklama page URL (stayQueryToSearchParams).
 */
import type { NextRequest } from 'next/server';
import { stayQueryFromSearchParams, validateStayQuery } from '@/lib/stays/accommodationService';
import { searchLiveStays } from '@/lib/stays/live/serpapiStays';
import { generateStayOffers } from '@/lib/stays/mock/generator';
import type { StayQuery, StaySearchResult } from '@/lib/stays/types';
import { FAILURE_NOTICE, liveDataStatus, logProviderFailure } from '@/lib/server/serpapi';

export async function GET(request: NextRequest) {
  const parsed = stayQueryFromSearchParams(request.nextUrl.searchParams);
  if (!parsed.city || !parsed.checkIn || !parsed.checkOut) {
    return Response.json({ error: 'Eksik arama bilgisi: city, checkin ve checkout gerekli.' }, { status: 400 });
  }
  const query: StayQuery = {
    city: parsed.city,
    checkIn: parsed.checkIn,
    checkOut: parsed.checkOut,
    adults: parsed.adults ?? 2,
    children: parsed.children ?? 0,
    rooms: parsed.rooms ?? 1,
  };
  const invalid = validateStayQuery(query);
  if (invalid) return Response.json({ error: invalid }, { status: 400 });

  const searchedAt = new Date().toISOString();
  const mock = (notice: string): StaySearchResult => ({
    query,
    ...generateStayOffers(query),
    source: 'mock',
    notice,
    searchedAt,
  });

  const status = liveDataStatus();
  let result: StaySearchResult;
  if (!status.enabled) {
    result = mock(FAILURE_NOTICE[status.reason]);
  } else {
    const live = await searchLiveStays(query);
    if (live.ok) {
      result = { query, offers: live.offers, tooSmall: 0, source: 'live', searchedAt };
    } else {
      logProviderFailure('api/accommodations', live);
      result = mock(FAILURE_NOTICE[live.reason]);
    }
  }

  return Response.json(result, { headers: { 'cache-control': 'private, no-store' } });
}
