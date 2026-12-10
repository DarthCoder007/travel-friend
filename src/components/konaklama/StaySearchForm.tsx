'use client';

import { useState, type FormEvent } from 'react';
import { SearchIcon } from '@/components/icons';
import { Combobox, type ComboOption } from '@/components/ui/Combobox';
import { Stepper } from '@/components/ui/fields';
import { addDays, daysBetween } from '@/lib/dates';
import { MAX_NIGHTS, validateStayQuery } from '@/lib/stays/accommodationService';
import { findStayCity, searchStayCities } from '@/lib/stays/cities';
import type { StayCity, StayQuery } from '@/lib/stays/types';

export interface StayFormValues {
  city: string | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  rooms: number;
}

const toOption = (c: StayCity): ComboOption => ({ id: c.id, label: c.name, sub: c.country });

const dateClass =
  'min-h-12 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 text-sm text-ocean-950 outline-none transition focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100';

type Props = {
  initial: StayFormValues;
  today: string;
  busy: boolean;
  /** Shown under the city field when it was prefilled from the plan. */
  fromPlan: boolean;
  onSearch: (q: StayQuery) => void;
};

export function StaySearchForm({ initial, today, busy, fromPlan, onSearch }: Props) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<StayFormValues>) => {
    setV((prev) => ({ ...prev, ...patch }));
    setError(null);
  };

  const nights = v.checkIn && v.checkOut ? daysBetween(v.checkIn, v.checkOut) : 0;
  const city = findStayCity(v.city);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q: StayQuery = {
      city: v.city ?? '',
      checkIn: v.checkIn,
      checkOut: v.checkOut,
      adults: v.adults,
      children: v.children,
      rooms: v.rooms,
    };
    const err = validateStayQuery(q);
    if (err) return setError(err);
    onSearch(q);
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
      <h2 className="mb-4 text-base font-semibold text-ocean-950">Konaklama ara</h2>

      <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Combobox
            label="Bölge / Şehir"
            value={v.city}
            selected={city && toOption(city)}
            onChange={(id) => set({ city: id })}
            search={(text) => searchStayCities(text, 8).map(toOption)}
            placeholder="Örn. Antalya, Göreme, Roma…"
            defaultListTitle="Şehirler"
            emptyText="Bu bölge için henüz veri yok."
          />
          {fromPlan && city && (
            <p className="mt-1.5 text-xs text-ocean-900/50">Seyahat planındaki rotadan geldi; değiştirebilirsin.</p>
          )}
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Giriş</span>
          <input
            type="date"
            min={today}
            value={v.checkIn}
            onChange={(e) => {
              const checkIn = e.target.value;
              // Keep the stay length when moving the check-in date.
              const keep = nights > 0 ? nights : 3;
              set({ checkIn, checkOut: checkIn && (!v.checkOut || v.checkOut <= checkIn) ? addDays(checkIn, keep) : v.checkOut });
            }}
            className={dateClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Çıkış</span>
          <input
            type="date"
            min={v.checkIn ? addDays(v.checkIn, 1) : today}
            max={v.checkIn ? addDays(v.checkIn, MAX_NIGHTS) : undefined}
            value={v.checkOut}
            onChange={(e) => set({ checkOut: e.target.value })}
            className={dateClass}
          />
        </label>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Stepper label="Yetişkin" hint="12+ yaş" value={v.adults} min={1} max={16} onChange={(n) => set({ adults: n, rooms: Math.min(v.rooms, n) })} />
        <Stepper label="Çocuk" hint="2–11 yaş" value={v.children} min={0} max={10} onChange={(n) => set({ children: n })} />
        <Stepper label="Oda" hint="Ev için yatak odası" value={v.rooms} min={1} max={Math.min(8, v.adults)} onChange={(n) => set({ rooms: n })} />
      </div>

      <div className="mt-4 flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div className="text-sm">
          {error ? (
            <p role="alert" className="text-coral-600">
              {error}
            </p>
          ) : nights > 0 ? (
            <p className="text-ocean-900/60">
              <span className="font-semibold text-ocean-700">{nights} gece</span> · {v.adults + v.children} misafir ·{' '}
              {v.rooms} oda
            </p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral-500 px-6 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600 disabled:cursor-wait disabled:opacity-70">
          <SearchIcon size={18} />
          {busy ? 'Aranıyor…' : 'Konaklamaları Kıyasla'}
        </button>
      </div>
    </form>
  );
}
