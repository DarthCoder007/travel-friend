/**
 * Minimal SerpApi client — SERVER ONLY (reads SERPAPI_API_KEY).
 * Imported only from Route Handlers (src/app/api/**); never from a
 * 'use client' module, so the key never reaches the browser.
 *
 * Why SerpApi: Amadeus closed its free Self-Service portal on 17 July 2026.
 * SerpApi exposes Google Flights and Google Hotels with one key and a free
 * monthly allowance. See API_SETUP.md.
 *
 * Quota protection:
 * - successful responses are kept in memory for CACHE_TTL_MS, so the same
 *   search (and the background price checks) does not spend searches again;
 * - after "out of searches" / "invalid key" the provider is paused for
 *   COOLDOWN_MS and every request goes straight to sample data;
 * - SERPAPI_DAILY_LIMIT (default 8 ≈ 250 a month, the free plan) caps the
 *   searches sent per day (Türkiye time); 0 turns the cap off. The counter is
 *   in memory: it resets on restart and is per server instance.
 */

const ENDPOINT = 'https://serpapi.com/search.json';
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 h
const COOLDOWN_MS = 30 * 60 * 1000; // 30 min
const TIMEOUT_MS = 20_000;
const MAX_CACHE_ENTRIES = 300;

export type ProviderFailure = 'no-key' | 'disabled' | 'daily-limit' | 'quota' | 'auth' | 'timeout' | 'upstream';

export type SerpResult =
  | { ok: true; data: Record<string, unknown>; cached: boolean }
  | { ok: false; reason: ProviderFailure; detail?: string };

/** Turkish text for the "Örnek veri" tooltip / notice. */
export const FAILURE_NOTICE: Record<ProviderFailure, string> = {
  'no-key': 'Canlı veri için API anahtarı tanımlı değil (API_SETUP.md).',
  disabled: 'Canlı veri LIVE_DATA=off ile kapatılmış.',
  'daily-limit': 'Bugünkü canlı arama limiti doldu (SERPAPI_DAILY_LIMIT); örnek verilere geçildi.',
  quota: 'Canlı veri sağlayıcısının arama kotası doldu; örnek verilere geçildi.',
  auth: 'API anahtarı geçersiz; örnek verilere geçildi.',
  timeout: 'Canlı veri sağlayıcısı zamanında yanıt vermedi; örnek verilere geçildi.',
  upstream: 'Canlı veri sağlayıcısında bir sorun oluştu; örnek verilere geçildi.',
};

export function liveDataStatus(): { enabled: true } | { enabled: false; reason: ProviderFailure } {
  if (process.env.LIVE_DATA === 'off') return { enabled: false, reason: 'disabled' };
  if (!process.env.SERPAPI_API_KEY?.trim()) return { enabled: false, reason: 'no-key' };
  if (pausedUntil > Date.now()) return { enabled: false, reason: pausedReason };
  return { enabled: true };
}

const DEFAULT_DAILY_LIMIT = 8;
let usage = { day: '', count: 0 };

function dailyLimit(): number {
  const n = Number(process.env.SERPAPI_DAILY_LIMIT);
  return process.env.SERPAPI_DAILY_LIMIT?.trim() && Number.isInteger(n) && n >= 0 ? n : DEFAULT_DAILY_LIMIT;
}

/** Reserve one upstream search for today; false when the daily cap is reached. */
function takeDailySearch(): boolean {
  const day = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10); // Türkiye date
  if (usage.day !== day) usage = { day, count: 0 };
  const limit = dailyLimit();
  if (limit > 0 && usage.count >= limit) return false;
  usage.count++;
  return true;
}

const cache = new Map<string, { at: number; data: Record<string, unknown> }>();
const inflight = new Map<string, Promise<SerpResult>>();
let pausedUntil = 0;
let pausedReason: ProviderFailure = 'quota';

function pause(reason: ProviderFailure) {
  pausedUntil = Date.now() + COOLDOWN_MS;
  pausedReason = reason;
}

/** GET serpapi.com/search.json with `params` (engine, …). The key is added here. */
export function serpSearch(params: Record<string, string>): Promise<SerpResult> {
  const status = liveDataStatus();
  if (!status.enabled) return Promise.resolve({ ok: false, reason: status.reason });

  const key = new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b))).toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve({ ok: true, data: hit.data, cached: true });

  // Two tabs asking the same thing at once share one upstream call.
  const pending = inflight.get(key);
  if (pending) return pending;

  if (!takeDailySearch()) return Promise.resolve({ ok: false, reason: 'daily-limit' });

  const request = fetchSerp(params).then((res) => {
    if (res.ok) {
      if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), data: res.data });
    }
    return res;
  });
  inflight.set(key, request);
  return request.finally(() => inflight.delete(key));
}

async function fetchSerp(params: Record<string, string>): Promise<SerpResult> {
  const url = new URL(ENDPOINT);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('api_key', process.env.SERPAPI_API_KEY!.trim());

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
  } catch (err) {
    const timeout = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { ok: false, reason: timeout ? 'timeout' : 'upstream', detail: String(err) };
  }

  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const error = typeof body?.error === 'string' ? body.error : undefined;

  if (res.status === 401 || res.status === 403) {
    pause('auth');
    return { ok: false, reason: 'auth', detail: error };
  }
  if (res.status === 429) {
    // Hourly throughput or monthly allowance: either way, stop for a while.
    pause('quota');
    return { ok: false, reason: 'quota', detail: error };
  }
  if (!res.ok || !body) return { ok: false, reason: 'upstream', detail: error ?? `HTTP ${res.status}` };

  // 200 + error: Google simply had nothing for this query → a real, empty answer.
  if (error && /hasn't returned any results/i.test(error)) return { ok: true, data: {}, cached: false };
  if (error) return { ok: false, reason: 'upstream', detail: error };
  return { ok: true, data: body, cached: false };
}

/** Log without ever printing the key (it's never part of `detail`). */
export function logProviderFailure(scope: string, r: Extract<SerpResult, { ok: false }>) {
  if (r.reason === 'no-key' || r.reason === 'disabled' || r.reason === 'daily-limit') return;
  const key = process.env.SERPAPI_API_KEY?.trim();
  const detail = key && r.detail ? r.detail.split(key).join('***') : r.detail;
  console.warn(`[${scope}] canlı veri alınamadı (${r.reason})${detail ? `: ${detail}` : ''}`);
}
