/**
 * GET /api/cron/price-alerts — DRAFT of the server-side price watcher.
 *
 * Today saved routes and alerts live in the browser (localStorage) and are
 * checked while the app is open (see src/lib/alerts/priceCheck.ts). To alert
 * users when the app is closed, the same logic moves here:
 *
 * 1. Storage — persist saved routes per user in a database (e.g. Supabase
 *    table `saved_routes(user_id, query jsonb, target_price, notified_price,
 *    current_price, lowest_price, checked_at)`), synced from the client store.
 * 2. Push subscriptions — in the browser: register a service worker,
 *    `pushManager.subscribe({ applicationServerKey: VAPID_PUBLIC_KEY })`, and
 *    store the subscription (`push_subscriptions(user_id, endpoint, keys)`).
 * 3. This job (e.g. hourly cron, see ../refresh-campaigns/route.ts) runs:
 *      for each route with alert enabled and a future departure date
 *        price = cheapest(flightService.search(route.query))
 *        save price (history, lowest)
 *        if isBelowTarget && (notified_price is null || price < notified_price)
 *          send Web Push (`web-push` package, VAPID keys from env)
 *          set notified_price = price          ← same rule as markNotified
 * 4. Keep provider calls cheap: group identical queries, respect API quotas,
 *    and stagger work across runs if there are many routes.
 *
 * The rule itself is shared: `getTriggeredAlerts` in src/lib/flights/savedRoutes.ts.
 */
import { isAuthorizedCron, unauthorized } from '@/lib/server/cronAuth';

/** Storage the job needs; implement it with your database. */
interface PriceAlertRepository {
  listActiveAlerts(): Promise<{ id: string; userId: string }[]>;
}

/** Return your database-backed repository here once it exists. */
function getRepository(): PriceAlertRepository | null {
  return null;
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorized();
  const repository = getRepository();
  if (!repository) {
    return Response.json(
      {
        ok: false,
        status: 'not-configured',
        message: 'Fiyat alarmları henüz tarayıcıda kontrol ediliyor; sunucu deposu ve Web Push bağlanınca bu iş çalışacak.',
      },
      { status: 501 },
    );
  }
  const alerts = await repository.listActiveAlerts();
  return Response.json({ ok: true, checked: alerts.length });
}
