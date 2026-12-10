'use client';

import { use } from 'react';
import { browser } from 'react-dom';
import { useTripPlan } from '@/lib/trip/store';
import { getRouteName } from '@/lib/trip/calc';
import { CUSTOM_SCOPES } from '@/lib/trip/destinations';
import type { RouteChoice } from '@/lib/trip/types';
import { BudgetCalculator } from './BudgetCalculator';
import { BudgetStickyBar, BudgetSummary } from './BudgetSummary';
import { RouteSuggestions } from './RouteSuggestions';
import { TripForm } from './TripForm';

/** Rendered only in the browser: the plan lives in localStorage. Wrap in <Suspense>. */
export function PlanBuilder() {
  use(browser('Seyahat planı tarayıcıda (localStorage) saklanıyor.'));
  const { state, dispatch, breakdown } = useTripPlan();

  const pick = (route: RouteChoice) => {
    dispatch({ type: 'selectRoute', route });
    // Wait for the calculator to mount, then bring it into view.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById('hesap')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      ),
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <TripForm />
      <RouteSuggestions onPick={pick} />

      {state.route && breakdown && (
        <section id="hesap" aria-labelledby="calc-title" className="scroll-mt-24 flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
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
            <div className="flex flex-col gap-4">
              <BudgetCalculator />
              <BudgetStickyBar />
            </div>
            <div id="butce-ozeti" className="scroll-mt-24 lg:sticky lg:top-24">
              <BudgetSummary />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
