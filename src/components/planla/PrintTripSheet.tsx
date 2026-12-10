'use client';

import { shortDate } from '@/lib/dates';
import {
  CHILD_FACTOR,
  EXTRA_BASIS_LABELS,
  formatNumber,
  formatTL,
  getRouteName,
  type Breakdown,
} from '@/lib/trip/calc';
import { CUSTOM_SCOPES } from '@/lib/trip/destinations';
import type { TripPlanState } from '@/lib/trip/types';

function formatTripDates(state: TripPlanState, breakdown: Breakdown): string {
  const { dates } = state.params;
  const base = `${breakdown.duration.days} gün · ${breakdown.duration.nights} gece`;
  if (dates.mode === 'range' && dates.start && dates.end) {
    return `${shortDate(dates.start)} – ${shortDate(dates.end)} (${base})`;
  }
  return base;
}

function formatTravelers(state: TripPlanState): string {
  const { adults, children } = state.params.travelers;
  return children > 0 ? `${adults} yetişkin, ${children} çocuk` : `${adults} yetişkin`;
}

/** Clean, single-page budget sheet rendered only when printing / saving as PDF. */
export function PrintTripSheet({ state, breakdown }: { state: TripPlanState; breakdown: Breakdown }) {
  const { lines } = state;
  const routeName = getRouteName(state.route);
  const printedAt = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const over = breakdown.remaining != null && breakdown.remaining < 0;

  const flightDetail =
    lines.flight.source === 'imported' && lines.flight.imported
      ? [
          `${lines.flight.imported.airline} · ${lines.flight.imported.from} → ${lines.flight.imported.to}`,
          lines.flight.imported.fareName,
          lines.flight.imported.returnAt ? 'gidiş-dönüş' : 'tek yön',
          `${lines.flight.imported.passengers} yolcu`,
        ]
          .filter(Boolean)
          .join(' · ')
      : `${lines.flight.source === 'manual' ? 'Elle girildi' : 'Ortalama fiyat'} · ${formatTL(breakdown.flight.unit ?? 0)} × ${formatNumber(breakdown.flight.multiplier)} yetişkin eşdeğeri`;

  const stayDetail =
    lines.stay.source === 'imported' && lines.stay.imported
      ? [
          lines.stay.imported.name,
          lines.stay.imported.provider === 'airbnb' ? 'Airbnb' : 'Otel',
          `${formatTL(lines.stay.imported.nightlyPrice)} / gece`,
          `${lines.stay.imported.nights} gece`,
        ]
          .filter(Boolean)
          .join(' · ')
      : breakdown.duration.nights === 0
        ? 'Günübirlik plan'
        : `${lines.stay.source === 'manual' ? 'Elle girildi' : 'Ortalama fiyat'} · ${formatTL(breakdown.stay.unit ?? 0)} × ${breakdown.rooms} oda × ${breakdown.duration.nights} gece`;

  const foodDetail = !breakdown.food.counted
    ? 'Hesaba eklenmedi'
    : `${lines.food.status === 'custom' ? 'Kendi tahminin' : 'Travel Friend önerisi'} · ${formatTL(breakdown.food.unit ?? 0)} × ${state.params.travelers.adults} yetişkin${state.params.travelers.children > 0 ? ` + ${state.params.travelers.children} çocuk (%${Math.round(CHILD_FACTOR.food * 100)})` : ''} × ${breakdown.duration.days} gün`;

  return (
    <article className="hidden print:block print:text-ocean-950" aria-label="Yazdırılabilir seyahat bütçe özeti">
      <header className="flex items-end justify-between border-b-2 border-ocean-600 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-ocean-700 uppercase">
            Travel Friend · Seyahat Bütçe Özeti
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ocean-950">{routeName}</h1>
          <p className="mt-1 text-sm text-ocean-900/75">
            {formatTripDates(state, breakdown)} · {formatTravelers(state)}
            {state.route?.kind === 'custom' && ` · ${CUSTOM_SCOPES[state.route.scope].label} ortalamaları`}
          </p>
        </div>
        <p className="text-xs text-ocean-900/60">Oluşturulma: {printedAt}</p>
      </header>

      <section className="mt-6">
        <h2 className="text-xs font-semibold tracking-wider text-ocean-700 uppercase">Maliyet Dökümü</h2>
        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-ocean-200 text-left text-xs text-ocean-900/60">
              <th className="py-2 font-semibold">Kalem</th>
              <th className="py-2 font-semibold">Detay</th>
              <th className="py-2 text-right font-semibold">Tutar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ocean-100">
            <tr>
              <td className="py-3 font-semibold">Uçak bileti</td>
              <td className="py-3 text-xs text-ocean-900/75">{flightDetail}</td>
              <td className="py-3 text-right font-mono font-semibold tabular-nums">
                {formatTL(breakdown.flight.total)}
              </td>
            </tr>
            <tr>
              <td className="py-3 font-semibold">Konaklama</td>
              <td className="py-3 text-xs text-ocean-900/75">{stayDetail}</td>
              <td className="py-3 text-right font-mono font-semibold tabular-nums">{formatTL(breakdown.stay.total)}</td>
            </tr>
            <tr>
              <td className="py-3 font-semibold">Yemek</td>
              <td className="py-3 text-xs text-ocean-900/75">{foodDetail}</td>
              <td className="py-3 text-right font-mono font-semibold tabular-nums">{formatTL(breakdown.food.total)}</td>
            </tr>
            {breakdown.extras.items.length > 0 ? (
              breakdown.extras.items.map((x) => (
                <tr key={x.id}>
                  <td className="py-2.5 font-medium text-ocean-900">Ekstra · {x.label || 'İsimsiz kalem'}</td>
                  <td className="py-2.5 text-xs text-ocean-900/70">
                    {formatTL(x.amount ?? 0)} ({EXTRA_BASIS_LABELS[x.basis]})
                    {x.multiplier !== 1 ? ` × ${formatNumber(x.multiplier)}` : ''}
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold tabular-nums">{formatTL(x.total)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="py-2.5 font-medium text-ocean-900/70">Ekstra harcamalar</td>
                <td className="py-2.5 text-xs text-ocean-900/50">Ekstra kalem eklenmedi</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatTL(0)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="mt-6 grid grid-cols-4 gap-3 rounded-2xl border border-ocean-200 bg-ocean-50/40 p-4">
        <div>
          <p className="text-[11px] font-medium text-ocean-900/60">Toplam Maliyet</p>
          <p className="mt-0.5 font-mono text-lg font-bold tabular-nums">{formatTL(breakdown.total)}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-ocean-900/60">Hedef Bütçe</p>
          <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums">
            {breakdown.budget == null ? '—' : formatTL(breakdown.budget)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-ocean-900/60">{over ? 'Bütçe Açığı' : 'Kalan Bütçe'}</p>
          <p
            className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
              breakdown.remaining == null ? 'text-ocean-950' : over ? 'text-coral-600' : 'text-emerald-700'
            }`}>
            {breakdown.remaining == null
              ? '—'
              : over
                ? `−${formatTL(-breakdown.remaining)}`
                : `+${formatTL(breakdown.remaining)}`}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-ocean-900/60">Kişi Başı / Günlük</p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
            {formatTL(breakdown.perPerson)} / {formatTL(breakdown.perDay)}
          </p>
        </div>
      </section>

      {!breakdown.food.counted && (
        <p className="mt-3 text-xs text-coral-700">
          Not: Yemek harcaması hesaba eklenmemiştir; gerçek toplam maliyet daha yüksek olabilir.
        </p>
      )}

      <footer className="mt-8 border-t border-ocean-100 pt-3 text-[11px] text-ocean-900/50">
        Travel Friend ile oluşturuldu · Gösterilen tutarlar bütçe planlama amaçlıdır.
      </footer>
    </article>
  );
}
