/**
 * GET /api/campaigns[?airline=PC&status=active]
 *
 * Public campaign feed for the browser (bell → Kampanya Radarı, new-campaign
 * notifications). The heavy lifting is cached in `getCampaignFeed()`
 * ('hours' profile, tag "campaigns"); filtering here is cheap.
 */
import type { NextRequest } from 'next/server';
import { getCampaignFeed } from '@/lib/campaigns/campaignService';
import { campaignStatus } from '@/lib/campaigns/rules';
import type { CampaignStatus } from '@/lib/campaigns/types';
import { AIRLINE_CODES } from '@/lib/flights/airlines';
import type { AirlineCode } from '@/lib/flights/types';

const STATUSES: CampaignStatus[] = ['active', 'upcoming', 'expired'];

export async function GET(request: NextRequest) {
  const feed = await getCampaignFeed();
  const params = request.nextUrl.searchParams;
  const airline = params.get('airline') as AirlineCode | null;
  const status = params.get('status') as CampaignStatus | null;
  const today = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10); // Türkiye date

  const campaigns = feed.campaigns.filter(
    (c) =>
      (!airline || !AIRLINE_CODES.includes(airline) || c.airline === airline) &&
      (!status || !STATUSES.includes(status) || campaignStatus(c, today) === status),
  );

  return Response.json(
    { ...feed, campaigns },
    { headers: { 'cache-control': 'public, max-age=300, stale-while-revalidate=3600' } },
  );
}
