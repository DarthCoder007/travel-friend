'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { BellIcon } from '@/components/icons';
import { AirlineBadge } from '@/components/ucuslar/FlightCard';
import { Segmented } from '@/components/ui/fields';
import { toggleFollowAirline } from '@/lib/alerts/campaignWatch';
import { useAlerts } from '@/lib/alerts/notificationsStore';
import { campaignStatus } from '@/lib/campaigns/rules';
import type { Campaign, CampaignFeed } from '@/lib/campaigns/types';
import { isoDate } from '@/lib/dates';
import { AIRLINE_CODES, AIRLINES } from '@/lib/flights/airlines';
import type { AirlineCode } from '@/lib/flights/types';
import { CampaignCard } from './CampaignCard';

type AirlineFilter = 'all' | AirlineCode;
type ScopeFilter = 'all' | 'domestic' | 'abroad';
type StatusFilter = 'active' | 'upcoming' | 'all';
type SortKey = 'ending' | 'newest' | 'discount';

const SCOPES = [
  { value: 'all', label: 'Tümü' },
  { value: 'domestic', label: 'Yurt içi' },
  { value: 'abroad', label: 'Yurt dışı' },
] as const;

const STATUSES = [
  { value: 'active', label: 'Aktif' },
  { value: 'upcoming', label: 'Yakında' },
  { value: 'all', label: 'Tümü' },
] as const;

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'ending', label: 'Son biletleme yakın' },
  { value: 'newest', label: 'En yeni' },
  { value: 'discount', label: 'En yüksek indirim' },
];

const noop = () => () => {};

/**
 * Today's date: the feed's day during server render / hydration (no mismatch),
 * the browser's day right after.
 */
function useToday(feedDay: string): string {
  return useSyncExternalStore(noop, () => isoDate(new Date()), () => feedDay);
}

/** Rough "how good is it" for sorting different kinds of offers. */
function strength(c: Campaign): number {
  if (c.kind === 'percent') return c.value;
  if (c.kind === 'fixed-off') return c.value / 50;
  return 30;
}

export function CampaignRadar({
  campaigns,
  feedDay,
  sources,
}: {
  campaigns: Campaign[];
  feedDay: string;
  sources: CampaignFeed['sources'];
}) {
  const today = useToday(feedDay);
  const { followedAirlines } = useAlerts();
  const [airline, setAirline] = useState<AirlineFilter>('all');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [sort, setSort] = useState<SortKey>('ending');

  const base = useMemo(
    () =>
      campaigns.filter((c) => {
        const s = campaignStatus(c, today);
        if (s === 'expired') return false;
        if (status !== 'all' && s !== status) return false;
        if (scope === 'domestic' && !c.scopes.includes('domestic')) return false;
        if (scope === 'abroad' && c.scopes.every((x) => x === 'domestic')) return false;
        return true;
      }),
    [campaigns, today, status, scope],
  );

  const counts = useMemo(() => {
    const m = new Map<AirlineCode, number>();
    for (const c of base) m.set(c.airline, (m.get(c.airline) ?? 0) + 1);
    return m;
  }, [base]);

  const visible = useMemo(() => {
    const list = base.filter((c) => airline === 'all' || c.airline === airline);
    switch (sort) {
      case 'ending':
        return list.sort((a, b) => a.bookingEnd.localeCompare(b.bookingEnd));
      case 'newest':
        return list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      case 'discount':
        return list.sort((a, b) => strength(b) - strength(a));
    }
  }, [base, airline, sort]);

  const brokenSources = sources.filter((s) => !s.ok);

  return (
    <div className="flex flex-col gap-5">
      {/* Airline filter + follow */}
      <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ocean-950">Havayolu</h2>
          <p className="flex items-center gap-1.5 text-xs text-ocean-900/50">
            <BellIcon size={14} /> Zil simgesiyle takip et, yeni kampanyada bildirim al
          </p>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <li>
            <button
              type="button"
              aria-pressed={airline === 'all'}
              onClick={() => setAirline('all')}
              className={`flex min-h-12 w-full items-center justify-center rounded-2xl px-3 text-sm font-semibold ring-1 transition ${
                airline === 'all' ? 'bg-ocean-600 text-white ring-ocean-600' : 'text-ocean-800 ring-ocean-100 hover:bg-ocean-50'
              }`}>
              Tümü ({base.length})
            </button>
          </li>
          {AIRLINE_CODES.map((code) => {
            const selected = airline === code;
            const following = followedAirlines.includes(code);
            return (
              <li key={code} className="flex">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setAirline(selected ? 'all' : code)}
                  className={`flex min-h-12 flex-1 items-center gap-2 rounded-l-2xl pr-1 pl-2.5 text-sm ring-1 transition ${
                    selected ? 'bg-ocean-50 font-semibold text-ocean-900 ring-ocean-400' : 'text-ocean-900/80 ring-ocean-100 hover:bg-ocean-50/60'
                  }`}>
                  <AirlineBadge code={code} size="sm" />
                  <span className="flex-1 truncate text-left">{AIRLINES[code].short}</span>
                  <span className="text-xs text-ocean-900/40 tabular-nums">{counts.get(code) ?? 0}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={following}
                  aria-label={`${AIRLINES[code].short} kampanyalarını ${following ? 'takipten çık' : 'takip et'}`}
                  title={following ? 'Takipten çık' : 'Kampanya bildirimi al'}
                  onClick={() => toggleFollowAirline(code, campaigns)}
                  className={`flex min-h-12 w-11 items-center justify-center rounded-r-2xl ring-1 transition ${
                    following ? 'bg-coral-500 text-white ring-coral-500' : 'text-ocean-900/40 ring-ocean-100 hover:bg-coral-50 hover:text-coral-500'
                  }`}>
                  <BellIcon size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Other filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Segmented<StatusFilter> label="Kampanya durumu" value={status} options={STATUSES} onChange={setStatus} />
          <Segmented<ScopeFilter> label="Rota türü" value={scope} options={SCOPES} onChange={setScope} />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-ocean-950">
          Sırala
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="min-h-10 rounded-xl border border-ocean-100 bg-white px-3 text-sm font-normal outline-none focus:border-ocean-400">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-ocean-900/60" aria-live="polite">
        {visible.length} kampanya
        <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
          Örnek veri
        </span>
        {brokenSources.length > 0 && (
          <span className="ml-2 text-coral-600">· {brokenSources.map((s) => s.name).join(', ')} şu an okunamadı</span>
        )}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-3xl border-2 border-dashed border-ocean-200 bg-white/60 px-6 py-10 text-center text-sm text-ocean-900/60">
          Bu filtrelerde kampanya yok. Durumu “Tümü” yapmayı ya da başka bir havayolu seçmeyi dene.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((c) => (
            <li key={c.id} id={c.id} className="scroll-mt-24">
              <CampaignCard campaign={c} today={today} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
