/**
 * Guards cron/maintenance endpoints.
 *
 * Schedulers send `Authorization: Bearer <CRON_SECRET>` (Vercel Cron does this
 * automatically when the CRON_SECRET env variable is set; GitHub Actions,
 * cron-job.org or a Supabase pg_cron + pg_net job can send the same header).
 *
 * Without CRON_SECRET the endpoints only work in development.
 */
import { timingSafeEqual } from 'node:crypto';

export function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== 'production';
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  // Constant-time comparison so the secret can't be guessed from response times.
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function unauthorized(): Response {
  return Response.json({ error: 'unauthorized' }, { status: 401 });
}
