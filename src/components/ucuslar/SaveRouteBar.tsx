'use client';

import { useState } from 'react';
import { BellIcon, BookmarkIcon, CheckIcon } from '@/components/icons';
import { openSavedRoutes } from '@/components/notifications/events';
import { MoneyInput } from '@/components/ui/fields';
import { routeKey, suggestTarget, useSavedRoutes } from '@/lib/flights/savedRoutes';
import type { FlightQuery } from '@/lib/flights/types';
import { formatTL } from '@/lib/trip/calc';

/** "Bu Rotayı Kaydet / Fiyat Alarmı Kur" above the results. */
export function SaveRouteBar({ query, cheapest }: { query: FlightQuery; cheapest: number | null }) {
  const { routes, dispatch } = useSavedRoutes();
  const saved = routes.find((r) => r.id === routeKey(query));
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState<number | null>(cheapest != null ? suggestTarget(cheapest) : null);

  if (saved) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
        <p className="flex items-center gap-2 text-sm text-emerald-800">
          <CheckIcon size={16} />
          <span>
            Rota kayıtlı
            {saved.alert.enabled && saved.alert.targetPrice != null && (
              <> · hedef <strong className="font-mono">{formatTL(saved.alert.targetPrice)}</strong></>
            )}
          </span>
        </p>
        <button
          type="button"
          onClick={openSavedRoutes}
          className="min-h-10 rounded-xl px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100">
          Kayıtlı Rotalarım’da aç
        </button>
      </div>
    );
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-semibold text-ocean-700 shadow-sm ring-1 ring-ocean-200 transition hover:bg-ocean-50 sm:w-auto">
        <BookmarkIcon size={18} />
        Bu Rotayı Kaydet / Fiyat Alarmı Kur
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        dispatch({ type: 'save', query, price: cheapest, targetPrice: target, at: new Date().toISOString() });
        setEditing(false);
      }}
      className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ocean-200 sm:flex-row sm:items-end">
      <div className="flex-1">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ocean-950">
          <BellIcon size={16} /> Fiyat alarmı
        </p>
        <MoneyInput
          label={`Hedef toplam fiyat${cheapest != null ? ` (şu an en ucuz ${formatTL(cheapest)})` : ''}`}
          value={target}
          onChange={setTarget}
          placeholder="Boş bırakırsan sadece kaydedilir"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="min-h-11 rounded-xl px-4 text-sm font-medium text-ocean-700 hover:bg-ocean-50">
          Vazgeç
        </button>
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-ocean-600 px-5 text-sm font-semibold text-white transition hover:bg-ocean-700">
          Kaydet
        </button>
      </div>
    </form>
  );
}
