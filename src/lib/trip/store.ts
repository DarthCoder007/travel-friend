'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { createPersistedStore, isRecord } from '@/lib/store/persistedStore';
import { computeBreakdown, type Breakdown } from './calc';
import { initialTripPlan, tripReducer, type TripAction } from './state';
import type { FlightSelection, RouteChoice, StaySelection, TripPlanState } from './types';

/**
 * The trip plan, kept in localStorage so it survives reloads and is shared by
 * /ucuslar, /konaklama and /planla. Bump `version` when the shape changes.
 */
export const tripPlanStore = createPersistedStore<TripPlanState, TripAction>({
  key: 'travel-friend:trip-plan',
  version: 1,
  initial: initialTripPlan,
  reducer: tripReducer,
  revive(raw) {
    if (!isRecord(raw) || !isRecord(raw.params) || !isRecord(raw.lines)) return null;
    const saved = raw as unknown as TripPlanState;
    return {
      params: { ...initialTripPlan.params, ...saved.params },
      route: saved.route ?? null,
      lines: { ...initialTripPlan.lines, ...saved.lines },
    };
  },
});

export function useTripPlan(): {
  state: TripPlanState;
  dispatch: (action: TripAction) => void;
  breakdown: Breakdown | null;
} {
  const state = useSyncExternalStore(tripPlanStore.subscribe, tripPlanStore.getState, tripPlanStore.getServerState);
  const breakdown = useMemo(() => computeBreakdown(state), [state]);
  return { state, dispatch: tripPlanStore.dispatch, breakdown };
}

function routeFor(
  sel: Pick<FlightSelection | StaySelection, 'destinationId' | 'destinationName' | 'destinationScope'>,
): RouteChoice | null {
  if (sel.destinationId) return { kind: 'preset', destinationId: sel.destinationId };
  if (sel.destinationName) return { kind: 'custom', name: sel.destinationName, scope: sel.destinationScope ?? 'nearby' };
  return null;
}

/**
 * Entry points for the Uçuşlar and Konaklama pages:
 *   sendFlight(selectedFlight); router.push('/planla');
 * Works outside React too (no hook state involved).
 */
export const tripImports = {
  sendFlight(selection: FlightSelection) {
    const { dispatch } = tripPlanStore;
    const route = routeFor(selection);
    if (route) dispatch({ type: 'selectRoute', route });
    if (selection.travelers) dispatch({ type: 'setTravelers', travelers: selection.travelers });
    if (selection.returnAt) {
      dispatch({
        type: 'setDates',
        dates: { mode: 'range', start: selection.departAt.slice(0, 10), end: selection.returnAt.slice(0, 10) },
      });
    }
    dispatch({ type: 'importFlight', selection });
  },
  sendStay(selection: StaySelection) {
    const { dispatch } = tripPlanStore;
    const route = routeFor(selection);
    if (route) dispatch({ type: 'selectRoute', route });
    if (selection.travelers) dispatch({ type: 'setTravelers', travelers: selection.travelers });
    if (selection.checkIn && selection.checkOut) {
      dispatch({ type: 'setDates', dates: { mode: 'range', start: selection.checkIn, end: selection.checkOut } });
    }
    if (selection.rooms != null) dispatch({ type: 'setStayRooms', rooms: selection.rooms });
    dispatch({ type: 'importStay', selection });
  },
};

export function useTripImports() {
  return tripImports;
}
