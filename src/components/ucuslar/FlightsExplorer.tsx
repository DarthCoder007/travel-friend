'use client';

import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { use, useEffect, useMemo, useState } from 'react';
import { browser } from 'react-dom';
import { CardSkeleton } from '@/components/Skeleton';
import { addDays, isoDate } from '@/lib/dates';
import {
  flightService,
  queryFromSearchParams,
  queryToSearchParams,
  toFlightSelection,
  validateQuery,
} from '@/lib/flights/flightService';
import { findPlace, placeForDestination } from '@/lib/flights/places';
import { analyzeOffers, EMPTY_FILTERS, filterOffers, sortOffers, type OfferFilters } from '@/lib/flights/results';
import { recordSearchPrice } from '@/lib/flights/savedRoutes';
import { AIRLINE_CODES, AIRLINES } from '@/lib/flights/airlines';
import { notifyTriggeredAlerts } from '@/lib/alerts/priceCheck';
import type { AirlineCode, FlightOffer, FlightQuery, FlightSearchResult, SortKey } from '@/lib/flights/types';
import { getDuration } from '@/lib/trip/calc';
import { tripImports, tripPlanStore } from '@/lib/trip/store';
import { FiltersPanel } from './FiltersPanel';
import { FlightCard } from './FlightCard';
import { SaveRouteBar } from './SaveRouteBar';
import { SearchForm, type SearchFormValues } from './SearchForm';

/**
 * Form defaults, in order of priority: URL → current trip plan → sensible defaults.
 */
function initialValues(params: URLSearchParams, today: string): SearchFormValues {
  const url = queryFromSearchParams(params);
  const plan = tripPlanStore.getState();
  const planDest = plan.route?.kind === 'preset' ? placeForDestination(plan.route.destinationId) : undefined;
  const planDuration = getDuration(plan.params.dates);
  const planRange =
    plan.params.dates.mode === 'range' && plan.params.dates.start >= today ? plan.params.dates : null;

  const departDate = url.departDate ?? planRange?.start ?? addDays(today, 14);
  const tripDays = planDuration.valid ? Math.max(planDuration.days - 1, 1) : 3;
  return {
    from: url.from ?? 'ISTANBUL',
    to: url.to ?? planDest?.id ?? null,
    departDate,
    returnDate: url.returnDate ?? planRange?.end ?? addDays(departDate, tripDays),
    oneWay: url.oneWay ?? false,
    adults: url.adults ?? plan.params.travelers.adults,
    children: url.children ?? plan.params.travelers.children,
  };
}

/** Rendered only in the browser (reads localStorage + the URL). Wrap in <Suspense>. */
export function FlightsExplorer() {
  use(browser('Uçuş araması tarayıcıdaki plan ve URL ile başlatılıyor.'));
  const searchParams = useSearchParams();
  const key = searchParams.toString();
  const today = isoDate(new Date());
  const initial = initialValues(searchParams, today);

  // A complete, valid query in the URL starts a search right away.
  const urlQuery: FlightQuery | null =
    initial.to && searchParams.has('depart')
      ? {
          from: initial.from,
          to: initial.to,
          departDate: initial.departDate,
          returnDate: initial.oneWay ? null : initial.returnDate,
          adults: initial.adults,
          children: initial.children,
        }
      : null;
  const autoQuery = urlQuery && !validateQuery(urlQuery) ? urlQuery : null;

  // Coming from the Kampanya Radarı: highlight it and pre-filter its airline.
  const campaignId = searchParams.get('campaign');
  const campaignAirline = searchParams.get('airline') as AirlineCode | null;
  const campaign =
    campaignId && campaignAirline && AIRLINE_CODES.includes(campaignAirline)
      ? { id: campaignId, airline: campaignAirline }
      : null;

  // Remount on every new URL so form + results start fresh.
  return (
    <FlightsView key={key} urlKey={key} initial={initial} today={today} autoQuery={autoQuery} campaign={campaign} />
  );
}

