/**
 * Campaign feed — server side.
 *
 * ┌──────────────┐   ┌───────────────────┐   ┌──────────────────────┐
 * │ CampaignSource│──▶│ getCampaignFeed() │──▶│ /api/campaigns (GET) │──▶ browser
 * │ mock / rss /  │   │ 'use cache' hours │   │ /kampanyalar page    │
 * │ page / api    │   │ tag: campaigns    │   └──────────────────────┘
 * └──────────────┘   └───────────────────┘
 *        ▲                     ▲
 *        │                     └── /api/cron/refresh-campaigns → revalidateTag('campaigns', 'max')
 *        └── add real sources to SOURCES below
 *
 * Adding a real source
 * --------------------
 * 1. Implement `CampaignSource` (see ./sources/rss.ts and ./sources/airlinePage.ts
 *    for drafts). Each source returns already-normalised `Campaign` objects,
 *    with a STABLE `id` (e.g. hash of airline + URL) so "new campaign"
 *    notifications fire only once.
 * 2. Register it in `SOURCES`. Sources run in parallel; one failing source
 *    is reported in `feed.sources` and never hides the others.
 * 3. Network calls inside `getCampaignFeed` are cached with it ('hours'
 *    profile), and the cron route refreshes them on a schedule.
 *
 * Only server code imports this file (route handlers, server components).
 */
import { cacheLife, cacheTag } from 'next/cache';
import { getMockCampaigns } from './mockCampaigns';
import type { Campaign, CampaignFeed } from './types';

export const CAMPAIGNS_TAG = 'campaigns';

export interface CampaignSource {
  name: string;
  fetch(): Promise<Campaign[]>;
}

const mockSource: CampaignSource = {
  name: 'Örnek veri',
  fetch: async () => getMockCampaigns(),
};

/**
 * Registered sources. Real ones are drafted in ./sources and can be added like:
 *
 *   import { rssSource } from './sources/rss';
 *   import { airlinePageSource } from './sources/airlinePage';
 *   rssSource({ name: 'Örnek RSS', url: process.env.CAMPAIGN_RSS_URL!, airline: 'PC' }),
 *   airlinePageSource({ name: 'Örnek kampanya sayfası', url: '…', airline: 'VF', parse: parseVfPage }),
 */
const SOURCES: CampaignSource[] = [mockSource];

/** Merged, de-duplicated and sorted campaigns from every source. Cached for hours. */
export async function getCampaignFeed(): Promise<CampaignFeed> {
  'use cache';
  cacheLife('hours');
  cacheTag(CAMPAIGNS_TAG);

  const results = await Promise.allSettled(SOURCES.map((s) => s.fetch()));
  const byId = new Map<string, Campaign>();
  const sources = results.map((r, i) => {
    const name = SOURCES[i].name;
    if (r.status === 'rejected') {
      return { name, ok: false, count: 0, error: r.reason instanceof Error ? r.reason.message : String(r.reason) };
    }
    for (const c of r.value) byId.set(c.id, c);
    return { name, ok: true, count: r.value.length };
  });

  const campaigns = [...byId.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return { campaigns, fetchedAt: new Date().toISOString(), sources };
}
