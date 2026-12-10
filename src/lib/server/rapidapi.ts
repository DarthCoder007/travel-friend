/**
 * Minimal RapidAPI client for the optional Airbnb provider — SERVER ONLY
 * (reads RAPIDAPI_KEY / RAPIDAPI_AIRBNB_HOST). Imported only from Route
 * Handler code, so the key never reaches the browser.
 *
 * Same protections as the SerpApi client: 2 h in-memory cache, one shared
 * request per identical query, 30 min pause after 401/403/429.
 */
import type { ProviderFailure } from './serpapi';

const CACHE_TTL_MS = 2 * 60 * 60 * 1000;
const COOLDOWN_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 20_000;
const MAX_CACHE_ENTRIES = 200;
/** The key is only ever sent to a RapidAPI host. */
const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.p\.rapidapi\.com$/;

export type RapidResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: ProviderFailure | 'bad-host'; detail?: string };

const cache = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<RapidResult>>();
let pausedUntil = 0;

function config() {
  const key = process.env.RAPIDAPI_KEY?.trim();
  const host = process.env.RAPIDAPI_AIRBNB_HOST?.trim().toLowerCase();
  return { key, host };
}

/** Is the Airbnb provider configured and usable right now? */
export function airbnbProviderEnabled(): boolean {
  const { key, host } = config();
  return Boolean(key && host) && process.env.LIVE_DATA !== 'off' && pausedUntil <= Date.now();
}

export function rapidAirbnbGet(path: string, params: Record<string, string>): Promise<RapidResult> {
  const { key, host } = config();
  if (!key || !host) return Promise.resolve({ ok: false, reason: 'no-key' });
  if (!HOST_RE.test(host)) return Promise.resolve({ ok: false, reason: 'bad-host', detail: host });
  if (pausedUntil > Date.now()) return Promise.resolve({ ok: false, reason: 'quota' });

  const url = new URL(path, `https://${host}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.sort();
  const cacheKey = url.toString();

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve({ ok: true, data: hit.data });
  const pending = inflight.get(cacheKey);
  if (pending) return pending;

  const request = (async (): Promise<RapidResult> => {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': host },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: 'no-store',
      });
    } catch (err) {
      const timeout = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
      return { ok: false, reason: timeout ? 'timeout' : 'upstream', detail: String(err) };
    }
    const body: unknown = await res.json().catch(() => null);
    const message =
      body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : undefined;
    if (res.status === 401 || res.status === 403) {
      pausedUntil = Date.now() + COOLDOWN_MS;
      return { ok: false, reason: 'auth', detail: message };
    }
    if (res.status === 429) {
      pausedUntil = Date.now() + COOLDOWN_MS;
      return { ok: false, reason: 'quota', detail: message };
    }
    if (!res.ok || body == null) return { ok: false, reason: 'upstream', detail: message ?? `HTTP ${res.status}` };
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(cacheKey, { at: Date.now(), data: body });
    return { ok: true, data: body };
  })();
  inflight.set(cacheKey, request);
  return request.finally(() => inflight.delete(cacheKey));
}

export function logRapidFailure(scope: string, r: Extract<RapidResult, { ok: false }>) {
  if (r.reason === 'no-key') return;
  const key = config().key;
  const detail = key && r.detail ? r.detail.split(key).join('***') : r.detail;
  console.warn(`[${scope}] Airbnb (RapidAPI) verisi alınamadı (${r.reason})${detail ? `: ${detail}` : ''}`);
}
