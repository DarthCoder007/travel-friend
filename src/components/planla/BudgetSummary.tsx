'use client';

import { useState } from 'react';
import { CheckIcon, PrinterIcon, ShareIcon } from '@/components/icons';
import { toast } from '@/lib/alerts/toastStore';
import { formatTL, getRouteName } from '@/lib/trip/calc';
import { buildShareUrl } from '@/lib/trip/share';
import { useTripPlan } from '@/lib/trip/store';

const SEGMENTS = [
  { key: 'flight', label: 'Uçuş', color: 'bg-ocean-600' },
  { key: 'stay', label: 'Konaklama', color: 'bg-ocean-300' },
  { key: 'food', label: 'Yemek', color: 'bg-coral-400' },
  { key: 'extras', label: 'Ekstralar', color: 'bg-amber-300' },
] as const;

/** Full comparison panel (sidebar on desktop, below the calculator on mobile). */
export function BudgetSummary() {
  const { state, breakdown } = useTripPlan();
  const [copied, setCopied] = useState(false);
  if (!breakdown) return null;

  const { total, budget, remaining } = breakdown;
  const over = remaining != null && remaining < 0;
  const values = {
    flight: breakdown.flight.total,
    stay: breakdown.stay.total,
    food: breakdown.food.total,
    extras: breakdown.extras.total,
  };
  const scale = Math.max(total, budget ?? 0, 1);
  const usedPct = budget ? Math.round((total / budget) * 100) : null;

  const copyShareLink = async () => {
    const url = buildShareUrl(state, window.location.origin);
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      try {
        const input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        ok = document.execCommand('copy');
        document.body.removeChild(input);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      toast({
        tone: 'success',
        title: 'Plan linki kopyalandı',
        body: 'Linki paylaştığın kişi kendi planını ezmeden önizleyip yükleyebilir.',
      });
    } else {
      toast({
        tone: 'warning',
        title: 'Link kopyalanamadı',
        body: 'Tarayıcı pano izni vermedi; adres çubuğundan paylaşmayı dene.',
      });
    }
  };

  return (
    <section
      aria-labelledby="summary-title"
      className={`overflow-hidden rounded-3xl bg-white shadow-lg ring-2 ${
        remaining == null ? 'ring-ocean-100' : over ? 'ring-coral-300' : 'ring-emerald-300'
      }`}>
      <div className="p-5 sm:p-6">
        <p className="text-xs font-medium text-ocean-900/50">{getRouteName(state.route)} · bütçe özeti</p>
        <h2 id="summary-title" className="sr-only">
          Bütçe kıyaslama sonucu
        </h2>

        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-ocean-900/60">Bütçen</dt>
            <dd className="font-mono font-semibold text-ocean-950 tabular-nums">
              {budget == null ? '—' : formatTL(budget)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ocean-900/60">Toplam maliyet</dt>
            <dd className="font-mono font-semibold text-ocean-950 tabular-nums">{formatTL(total)}</dd>
          </div>
        </dl>

        {/* Stacked bar: spending vs budget */}
        <div className="mt-4">
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-ocean-50 ring-1 ring-ocean-100">
            <div className="flex h-full">
              {SEGMENTS.map((s) =>
                values[s.key] > 0 ? (
                  <div key={s.key} className={s.color} style={{ width: `${(values[s.key] / scale) * 100}%` }} />
                ) : null,
              )}
            </div>
            {budget != null && budget < scale && (
              <div
                className="absolute inset-y-0 w-0.5 bg-ocean-950"
                style={{ left: `${(budget / scale) * 100}%` }}
                aria-hidden
              />
            )}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            {SEGMENTS.map((s) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.color}`} />
                <span className="text-ocean-900/60">{s.label}</span>
                <span className="ml-auto font-mono text-ocean-900/80 tabular-nums">{formatTL(values[s.key])}</span>
              </li>
            ))}
          </ul>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
            <dt className="text-ocean-900/50">Kişi başı</dt>
            <dd className="font-mono text-sm font-semibold text-ocean-950 tabular-nums">
              {formatTL(breakdown.perPerson)}
            </dd>
          </div>
          <div className="rounded-2xl bg-ocean-50/70 px-3 py-2">
            <dt className="text-ocean-900/50">Günlük ortalama</dt>
            <dd className="font-mono text-sm font-semibold text-ocean-950 tabular-nums">
              {formatTL(breakdown.perDay)}
            </dd>
          </div>
        </dl>

        {!breakdown.food.counted && (
          <p className="mt-3 rounded-xl bg-coral-50 px-3 py-2 text-xs text-coral-700">
            Yemek henüz hesaba eklenmedi; gerçek toplam daha yüksek olacak.
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-ocean-100 pt-4 print:hidden">
          <button
            type="button"
            onClick={copyShareLink}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-ocean-50 px-3 text-xs font-semibold text-ocean-800 ring-1 ring-ocean-200 transition hover:bg-ocean-100">
            {copied ? <CheckIcon size={15} className="text-emerald-600" /> : <ShareIcon size={15} />}
            {copied ? 'Kopyalandı' : 'Linki Kopyala'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-ocean-800 ring-1 ring-ocean-200 transition hover:bg-ocean-50">
            <PrinterIcon size={15} />
            PDF / Yazdır
          </button>
        </div>
      </div>

      <ResultBanner remaining={remaining} usedPct={usedPct} />
    </section>
  );
}

function ResultBanner({ remaining, usedPct }: { remaining: number | null; usedPct: number | null }) {
  if (remaining == null) {
    return (
      <div className="bg-ocean-50 px-5 py-4 text-sm text-ocean-900/70 sm:px-6">
        Kıyaslama için yukarıdan toplam bütçeni gir.
      </div>
    );
  }
  const over = remaining < 0;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`px-5 py-4 text-white sm:px-6 ${over ? 'bg-coral-500' : 'bg-emerald-600'}`}>
      <p className="text-xs font-medium text-white/85">
        {over ? 'Bütçe aşıldı' : 'Bütçe dahilinde'}
        {usedPct != null && ` · bütçenin %${usedPct}'i`}
      </p>
      <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
        {over ? `−${formatTL(-remaining)}` : `+${formatTL(remaining)}`}
      </p>
      <p className="text-sm text-white/90">{over ? 'açık oluşuyor' : 'cebinde kalıyor'}</p>
    </div>
  );
}

/** Compact bar that sticks to the bottom of the viewport on small screens. */
export function BudgetStickyBar() {
  const { breakdown } = useTripPlan();
  if (!breakdown) return null;
  const { total, remaining } = breakdown;
  const over = remaining != null && remaining < 0;

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 md:bottom-4 lg:hidden print:hidden">
      <a
        href="#butce-ozeti"
        className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-white shadow-xl ${
          remaining == null ? 'bg-ocean-700' : over ? 'bg-coral-500' : 'bg-emerald-600'
        }`}>
        <span>
          <span className="block text-[11px] font-medium text-white/80">Toplam</span>
          <span className="font-mono text-base font-semibold tabular-nums">{formatTL(total)}</span>
        </span>
        {remaining != null && (
          <span className="text-right">
            <span className="block text-[11px] font-medium text-white/80">{over ? 'Açık' : 'Kalan'}</span>
            <span className="font-mono text-base font-semibold tabular-nums">{formatTL(Math.abs(remaining))}</span>
          </span>
        )}
      </a>
    </div>
  );
}