type Status = 'idle' | 'loading' | 'done' | 'error';

function FlightsView({
  urlKey,
  initial,
  today,
  autoQuery,
  campaign,
}: {
  urlKey: string;
  initial: SearchFormValues;
  today: string;
  autoQuery: FlightQuery | null;
  campaign: { id: string; airline: AirlineCode } | null;
}) {
  const router = useRouter();
  // Captured once per mount (the parent remounts us on every new URL).
  const [startQuery] = useState(autoQuery);
  const [status, setStatus] = useState<Status>(startQuery ? 'loading' : 'idle');
  const [result, setResult] = useState<FlightSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('recommended');
  const [filters, setFilters] = useState<OfferFilters>(
    campaign ? { ...EMPTY_FILTERS, airlines: [campaign.airline] } : EMPTY_FILTERS,
  );

  const run = (q: FlightQuery, signal?: AbortSignal) =>
    flightService.search(q, { signal }).then(
      (res) => {
        setResult(res);
        setStatus('done');
        recordSearchPrice(res.query, res.offers.length ? analyzeOffers(res.offers).minPrice : null);
        notifyTriggeredAlerts(); // a saved route may just have dropped under its target
      },
      (err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Arama sırasında bir sorun oluştu.');
        setStatus('error');
      },
    );

  useEffect(() => {
    if (!startQuery) return;
    const controller = new AbortController();
    run(startQuery, controller.signal);
    return () => controller.abort();
  }, [startQuery]);

  const onSearch = (q: FlightQuery) => {
    const next = queryToSearchParams(q).toString();
    if (next === urlKey) {
      // Same URL → no remount; search again in place.
      setStatus('loading');
      run(q);
      return;
    }
    // The URL is the source of truth: shareable, and the back button works.
    router.push(`/ucuslar?${next}`, { scroll: false });
  };

  const highlights = useMemo(() => analyzeOffers(result?.offers ?? []), [result]);
  const visible = useMemo(
    () => sortOffers(filterOffers(result?.offers ?? [], filters), sort, highlights),
    [result, filters, sort, highlights],
  );

  const sendToPlan = (offerId: string) => {
    if (!result) return;
    const offer = result.offers.find((o) => o.id === offerId);
    if (!offer) return;
    tripImports.sendFlight(toFlightSelection(offer, result.query));
    router.push('/planla#hesap');
  };

  const q = result?.query ?? autoQuery;
  const from = findPlace(q?.from);
  const to = findPlace(q?.to);
  const passengers = q ? q.adults + q.children : 0;

  return (
    <div className="flex flex-col gap-6">
      <SearchForm initial={initial} today={today} busy={status === 'loading'} onSearch={onSearch} />

      {status === 'idle' && (
        <p className="rounded-3xl border-2 border-dashed border-ocean-200 bg-white/60 px-6 py-10 text-center text-sm text-ocean-900/60">
          Nereye gitmek istediğini seç ve <strong className="text-ocean-800">Uçuşları Kıyasla</strong>’ya bas. THY, Pegasus,
          AJet ve SunExpress seçeneklerini yan yana göstereceğiz.
        </p>
      )}

      {status === 'error' && (
        <p role="alert" className="rounded-2xl bg-coral-50 px-4 py-3 text-sm text-coral-700 ring-1 ring-coral-200">
          {error}
        </p>
      )}

      {(status === 'loading' || status === 'done') && q && (
        <section aria-labelledby="results-title" aria-busy={status === 'loading'} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="results-title" className="text-lg font-semibold text-ocean-950">
                {from?.city} → {to?.city}
              </h2>
              <p className="text-sm text-ocean-900/60">
                {status === 'loading'
                  ? 'Havayolları taranıyor…'
                  : `${visible.length} / ${result?.offers.length ?? 0} uçuş · ${passengers} yolcu · ${
                      q.returnDate ? 'gidiş-dönüş' : 'tek yön'
                    }`}
                {result && <DataSourceBadge source={result.source} notice={result.notice} />}
              </p>
            </div>
            {status === 'done' && result && (
              <SaveRouteBar query={result.query} cheapest={result.offers.length ? highlights.minPrice : null} />
            )}
          </div>

          {status === 'done' && result && campaign && <CampaignBanner campaign={campaign} offers={result.offers} live={result.source === 'live'} />}

          {status === 'loading' ? (
            <div className="flex flex-col gap-4">
              <CardSkeleton className="h-56" />
              <CardSkeleton className="h-56" />
              <CardSkeleton className="h-56" />
            </div>
          ) : result && result.offers.length === 0 ? (
            <p className="rounded-3xl bg-white px-6 py-10 text-center text-sm text-ocean-900/60 ring-1 ring-ocean-100">
              Bu rotada uçuş bulunamadı. Farklı bir tarih ya da yakındaki bir havalimanını dene.
            </p>
          ) : (
            result && (
              <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <div className="lg:sticky lg:top-24">
                  <FiltersPanel
                    offers={result.offers}
                    minPrice={highlights.minPrice}
                    maxPrice={highlights.maxPrice}
                    filters={filters}
                    sort={sort}
                    onFilters={setFilters}
                    onSort={setSort}
                  />
                </div>
                <ul className="flex flex-col gap-4">
                  {visible.map((o) => (
                    <li key={o.id}>
                      <FlightCard
                        offer={o}
                        passengers={passengers}
                        cheapest={o.id === highlights.cheapestId}
                        fastest={o.id === highlights.fastestId}
                        onSend={() => sendToPlan(o.id)}
                      />
                    </li>
                  ))}
                  {visible.length === 0 && (
                    <li className="rounded-3xl bg-white px-6 py-10 text-center text-sm text-ocean-900/60 ring-1 ring-ocean-100">
                      Filtrelere uyan uçuş yok.{' '}
                      <button
                        type="button"
                        onClick={() => setFilters(EMPTY_FILTERS)}
                        className="font-semibold text-ocean-700 underline underline-offset-2">
                        Filtreleri temizle
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}

function CampaignBanner({
  campaign,
  offers,
  live,
}: {
  campaign: { id: string; airline: AirlineCode };
  offers: FlightOffer[];
  live: boolean;
}) {
  const matched = offers.filter((o) => o.campaign?.id === campaign.id);
  const info = matched[0]?.campaign;
  const name = AIRLINES[campaign.airline].short;
  if (live) {
    // Live prices are what the airline sells today; the radar's sample campaigns are not applied to them.
    return (
      <div className="rounded-2xl bg-ocean-50 px-4 py-3 text-sm text-ocean-800 ring-1 ring-ocean-100">
        Liste {name} uçuşlarına filtrelendi. Canlı fiyatlar havayolunun güncel satış fiyatlarıdır; kampanya koşullarını
        ve varsa promosyon kodunu satın alırken kontrol et.{' '}
        <Link href="/kampanyalar" className="font-semibold underline underline-offset-2">
          Kampanya Radarı
        </Link>
      </div>
    );
  }
  return matched.length > 0 && info ? (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-coral-50 px-4 py-3 ring-1 ring-coral-200">
      <p className="text-sm text-coral-800">
        <strong>
          {name} · {info.title}
        </strong>{' '}
        — {matched.length} uçuşta kampanya fiyatı uygulandı ({info.label}). Liste {name} uçuşlarına filtrelendi.
      </p>
      <Link href="/kampanyalar" className="text-xs font-semibold text-coral-700 underline-offset-2 hover:underline">
        Kampanya Radarı
      </Link>
    </div>
  ) : (
    <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
      Bu aramada {name} kampanya fiyatı bulunamadı; tarih, gün veya rota kampanya koşullarına uymuyor olabilir.{' '}
      <Link href="/kampanyalar" className="font-semibold underline underline-offset-2">
        Koşullara bak
      </Link>
    </div>
  );
}
