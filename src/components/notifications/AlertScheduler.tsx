'use client';

import { useEffect } from 'react';
import { checkNewCampaigns } from '@/lib/alerts/campaignWatch';
import { alertsStore } from '@/lib/alerts/notificationsStore';
import { checkSavedRoutes } from '@/lib/alerts/priceCheck';
import { isoDate } from '@/lib/dates';
import { savedRoutesStore } from '@/lib/flights/savedRoutes';

const MIN = 60_000;
const PRICE_EVERY = 6 * 60 * MIN;
const CAMPAIGNS_EVERY = 60 * MIN;
const TICK = 15 * MIN;

const olderThan = (iso: string | null, ms: number) => !iso || Date.now() - Date.parse(iso) > ms;

/**
 * Background checks while the app is open (renders nothing).
 * Saved-route prices every 6 h, followed airlines' campaigns every hour.
 * When the server cron + Web Push exist, this stays as the in-app fallback.
 */
export function AlertScheduler() {
  useEffect(() => {
    const run = () => {
      if (document.visibilityState !== 'visible') return;
      const today = isoDate(new Date());
      const { lastPriceCheckAt, lastCampaignCheckAt, followedAirlines } = alertsStore.getState();
      const hasAlerts = savedRoutesStore
        .getState()
        .routes.some((r) => r.alert.enabled && r.query.departDate >= today);
      if (hasAlerts && olderThan(lastPriceCheckAt, PRICE_EVERY)) {
        checkSavedRoutes({ onlyAlertEnabled: true }).catch(() => {});
      }
      if (followedAirlines.length && olderThan(lastCampaignCheckAt, CAMPAIGNS_EVERY)) checkNewCampaigns().catch(() => {});
    };
    const first = setTimeout(run, 4000); // let the page settle first
    const interval = setInterval(run, TICK);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);
  return null;
}
