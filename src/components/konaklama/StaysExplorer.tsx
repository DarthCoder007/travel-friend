'use client';

import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { useRouter, useSearchParams } from 'next/navigation';
import { use, useEffect, useMemo, useState } from 'react';
import { browser } from 'react-dom';
import { CardSkeleton } from '@/components/Skeleton';
import { Segmented } from '@/components/ui/fields';
import { addDays, daysBetween, isoDate, shortDate } from '@/lib/dates';
import {
  accommodationService,
  stayQueryFromSearchParams,
  stayQueryToSearchParams,
  toStaySelection,
  validateStayQuery,
} from '@/lib/stays/accommodationService';
import { findStayCity, stayCityForRoute } from '@/lib/stays/cities';
import {
  analyzeStays,
  EMPTY_STAY_FILTERS,
  filterStays,
  sortStays,
  type ProviderFilter,
  type StayFilters,
} from '@/lib/stays/results';
import type { StayQuery, StaySearchResult, StaySortKey } from '@/lib/stays/types';
import { autoRooms } from '@/lib/trip/calc';
import { tripImports, tripPlanStore } from '@/lib/trip/store';
import { StayCard } from './StayCard';
import { StayFiltersPanel } from './StayFiltersPanel';
import { StaySearchForm, type StayFormValues } from './StaySearchForm';

/** Form defaults, in order of priority: URL → current trip plan → sensible defaults. */
function initialValues(params: URLSearchParams, today: string): { values: StayFormValues; fromPlan: boolean } {
  const url = stayQueryFromSearchParams(params);
  const plan = tripPlanStore.getState();
  const planCity = stayCityForRoute(plan.route);
  const { dates, travelers } = plan.params;
  const planRange =
    dates.mode === 'range' && dates.start >= today && dates.end > dates.start ? dates : null;
  const planNights = dates.mode === 'days' && dates.days && dates.days > 1 ? dates.days - 1 : 3;

  const checkIn = url.checkIn ?? planRange?.start ?? addDays(today, 14);
  const adults = url.adults ?? travelers.adults;
  return {
    values: {
      city: url.city ?? planCity?.id ?? null,
      checkIn,
      checkOut: url.checkOut ?? planRange?.end ?? addDays(checkIn, planNights),
      adults,
      children: url.children ?? travelers.children,
      rooms: Math.min(url.rooms ?? plan.lines.stay.rooms ?? autoRooms(travelers), adults),
    },
    fromPlan: !url.city && !!planCity,
  };
}

/** Rendered only in the browser (reads localStorage + the URL). Wrap in <Suspense>. */
export function StaysExplorer() {
  use(browser('Konaklama araması tarayıcıdaki plan ve URL ile başlatılıyor.'));
  const searchParams = useSearchParams();
  const key = searchParams.toString();
  const today = isoDate(new Date());
  const { values, fromPlan } = initialValues(searchParams, today);

  // A complete, valid query in the URL starts a search right away.
  const urlQuery: StayQuery | null =
    values.city && searchParams.has('checkin') && searchParams.has('checkout')
      ? { ...values, city: values.city }
      : null;
  const autoQuery = urlQuery && !validateStayQuery(urlQuery) ? urlQuery : null;

  // Remount on every new URL so form + results start fresh.
  return <StaysView key={key} urlKey={key} initial={values} fromPlan={fromPlan} today={today} autoQuery={autoQuery} />;
}

type Status = 'idle' | 'loading' | 'done' | 'error';

