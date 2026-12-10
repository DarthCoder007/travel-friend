'use client';

import { isoDate, shortDate } from '@/lib/dates';
import { flightService, queryToSearchParams } from '@/lib/flights/flightService';
import { findPlace } from '@/lib/flights/places';
import { getTriggeredAlerts, savedRoutesStore, type SavedRoute } from '@/lib/flights/savedRoutes';
import { formatTL } from '@/lib/trip/calc';
import { alertsStore } from './notificationsStore';
import { notify } from './notify';

/**
 * Price checks for saved routes, run in the browser:
 * - by the user ("Fiyatları Şimdi Kontrol Et" / "İndirim Simüle Et"),
 * - by <AlertScheduler> while the app is open,
 * - after every flight search (FlightsExplorer).
 * The server-side twin is drafted in src/app/api/cron/price-alerts/route.ts.
 */

export interface CheckSummary {
  checked: number;
  skipped: number; // past departure dates
  triggered: number;
}

function routeTitle(r: SavedRoute): string {
  return `${findPlace(r.query.from)?.city ?? r.query.from} → ${findPlace(r.query.to)?.city ?? r.query.to}`;
}

/** Notify every alert whose price is at/below target and not yet notified at this price; then mark it. */
export function notifyTriggeredAlerts(): number {
  const triggered = getTriggeredAlerts(savedRoutesStore.getState().routes);
  const at = new Date().toISOString();
  for (const r of triggered) {
    const q = r.query;
    const dates = q.returnDate ? `${shortDate(q.departDate)} – ${shortDate(q.returnDate)}` : `${shortDate(q.departDate)} · tek yön`;
    notify({
      kind: 'price-drop',
      title: `Fiyat düştü: ${routeTitle(r)}`,
      body: `${formatTL(r.currentPrice ?? 0)} · hedefin ${formatTL(r.alert.targetPrice ?? 0)} · ${dates} · ${q.adults + q.children} yolcu`,
      href: `/ucuslar?${queryToSearchParams(q).toString()}`,
      tag: `price-${r.id}`,
    });
    savedRoutesStore.dispatch({ type: 'markNotified', id: r.id, at });
  }
  return triggered.length;
}

let running: Promise<CheckSummary> | null = null;

/**
 * Re-price saved routes. With `simulateDrop`, skip the search and push each
 * alert's price a little under its target — handy to test the whole chain.
 * With `onlyAlertEnabled`, skip routes whose alarm is turned off (used by
 * background checks so muted routes never spend live API quota).
 */
export function checkSavedRoutes({ simulateDrop = false, onlyAlertEnabled = false } = {}): Promise<CheckSummary> {
  if (running) return running;
  running = (async () => {
    const today = isoDate(new Date());
    const routes = savedRoutesStore.getState().routes;
    const upcoming = routes.filter((r) => r.query.departDate >= today);
    const targets = onlyAlertEnabled ? upcoming.filter((r) => r.alert.enabled) : upcoming;
    const at = () => new Date().toISOString();
    let checked = 0;

    if (simulateDrop) {
      for (const r of upcoming) {
        if (!r.alert.enabled || r.alert.targetPrice == null) continue;
        const base = Math.min(r.alert.targetPrice, r.currentPrice ?? Infinity, r.alert.notifiedPrice ?? Infinity);
        const price = Math.round((base * (0.88 + Math.random() * 0.08)) / 10) * 10;
        savedRoutesStore.dispatch({ type: 'recordPrice', id: r.id, price, at: at(), simulated: true });
        checked++;
      }
    } else {
      const results = await Promise.allSettled(targets.map((r) => flightService.search(r.query)));
      results.forEach((res, i) => {
        if (res.status !== 'fulfilled' || res.value.offers.length === 0) return;
        const cheapest = Math.min(...res.value.offers.map((o) => o.totalPrice));
        savedRoutesStore.dispatch({ type: 'recordPrice', id: targets[i].id, price: cheapest, at: at() });
        checked++;
      });
    }

    alertsStore.dispatch({ type: 'priceChecked', at: at() });
    const triggered = notifyTriggeredAlerts();
    return { checked, skipped: routes.length - upcoming.length, triggered };
  })().finally(() => {
    running = null;
  });
  return running;
}
