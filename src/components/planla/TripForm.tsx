'use client';

import { useTripPlan } from '@/lib/trip/store';
import { getDuration } from '@/lib/trip/calc';
import type { DateInput } from '@/lib/trip/types';
import { MoneyInput, Segmented, Stepper } from '@/components/ui/fields';

const DATE_MODES = [
  { value: 'days', label: 'Gün sayısı' },
  { value: 'range', label: 'Tarih aralığı' },
] as const;

const dateInputClass =
  'min-h-11 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 text-sm text-ocean-950 outline-none transition focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100';

export function TripForm() {
  const { state, dispatch } = useTripPlan();
  const { budget, dates, travelers } = state.params;
  const duration = getDuration(dates);

  const setDates = (next: DateInput) => dispatch({ type: 'setDates', dates: next });

  const switchMode = (mode: DateInput['mode']) => {
    if (mode === dates.mode) return;
    // Keep the trip length when switching from a valid range to a day count.
    setDates(mode === 'days' ? { mode, days: duration.valid ? duration.days : 4 } : { mode, start: '', end: '' });
  };

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1.3fr_1fr]">
        {/* Budget */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ocean-950">Toplam bütçe</h2>
          <MoneyInput
            label="Toplam bütçe (TL)"
            hideLabel
            size="lg"
            value={budget}
            placeholder="Örn. 60.000"
            onChange={(v) => dispatch({ type: 'setBudget', budget: v })}
          />
          <p className="mt-2 text-xs text-ocean-900/50">Tüm yolcular için, uçuş dahil.</p>
        </div>

        {/* Dates */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ocean-950">Süre</h2>
            <Segmented label="Süre giriş şekli" value={dates.mode} options={DATE_MODES} onChange={switchMode} />
          </div>
          {dates.mode === 'days' ? (
            <Stepper
              label="Gün"
              hint={dates.days && dates.days > 1 ? `${dates.days - 1} gece konaklama` : 'Günübirlik'}
              value={dates.days ?? 1}
              min={1}
              max={30}
              onChange={(v) => setDates({ mode: 'days', days: v })}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Gidiş</span>
                <input
                  type="date"
                  value={dates.start}
                  max={dates.end || undefined}
                  onChange={(e) => setDates({ ...dates, start: e.target.value })}
                  className={dateInputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Dönüş</span>
                <input
                  type="date"
                  value={dates.end}
                  min={dates.start || undefined}
                  onChange={(e) => setDates({ ...dates, end: e.target.value })}
                  className={dateInputClass}
                />
              </label>
            </div>
          )}
          <p className={`mt-2 text-xs ${duration.valid ? 'text-ocean-900/50' : 'text-coral-600'}`}>
            {duration.valid ? (
              <>
                <span className="font-semibold text-ocean-700">{duration.days} gün</span> ·{' '}
                <span className="font-semibold text-ocean-700">{duration.nights} gece</span> otomatik hesaplandı
              </>
            ) : (
              duration.error
            )}
          </p>
        </div>

        {/* Travelers */}
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ocean-950">Kişi sayısı</h2>
          <div className="flex flex-col gap-2">
            <Stepper
              label="Yetişkin"
              hint="12 yaş ve üzeri"
              value={travelers.adults}
              min={1}
              max={12}
              onChange={(v) => dispatch({ type: 'setTravelers', travelers: { ...travelers, adults: v } })}
            />
            <Stepper
              label="Çocuk"
              hint="2–11 yaş"
              value={travelers.children}
              min={0}
              max={10}
              onChange={(v) => dispatch({ type: 'setTravelers', travelers: { ...travelers, children: v } })}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
