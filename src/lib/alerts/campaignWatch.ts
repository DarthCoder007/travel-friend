'use client';

import { AIRLINES } from '@/lib/flights/airlines';
import { campaignStatus, discountLabel } from '@/lib/campaigns/rules';
import type { Campaign, CampaignFeed } from '@/lib/campaigns/types';
import { isoDate } from '@/lib/dates';
import type { AirlineCode } from '@/lib/flights/types';
import { alertsStore } from './notificationsStore';
import { notify } from './notify';

/** Client view of the campaign feed (served by /api/campaigns). */
export async function fetchCampaignFeed(signal?: AbortSignal): Promise<CampaignFeed> {
  const res = await fetch('/api/campaigns', { signal });
  if (!res.ok) throw new Error(`Kampanyalar alınamadı (${res.status})`);
  return res.json();
}

const relevant = (c: Campaign, today: string) => campaignStatus(c, today) !== 'expired';

function campaignNotice(c: Campaign) {
  const { big, small } = discountLabel(c);
  return {
    kind: 'campaign' as const,
    title: `${AIRLINES[c.airline].short}: ${c.title}`,
    body: `${big}${small.startsWith('’') ? small : ` ${small}`} · son biletleme ${new Date(`${c.bookingEnd}T00:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`,
    href: `/kampanyalar#${c.id}`,
    airline: c.airline,
    tag: `campaign-${c.id}`,
    tone: 'info' as const,
  };
}

/** New, still-relevant campaigns from followed airlines → notifications. */
export async function checkNewCampaigns(feed?: CampaignFeed): Promise<number> {
  const data = feed ?? (await fetchCampaignFeed());
  const today = isoDate(new Date());
  const { followedAirlines, seenCampaignIds } = alertsStore.getState();
  const fresh = data.campaigns.filter(
    (c) => followedAirlines.includes(c.airline) && relevant(c, today) && !seenCampaignIds.includes(c.id),
  );
  fresh.forEach((c) => notify(campaignNotice(c)));
  alertsStore.dispatch({ type: 'markCampaignsSeen', ids: fresh.map((c) => c.id) });
  alertsStore.dispatch({ type: 'campaignsChecked', at: new Date().toISOString() });
  return fresh.length;
}

/**
 * Follow / unfollow an airline. On follow, its current campaigns go to the
 * inbox quietly (no OS notification) so following doesn't cause a burst.
 */
export async function toggleFollowAirline(airline: AirlineCode, campaigns?: Campaign[]): Promise<void> {
  const wasFollowing = alertsStore.getState().followedAirlines.includes(airline);
  alertsStore.dispatch({ type: 'toggleFollow', airline });
  if (wasFollowing) return;

  const list = campaigns ?? (await fetchCampaignFeed().then((f) => f.campaigns).catch(() => []));
  const today = isoDate(new Date());
  const { seenCampaignIds } = alertsStore.getState();
  const current = list.filter((c) => c.airline === airline && relevant(c, today) && !seenCampaignIds.includes(c.id));
  current.forEach((c) => notify({ ...campaignNotice(c), browser: false, inApp: false }));
  alertsStore.dispatch({ type: 'markCampaignsSeen', ids: current.map((c) => c.id) });
  notify({
    kind: 'info',
    title: `${AIRLINES[airline].short} takip ediliyor`,
    body: current.length
      ? `${current.length} güncel kampanya bildirimlerine eklendi; yenileri çıktığında haber vereceğiz.`
      : 'Yeni kampanya çıktığında haber vereceğiz.',
    tag: `follow-${airline}`,
    tone: 'info',
    browser: false,
  });
}
