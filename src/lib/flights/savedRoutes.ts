'use client';

import { useSyncExternalStore } from 'react';
import { createPersistedStore, isRecord } from '@/lib/store/persistedStore';
import type { FlightQuery } from './types';

/**
 * Saved routes + price alerts, kept in localStorage.
 *
 * The notification step only needs `getTriggeredAlerts(routes)` plus the
 * `markNotified` action: every search records the cheapest price it saw
 * (`recordPrice`), and an alert fires when that price is at or below
 * the target and hasn't been notified for that price yet.
 */

export interface PricePoint {
  at: string; // ISO
  price: number;
}

export interface PriceAlert {
  enabled: boolean;
  targetPrice: number | null;
  /** Price we last notified about — avoids repeating the same alert. */
  notifiedPrice: number | null;
  notifiedAt: string | null;
}

export interface SavedRoute {
  id: string; // = routeKey(query)
  query: FlightQuery;
  createdAt: string;
  /** Cheapest total price from the latest search. */
  currentPrice: number | null;
  /** Price when the route was saved. */
  initialPrice: number | null;
  lowestPrice: number | null;
  checkedAt: string | null;
  history: PricePoint[];
  alert: PriceAlert;
}

export interface SavedRoutesState {
  routes: SavedRoute[];
}

export type SavedRoutesAction =
  | { type: 'save'; query: FlightQuery; price: number | null; targetPrice: number | null; at: string }
  | { type: 'remove'; id: string }
  /** `simulated` (test button) only moves the current price, never history or the lowest price. */
  | { type: 'recordPrice'; id: string; price: number; at: string; simulated?: boolean }
  | { type: 'setTarget'; id: string; targetPrice: number | null }
  | { type: 'toggleAlert'; id: string; enabled: boolean }
  | { type: 'markNotified'; id: string; at: string };

const HISTORY_LIMIT = 30;

export function routeKey(q: FlightQuery): string {
  return [q.from, q.to, q.departDate, q.returnDate ?? 'oneway', q.adults, q.children].join('|');
}

/** Default target: ~10 % under today's cheapest price, rounded to 100 TL. */
export function suggestTarget(price: number): number {
  return Math.floor((price * 0.9) / 100) * 100;
}

function patch(state: SavedRoutesState, id: string, fn: (r: SavedRoute) => SavedRoute): SavedRoutesState {
  let changed = false;
  const routes = state.routes.map((r) => {
    if (r.id !== id) return r;
    changed = true;
    return fn(r);
  });
  return changed ? { routes } : state;
}

function reducer(state: SavedRoutesState, action: SavedRoutesAction): SavedRoutesState {
  switch (action.type) {
    case 'save': {
      const id = routeKey(action.query);
      if (state.routes.some((r) => r.id === id)) return state;
      const now = action.at;
      const route: SavedRoute = {
        id,
        query: action.query,
        createdAt: now,
        currentPrice: action.price,
        initialPrice: action.price,
        lowestPrice: action.price,
        checkedAt: action.price == null ? null : now,
        history: action.price == null ? [] : [{ at: now, price: action.price }],
        alert: { enabled: action.targetPrice != null, targetPrice: action.targetPrice, notifiedPrice: null, notifiedAt: null },
      };
      return { routes: [route, ...state.routes] };
    }
    case 'remove':
      return { routes: state.routes.filter((r) => r.id !== action.id) };
    case 'recordPrice':
      if (action.simulated) {
        return patch(state, action.id, (r) => ({ ...r, currentPrice: action.price, checkedAt: action.at }));
      }
      return patch(state, action.id, (r) => ({
        ...r,
        currentPrice: action.price,
        lowestPrice: r.lowestPrice == null ? action.price : Math.min(r.lowestPrice, action.price),
        checkedAt: action.at,
        history: [...r.history, { at: action.at, price: action.price }].slice(-HISTORY_LIMIT),
      }));
    case 'setTarget':
      return patch(state, action.id, (r) => ({
        ...r,
        alert: { ...r.alert, targetPrice: action.targetPrice, notifiedPrice: null, notifiedAt: null },
      }));
    case 'toggleAlert':
      return patch(state, action.id, (r) => ({ ...r, alert: { ...r.alert, enabled: action.enabled } }));
    case 'markNotified':
      return patch(state, action.id, (r) => ({
        ...r,
        alert: { ...r.alert, notifiedPrice: r.currentPrice, notifiedAt: action.at },
      }));
  }
}

export const savedRoutesStore = createPersistedStore<SavedRoutesState, SavedRoutesAction>({
  key: 'travel-friend:saved-routes',
  version: 1,
  initial: { routes: [] },
  reducer,
  revive(raw) {
    if (!isRecord(raw) || !Array.isArray(raw.routes)) return null;
    const routes = (raw.routes as unknown[]).filter(
      (r): r is SavedRoute => isRecord(r) && typeof r.id === 'string' && isRecord(r.query) && isRecord(r.alert),
    );
    return { routes };
  },
});

export function useSavedRoutes() {
  const state = useSyncExternalStore(savedRoutesStore.subscribe, savedRoutesStore.getState, savedRoutesStore.getServerState);
  return { routes: state.routes, dispatch: savedRoutesStore.dispatch };
}

/* ---------------- alert evaluation (for the notification step) ---------------- */

export function isBelowTarget(r: SavedRoute): boolean {
  return r.alert.targetPrice != null && r.currentPrice != null && r.currentPrice <= r.alert.targetPrice;
}

/** Alerts that should notify now. */
export function getTriggeredAlerts(routes: SavedRoute[]): SavedRoute[] {
  return routes.filter(
    (r) =>
      r.alert.enabled &&
      isBelowTarget(r) &&
      (r.alert.notifiedPrice == null || (r.currentPrice ?? Infinity) < r.alert.notifiedPrice),
  );
}

/** Call after every search so saved routes keep a price history. */
export function recordSearchPrice(query: FlightQuery, cheapest: number | null) {
  if (cheapest == null) return;
  const id = routeKey(query);
  if (!savedRoutesStore.getState().routes.some((r) => r.id === id)) return;
  savedRoutesStore.dispatch({ type: 'recordPrice', id, price: cheapest, at: new Date().toISOString() });
}
