'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { use, useMemo } from 'react';
import { browser } from 'react-dom';
import { CheckIcon, CloseIcon, ShareIcon } from '@/components/icons';
import { toast } from '@/lib/alerts/toastStore';
import { shortDate } from '@/lib/dates';
import { computeBreakdown, formatTL, getRouteName } from '@/lib/trip/calc';
import { CUSTOM_SCOPES } from '@/lib/trip/destinations';
import { decodeTripPlan } from '@/lib/trip/share';
import { useTripPlan } from '@/lib/trip/store';
import type { RouteChoice, TripPlanState } from '@/lib/trip/types';
import { BudgetCalculator } from './BudgetCalculator';
import { BudgetStickyBar, BudgetSummary } from './BudgetSummary';
import { PrintTripSheet } from './PrintTripSheet';
import { RouteSuggestions } from './RouteSuggestions';
import { TripForm } from './TripForm';

/** Rendered only in the browser: the plan lives in localStorage. Wrap in <Suspense>. */
export function PlanBuilder() {
  use(browser('Seyahat planı tarayıcıda (localStorage) saklanıyor.'));
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, dispatch, breakdown } = useTripPlan();

  const sharedToken = searchParams.get('plan');
  const shared = useMemo(() => (sharedToken ? decodeTripPlan(sharedToken) : null), [sharedToken]);

  const scrollToCalc = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById('hesap')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      ),
    );

  const pick = (route: RouteChoice) => {
    dispatch({ type: 'selectRoute', route });
    // Wait for the calculator to mount, then bring it into view.
    scrollToCalc();
  };

  const dismissShared = () => {
    router.replace('/planla', { scroll: false });
  };

  const applyShared = (plan: TripPlanState) => {
    dispatch({ type: 'replacePlan', plan });
    router.replace('/planla#hesap', { scroll: false });
    toast({
      tone: 'success',
      title: 'Paylaşılan plan yüklendi',
      body: `${getRouteName(plan.route)} planı bütçe hesaplayıcıya aktarıldı.`,
    });
    scrollToCalc();
  };

  return (
    <>
      <div className="flex flex-col gap-8 print:hidden">
        {shared &&
          (shared.ok ? (
            <SharedPlanBanner plan={shared.plan} hasCurrentRoute={state.route != null} onApply={applyShared} onDismiss={dismissShared} />
          ) : (
            <section
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-amber-50 px-5 py-4 text-sm text-amber-900 ring-1 ring-amber-200">
              <p>Paylaşım linki geçersiz veya bozuk; mevcut yerel planın korundu.</p>
              <button
                type="button"
                onClick={dismissShared}
                className="min-h-10 rounded-xl bg-white px-3.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 transition hover:bg-amber-100">
                Kapat
              </button>
            </section>
          ))}

        <TripForm />
        <RouteSuggestions onPick={pick} />

        {state.route && breakdown && (
          <section id="hesap" aria-labelledby="calc-title" className="scroll-mt-24 flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-coral-500">Bütçe hesap makinesi</p>
                <h2 id="calc-title" className="text-2xl font-semibold tracking-tight text-ocean-950">
                  {getRouteName(state.route)}
                </h2>
                <p className="text-sm text-ocean-900/60">
                  {breakdown.duration.days} gün · {breakdown.duration.nights} gece · {breakdown.people} kişi
                  {state.route.kind === 'custom' && ` · ${CUSTOM_SCOPES[state.route.scope].label} ortalamaları`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dispatch({ type: 'clearRoute' })}
                className="min-h-10 rounded-xl px-3 text-sm font-medium text-ocean-700 transition hover:bg-ocean-50">
                Rotayı kapat
              </button>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="flex min-w-0 flex-col gap-4">
                <BudgetCalculator />
                <BudgetStickyBar />
              </div>
              <div id="butce-ozeti" className="min-w-0 scroll-mt-24 lg:sticky lg:top-24">
                <BudgetSummary />
              </div>
            </div>
          </section>
        )}
      </div>

      {state.route && breakdown && <PrintTripSheet state={state} breakdown={breakdown} />}
    </>
  );
}

function SharedPlanBanner({
  plan,
  hasCurrentRoute,
  onApply,
  onDismiss,
}: {
  plan: TripPlanState;
  hasCurrentRoute: boolean;
  onApply: (plan: TripPlanState) => void;
  onDismiss: () => void;
}) {
  const preview = computeBreakdown(plan);
  if (!preview || !plan.route) return null;

  const routeName = getRouteName(plan.route);
  const { dates, travelers } = plan.params;
  const dateLabel =
    dates.mode === 'range' && dates.start && dates.end
      ? `${shortDate(dates.start)} – ${shortDate(dates.end)} (${preview.duration.days} gün · ${preview.duration.nights} gece)`
      : `${preview.duration.days} gün · ${preview.duration.nights} gece`;
  const travelerLabel =
    travelers.children > 0
      ? `${travelers.adults} yetişkin + ${travelers.children} çocuk`
      : `${travelers.adults} yetişkin`;

  return (
    <section
      aria-labelledby="shared-plan-title"
      className="rounded-3xl bg-white p-5 shadow-md ring-2 ring-ocean-300 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ocean-100 text-ocean-700">
            <ShareIcon size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-ocean-700 uppercase">Paylaşılan seyahat planı</p>
            <h2 id="shared-plan-title" className="mt-0.5 text-lg font-semibold text-ocean-950">
              {routeName} · {formatTL(preview.total)}
            </h2>
            <p className="mt-0.5 text-xs text-ocean-900/65">
              {dateLabel} · {travelerLabel}
              {preview.budget != null && ` · Bütçe ${formatTL(preview.budget)}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Paylaşılan plan önizlemesini kapat"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ocean-900/40 transition hover:bg-ocean-50 hover:text-ocean-900">
          <CloseIcon size={18} />
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">Uçuş</dt>
          <dd className="font-mono font-semibold text-ocean-950 tabular-nums">{formatTL(preview.flight.total)}</dd>
        </div>
        <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">Konaklama</dt>
          <dd className="font-mono font-semibold text-ocean-950 tabular-nums">{formatTL(preview.stay.total)}</dd>
        </div>
        <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">Yemek</dt>
          <dd className="font-mono font-semibold text-ocean-950 tabular-nums">
            {preview.food.counted ? formatTL(preview.food.total) : 'Eklenmedi'}
          </dd>
        </div>
        <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
          <dt className="text-ocean-900/50">Ekstralar</dt>
          <dd className="font-mono font-semibold text-ocean-950 tabular-nums">{formatTL(preview.extras.total)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-col gap-3 border-t border-ocean-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ocean-900/60">
          {hasCurrentRoute
            ? 'Mevcut planın henüz değişmedi. Yüklediğinde bu plan tarayıcındaki mevcut planın yerini alır.'
            : 'Bu planı inceleyip kendi bütçe hesaplayıcına tek tıkla yükleyebilirsin.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-11 rounded-xl px-4 text-sm font-medium text-ocean-700 transition hover:bg-ocean-50">
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => onApply(plan)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-coral-500 px-5 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600">
            <CheckIcon size={16} />
            Bu planı yükle
          </button>
        </div>
      </div>
    </section>
  );
}
