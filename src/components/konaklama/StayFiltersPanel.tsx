'use client';

import { useId } from 'react';
import { Switch } from '@/components/ui/fields';
import { EMPTY_STAY_FILTERS, type StayFilters } from '@/lib/stays/results';
import type { StaySortKey } from '@/lib/stays/types';
import { formatTL } from '@/lib/trip/calc';

const SORTS: { value: StaySortKey; label: string }[] = [
  { value: 'recommended', label: 'Önerilen' },
  { value: 'price', label: 'En ucuz' },
  { value: 'rating', label: 'En yüksek puanlı' },
];

const RATINGS: { value: number | null; label: string }[] = [
  { value: null, label: 'Tümü' },
  { value: 7, label: '7+' },
  { value: 8, label: '8+' },
  { value: 9, label: '9+' },
];

const STEP = 100;

type Props = {
  minNightly: number;
  maxNightly: number;
  filters: StayFilters;
  sort: StaySortKey;
  onFilters: (f: StayFilters) => void;
  onSort: (s: StaySortKey) => void;
};

export function StayFiltersPanel({ minNightly, maxNightly, filters, sort, onFilters, onSort }: Props) {
  const id = useId();
  const set = (patch: Partial<StayFilters>) => onFilters({ ...filters, ...patch });

  // Slider bounds snapped to the step so both ends are reachable.
  const lo = Math.floor(minNightly / STEP) * STEP;
  const hi = Math.ceil(maxNightly / STEP) * STEP;
  const from = filters.minNightly ?? lo;
  const to = filters.maxNightly ?? hi;

  const active =
    filters.minNightly != null ||
    filters.maxNightly != null ||
    filters.minRating != null ||
    filters.freeCancellation ||
    filters.breakfast;

  return (
    <aside className="flex flex-col gap-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100" aria-label="Filtreler">
      <div>
        <label htmlFor={`${id}-sort`} className="mb-1.5 block text-xs font-semibold text-ocean-950">
          Sırala
        </label>
        <select
          id={`${id}-sort`}
          value={sort}
          onChange={(e) => onSort(e.target.value as StaySortKey)}
          className="min-h-11 w-full rounded-xl border border-ocean-100 bg-ocean-50/60 px-3 text-sm outline-none focus:border-ocean-400">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {hi > lo && (
        <fieldset>
          <legend className="mb-1.5 flex w-full items-baseline justify-between text-xs font-semibold text-ocean-950">
            Gecelik fiyat
            <span className="font-mono font-normal text-ocean-700 tabular-nums">
              {formatTL(from)} – {formatTL(to)}
            </span>
          </legend>
          <label htmlFor={`${id}-min`} className="sr-only">
            En az gecelik fiyat
          </label>
          <input
            id={`${id}-min`}
            type="range"
            min={lo}
            max={hi}
            step={STEP}
            value={from}
            onChange={(e) => {
              const n = Math.min(Number(e.target.value), to);
              set({ minNightly: n <= lo ? null : n });
            }}
            className="w-full accent-ocean-600"
          />
          <label htmlFor={`${id}-max`} className="sr-only">
            En fazla gecelik fiyat
          </label>
          <input
            id={`${id}-max`}
            type="range"
            min={lo}
            max={hi}
            step={STEP}
            value={to}
            onChange={(e) => {
              const n = Math.max(Number(e.target.value), from);
              set({ maxNightly: n >= hi ? null : n });
            }}
            className="w-full accent-coral-500"
          />
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-ocean-950">Minimum puan</legend>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-ocean-50 p-1 ring-1 ring-ocean-100">
          {RATINGS.map((r) => {
            const on = filters.minRating === r.value;
            return (
              <button
                key={r.label}
                type="button"
                aria-pressed={on}
                onClick={() => set({ minRating: r.value })}
                className={`min-h-9 rounded-lg text-xs font-semibold transition ${
                  on ? 'bg-white text-ocean-700 shadow-sm ring-1 ring-ocean-100' : 'text-ocean-900/50 hover:text-ocean-800'
                }`}>
                {r.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-ocean-900/40">10 üzerinden; Airbnb’de 4,5★ = 9</p>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Switch label="Ücretsiz iptal" checked={filters.freeCancellation} onChange={(c) => set({ freeCancellation: c })} />
        <Switch label="Kahvaltı dahil" checked={filters.breakfast} onChange={(c) => set({ breakfast: c })} />
      </div>

      {active && (
        <button
          type="button"
          onClick={() => onFilters({ ...EMPTY_STAY_FILTERS, provider: filters.provider })}
          className="min-h-10 rounded-xl text-sm font-semibold text-ocean-700 transition hover:bg-ocean-50">
          Filtreleri temizle
        </button>
      )}
    </aside>
  );
}
