'use client';

import { useId } from 'react';
import { AIRLINES } from '@/lib/flights/airlines';
import { EMPTY_FILTERS, type OfferFilters } from '@/lib/flights/results';
import type { AirlineCode, FlightOffer, SortKey } from '@/lib/flights/types';
import { formatTL } from '@/lib/trip/calc';
import { Switch } from '@/components/ui/fields';
import { AirlineBadge } from './FlightCard';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'recommended', label: 'Önerilen' },
  { value: 'price', label: 'En ucuz' },
  { value: 'duration', label: 'En kısa süre' },
  { value: 'departure', label: 'Kalkış saati' },
];

type Props = {
  offers: FlightOffer[];
  minPrice: number;
  maxPrice: number;
  filters: OfferFilters;
  sort: SortKey;
  onFilters: (f: OfferFilters) => void;
  onSort: (s: SortKey) => void;
};

export function FiltersPanel({ offers, minPrice, maxPrice, filters, sort, onFilters, onSort }: Props) {
  const id = useId();
  const set = (patch: Partial<OfferFilters>) => onFilters({ ...filters, ...patch });

  // Cheapest price per airline, for the chips.
  const byAirline = new Map<AirlineCode, number>();
  for (const o of offers) {
    byAirline.set(o.airline, Math.min(byAirline.get(o.airline) ?? Infinity, o.totalPrice));
  }

  const toggleAirline = (code: AirlineCode) =>
    set({
      airlines: filters.airlines.includes(code) ? filters.airlines.filter((c) => c !== code) : [...filters.airlines, code],
    });

  const priceCap = filters.maxPrice ?? maxPrice;
  const active =
    filters.airlines.length > 0 || filters.maxPrice != null || filters.directOnly || filters.checkedBagOnly;

  return (
    <aside className="flex flex-col gap-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100" aria-label="Filtreler">
      <div>
        <label htmlFor={`${id}-sort`} className="mb-1.5 block text-xs font-semibold text-ocean-950">
          Sırala
        </label>
        <select
          id={`${id}-sort`}
          value={sort}
          onChange={(e) => onSort(e.target.value as SortKey)}
          className="min-h-11 w-full rounded-xl border border-ocean-100 bg-ocean-50/60 px-3 text-sm outline-none focus:border-ocean-400">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-ocean-950">Havayolu</legend>
        <ul className="flex flex-col gap-1.5">
          {[...byAirline.entries()].map(([code, price]) => {
            const checked = filters.airlines.includes(code);
            return (
              <li key={code}>
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 ring-1 transition ${
                    checked ? 'bg-ocean-50 ring-ocean-300' : 'ring-transparent hover:bg-ocean-50/60'
                  }`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAirline(code)}
                    className="h-4 w-4 accent-ocean-600"
                  />
                  <AirlineBadge code={code} size="sm" />
                  <span className="flex-1 text-sm text-ocean-950">{AIRLINES[code].short}</span>
                  <span className="font-mono text-xs text-ocean-900/50 tabular-nums">{formatTL(price)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {maxPrice > minPrice && (
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor={`${id}-price`} className="text-xs font-semibold text-ocean-950">
              En fazla fiyat
            </label>
            <span className="font-mono text-xs text-ocean-700 tabular-nums">{formatTL(priceCap)}</span>
          </div>
          <input
            id={`${id}-price`}
            type="range"
            min={minPrice}
            max={maxPrice}
            step={100}
            value={priceCap}
            onChange={(e) => {
              const n = Number(e.target.value);
              set({ maxPrice: n > maxPrice - 100 ? null : n });
            }}
            className="w-full accent-coral-500"
          />
          <div className="flex justify-between font-mono text-[11px] text-ocean-900/40">
            <span>{formatTL(minPrice)}</span>
            <span>{formatTL(maxPrice)}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Switch label="Sadece direkt uçuşlar" checked={filters.directOnly} onChange={(c) => set({ directOnly: c })} />
        <Switch
          label="Uçak altı bagaj dahil"
          checked={filters.checkedBagOnly}
          onChange={(c) => set({ checkedBagOnly: c })}
        />
      </div>

      {active && (
        <button
          type="button"
          onClick={() => onFilters(EMPTY_FILTERS)}
          className="min-h-10 rounded-xl text-sm font-semibold text-ocean-700 transition hover:bg-ocean-50">
          Filtreleri temizle
        </button>
      )}
    </aside>
  );
}
