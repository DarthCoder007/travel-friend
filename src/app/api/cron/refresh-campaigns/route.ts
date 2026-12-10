/**
 * GET /api/cron/refresh-campaigns — called by a scheduler, not by users.
 *
 * Marks the cached campaign feed stale so the next request re-runs every
 * source (RSS, pages, APIs) in `campaignService`. Stale data keeps being
 * served while that happens ('max' profile), so users never wait on scrapers.
 *
 * Scheduling examples
 * -------------------
 * Vercel Cron (vercel.json), every 3 hours:
 *   { "crons": [{ "path": "/api/cron/refresh-campaigns", "schedule": "0 *\/3 * * *" }] }
 * GitHub Actions / cron-job.org / Supabase pg_cron + pg_net:
 *   GET https://<site>/api/cron/refresh-campaigns
 *   Authorization: Bearer $CRON_SECRET
 *
 * To also notify users about new campaigns while the app is closed, extend this
 * handler: diff the fresh feed against campaign ids stored in a database and
 * send Web Push to users following that airline (see ../price-alerts/route.ts).
 */
import { revalidateTag } from 'next/cache';
import { CAMPAIGNS_TAG } from '@/lib/campaigns/campaignService';
import { isAuthorizedCron, unauthorized } from '@/lib/server/cronAuth';

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  revalidateTag(CAMPAIGNS_TAG, 'max');
  return Response.json({ ok: true, revalidated: CAMPAIGNS_TAG, at: new Date().toISOString() });
}
