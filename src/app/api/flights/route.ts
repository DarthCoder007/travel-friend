/**
 * GET /api/flights?from=ISTANBUL&to=ROM&depart=2027-01-10[&return=2027-01-14]&adults=2&children=0
 *
 * The browser's only door to flight prices (`flightService` calls it), so
 * the provider key stays on the server.
 *
 * - SERPAPI_API_KEY set  → live Google Flights prices via SerpApi ("live").
 * - no key / LIVE_DATA=off / quota or provider error → the sample generator
 *   ("mock") with a `notice` saying why. The page never breaks.
 *
 * Same query string as the /ucuslar page URL (queryToSearchParams).
 */
import type { NextRequest } from 'next/server';
import { queryFromSearchParams, validateQuery, withVerifyUrl } from '@/lib/flights/flightService';
import { searchLiveFlights } from '@/lib/flights/live/serpapiFlights';
import { generateOffers } from '@/lib/flights/mock/generator';
import type { FlightQuery, FlightSearchResult } from '@/lib/flights/types';
import { FAILURE_NOTICE, liveDataStatus, logProviderFailure } from '@/lib/server/serpapi';

export async function GET(request: NextRequest) {
  const parsed = queryFromSearchParams(request.nextUrl.searchParams);
  if (!parsed.from || !parsed.to || !parsed.departDate) {
    return Response.json({ error: 'Eksik arama bilgisi: from, to ve depart gerekli.' }, { status: 400 });
  }
  const query: FlightQuery = {
    from: parsed.from,
    to: parsed.to,
    departDate: parsed.departDate,
    returnDate: parsed.returnDate ?? null,
    adults: parsed.adults ?? 1,
    children: parsed.children ?? 0,
  };
  const invalid = validateQuery(query);
  if (invalid) return Response.json({ error: invalid }, { status: 400 });

  const searchedAt = new Date().toISOString();
  const mock = (notice: string): FlightSearchResult => ({
    query,
    offers: withVerifyUrl(generateOffers(query), query),
    source: 'mock',
    notice,
    searchedAt,
  });

  const status = liveDataStatus();
  let result: FlightSearchResult;
  if (!status.enabled) {
    result = mock(FAILURE_NOTICE[status.reason]);
  } else {
    const live = await searchLiveFlights(query);
    if (live.ok) {
      result = { query, offers: live.offers, source: 'live', searchedAt };
    } else {
      logProviderFailure('api/flights', live);
      result = mock(FAILURE_NOTICE[live.reason]);
    }
  }

  return Response.json(result, { headers: { 'cache-control': 'private, no-store' } });
}