function StaysView({
  urlKey,
  initial,
  fromPlan,
  today,
  autoQuery,
}: {
  urlKey: string;
  initial: StayFormValues;
  fromPlan: boolean;
  today: string;
  autoQuery: StayQuery | null;
}) {
  const router = useRouter();
  // Captured once per mount (the parent remounts us on every new URL).
  const [startQuery] = useState(autoQuery);
  const [status, setStatus] = useState<Status>(startQuery ? 'loading' : 'idle');
  const [result, setResult] = useState<StaySearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<StaySortKey>('recommended');
  const [filters, setFilters] = useState<StayFilters>(EMPTY_STAY_FILTERS);

  const run = (q: StayQuery, signal?: AbortSignal) =>
    accommodationService.search(q, { signal }).then(
      (res) => {
        setResult(res);
        setStatus('done');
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

  const onSearch = (q: StayQuery) => {
    const next = stayQueryToSearchParams(q).toString();
    if (next === urlKey) {
      setStatus('loading');
      run(q);
      return;
    }
    // The URL is the source of truth: shareable, and the back button works.
    router.push(`/konaklama?${next}`, { scroll: false });
  };

  const offers = useMemo(() => result?.offers ?? [], [result]);
  const highlights = useMemo(() => analyzeStays(offers), [offers]);
  const visible = useMemo(() => sortStays(filterStays(offers, filters), sort, highlights), [offers, filters, sort, highlights]);
  const counts = useMemo(
    () => ({
      all: offers.length,
      airbnb: offers.filter((o) => o.listing.provider === 'airbnb').length,
      hotel: offers.filter((o) => o.listing.provider === 'hotel').length,
    }),
    [offers],
  );

  const sendToPlan = (listingId: string) => {
    if (!result) return;
    const offer = result.offers.find((o) => o.listing.id === listingId);
    if (!offer) return;
    tripImports.sendStay(toStaySelection(offer, result.query));
    router.push('/planla#hesap');
  };

  const q = result?.query ?? startQuery;
  const city = findStayCity(q?.city);
  const nights = q ? daysBetween(q.checkIn, q.checkOut) : 0;

  const providerTabs = [
    { value: 'all', label: `Tümü (${counts.all})` },
    { value: 'airbnb', label: `${result?.source === 'live' ? 'Sadece Kiralık Evler' : 'Sadece Airbnb'} (${counts.airbnb})` },
    { value: 'hotel', label: `Sadece Oteller (${counts.hotel})` },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <StaySearchForm initial={initial} today={today} busy={status === 'loading'} fromPlan={fromPlan} onSearch={onSearch} />

      {status === 'idle' && (
        <p className="rounded-3xl border-2 border-dashed border-ocean-200 bg-white/60 px-6 py-10 text-center text-sm text-ocean-900/60">
          Şehri ve tarihleri seç, <strong className="text-ocean-800">Konaklamaları Kıyasla</strong>’ya bas. Airbnb evleri ve
          otelleri gecelik ve toplam fiyatlarıyla yan yana göstereceğiz.
        </p>
      )}

      {status === 'error' && (
        <p role="alert" className="rounded-2xl bg-coral-50 px-4 py-3 text-sm text-coral-700 ring-1 ring-coral-200">
          {error}
        </p>
      )}

      {(status === 'loading' || status === 'done') && q && (
        <section aria-labelledby="stay-results-title" aria-busy={status === 'loading'} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="stay-results-title" className="text-lg font-semibold text-ocean-950">
                {city?.name} konaklamaları
              </h2>
              <p className="text-sm text-ocean-900/60">
                {shortDate(q.checkIn, true)} – {shortDate(q.checkOut, true)} · {nights} gece · {q.adults + q.children} misafir ·{' '}
                {q.rooms} oda
                {result && <DataSourceBadge source={result.source} notice={result.notice} />}
              </p>
            </div>
            {status === 'done' && offers.length > 0 && (
              <div className="max-w-full overflow-x-auto">
                <Segmented<ProviderFilter>
                  label="Konaklama türü"
                  value={filters.provider}
                  options={providerTabs}
                  onChange={(provider) => setFilters({ ...filters, provider })}
                />
              </div>
            )}
          </div>

          {status === 'loading' ? (
            <div className="flex flex-col gap-4">
              <CardSkeleton className="h-52" />
              <CardSkeleton className="h-52" />
              <CardSkeleton className="h-52" />
            </div>
          ) : result && offers.length === 0 ? (
            <p className="rounded-3xl bg-white px-6 py-10 text-center text-sm text-ocean-900/60 ring-1 ring-ocean-100">
              Bu misafir ve oda sayısına uygun konaklama bulunamadı. Oda sayısını artırmayı dene.
            </p>
          ) : (
            result && (
              <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
                <div className="lg:sticky lg:top-24">
                  <StayFiltersPanel
                    minNightly={highlights.minNightly}
                    maxNightly={highlights.maxNightly}
                    filters={filters}
                    sort={sort}
                    onFilters={setFilters}
                    onSort={setSort}
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-ocean-900/60" aria-live="polite">
                    {visible.length} / {offers.length} konaklama
                    {result.tooSmall > 0 && (
                      <span className="text-ocean-900/40">
                        {' '}
                        · {result.tooSmall} ilan {q.adults + q.children} misafir / {q.rooms} oda için uygun olmadığından
                        gizlendi
                      </span>
                    )}
                  </p>
                  <ul className="flex flex-col gap-4">
                    {visible.map((o) => (
                      <li key={o.listing.id}>
                        <StayCard
                          offer={o}
                          cheapest={o.listing.id === highlights.cheapestId}
                          topRated={o.listing.id === highlights.topRatedId}
                          onSend={() => sendToPlan(o.listing.id)}
                        />
                      </li>
                    ))}
                    {visible.length === 0 && (
                      <li className="rounded-3xl bg-white px-6 py-10 text-center text-sm text-ocean-900/60 ring-1 ring-ocean-100">
                        Filtrelere uyan konaklama yok.{' '}
                        <button
                          type="button"
                          onClick={() => setFilters(EMPTY_STAY_FILTERS)}
                          className="font-semibold text-ocean-700 underline underline-offset-2">
                          Filtreleri temizle
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}
