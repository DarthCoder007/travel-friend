'use client';

import { useState, type FormEvent } from 'react';
import { SearchIcon, SwapIcon } from '@/components/icons';
import { Segmented, Stepper } from '@/components/ui/fields';
import { validateQuery } from '@/lib/flights/flightService';
import type { FlightQuery } from '@/lib/flights/types';
import { PlaceCombobox } from './PlaceCombobox';

export interface SearchFormValues {
  from: string;
  to: string | null;
  departDate: string;
  returnDate: string;
  oneWay: boolean;
  adults: number;
  children: number;
}

const TRIP_TYPES = [
  { value: 'round', label: 'Gidiş-dönüş' },
  { value: 'oneway', label: 'Tek yön' },
] as const;

const dateClass =
  'min-h-12 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 text-sm text-ocean-950 outline-none transition focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100 disabled:cursor-not-allowed disabled:opacity-40';

type Props = {
  initial: SearchFormValues;
  today: string;
  busy: boolean;
  onSearch: (query: FlightQuery) => void;
};

export function SearchForm({ initial, today, busy, onSearch }: Props) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<SearchFormValues>) => {
    setV((prev) => ({ ...prev, ...patch }));
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const query: FlightQuery = {
      from: v.from,
      to: v.to ?? '',
      departDate: v.departDate,
      returnDate: v.oneWay ? null : v.returnDate || null,
      adults: v.adults,
      children: v.children,
    };
    if (!v.oneWay && !v.returnDate) return setError('Dönüş tarihini seç ya da "Tek yön"e geç.');
    const err = validateQuery(query);
    if (err) return setError(err);
    onSearch(query);
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ocean-950">Uçuş ara</h2>
        <Segmented
          label="Yolculuk tipi"
          value={v.oneWay ? 'oneway' : 'round'}
          options={TRIP_TYPES}
          onChange={(t) => set({ oneWay: t === 'oneway' })}
        />
      </div>

      <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr]">
        <PlaceCombobox label="Nereden" value={v.from} onChange={(id) => set({ from: id })} placeholder="Şehir veya havalimanı" />
        <button
          type="button"
          aria-label="Kalkış ve varışı değiştir"
          disabled={!v.to}
          onClick={() => v.to && set({ from: v.to, to: v.from })}
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ocean-50 text-ocean-700 ring-1 ring-ocean-100 transition hover:bg-ocean-100 disabled:opacity-40 max-md:-my-2 max-md:h-10 max-md:w-10 max-md:rotate-90">
          <SwapIcon size={18} />
        </button>
        <PlaceCombobox label="Nereye" value={v.to} onChange={(id) => set({ to: id })} placeholder="Örn. Roma, Tiflis, AYT…" />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Gidiş tarihi</span>
          <input
            type="date"
            min={today}
            value={v.departDate}
            onChange={(e) => {
              const departDate = e.target.value;
              set({ departDate, returnDate: v.returnDate && v.returnDate < departDate ? '' : v.returnDate });
            }}
            className={dateClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Dönüş tarihi</span>
          <input
            type="date"
            min={v.departDate || today}
            value={v.oneWay ? '' : v.returnDate}
            disabled={v.oneWay}
            onChange={(e) => set({ returnDate: e.target.value })}
            className={dateClass}
          />
        </label>
        <Stepper label="Yetişkin" hint="12+ yaş" value={v.adults} min={1} max={9 - v.children} onChange={(n) => set({ adults: n })} />
        <Stepper label="Çocuk" hint="2–11 yaş" value={v.children} min={0} max={9 - v.adults} onChange={(n) => set({ children: n })} />
      </div>

      <div className="mt-4 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p role="alert" className="text-sm text-coral-600">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral-500 px-6 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600 disabled:cursor-wait disabled:opacity-70">
          <SearchIcon size={18} />
          {busy ? 'Aranıyor…' : 'Uçuşları Kıyasla'}
        </button>
      </div>
    </form>
  );
}
