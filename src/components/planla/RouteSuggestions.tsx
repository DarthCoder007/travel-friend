'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRightIcon, CheckIcon, MapPinIcon } from '@/components/icons';
import { useTripPlan } from '@/lib/trip/store';
import { estimateRoute, formatTL, type RouteEstimate } from '@/lib/trip/calc';
import { CUSTOM_SCOPES, DESTINATIONS, VISA_LABELS } from '@/lib/trip/destinations';
import { customRoute } from '@/lib/trip/state';
import type { CustomScope, RouteChoice, Scope } from '@/lib/trip/types';
import { Segmented } from '@/components/ui/fields';

const SCOPE_FILTERS = [
  { value: 'all', label: 'Tümü' },
  { value: 'domestic', label: 'Yurt içi' },
  { value: 'abroad', label: 'Yurt dışı' },
] as const;

type ScopeFilter = 'all' | Scope;

export function RouteSuggestions({ onPick }: { onPick: (route: RouteChoice) => void }) {
  const { state } = useTripPlan();
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [showOver, setShowOver] = useState(false);

  const estimates = useMemo(
    () =>
      DESTINATIONS.map((d) => estimateRoute(d, state.params))
        .filter((e): e is RouteEstimate => e !== null)
        .sort((a, b) => a.total - b.total),
    [state.params],
  );

  const ready = estimates.length > 0;
  const scoped = estimates.filter((e) => scope === 'all' || e.destination.scope === scope);
  const affordable = scoped.filter((e) => e.fit !== 'over');
  const over = scoped.filter((e) => e.fit === 'over');
  const visible = showOver ? scoped : affordable;
  const selectedId = state.route?.kind === 'preset' ? state.route.destinationId : null;

  return (
    <section aria-labelledby="routes-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="routes-title" className="text-lg font-semibold text-ocean-950">
            Bütçene uygun rotalar
          </h2>
          <p className="text-sm text-ocean-900/60">
            {ready
              ? `${affordable.length} rota bütçene yetiyor veya sınırda. Detaylı hesap için bir karta dokun.`
              : 'Bütçe ve süreyi gir, uygun rotaları hemen listeleyelim.'}
          </p>
        </div>
        {ready && <Segmented label="Rota türü" value={scope} options={SCOPE_FILTERS} onChange={setScope} />}
      </div>

      {ready && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((e) => (
            <li key={e.destination.id}>
              <RouteCard
                estimate={e}
                selected={selectedId === e.destination.id}
                onSelect={() => onPick({ kind: 'preset', destinationId: e.destination.id })}
              />
            </li>
          ))}
          {visible.length === 0 && (
            <li className="rounded-3xl border-2 border-dashed border-ocean-200 bg-white/60 px-6 py-10 text-center text-sm text-ocean-900/60 sm:col-span-2 lg:col-span-3">
              Bu bütçeyle bu filtrede rota bulunamadı. Süreyi kısaltmayı, bütçeyi artırmayı ya da kendi rotanı
              eklemeyi dene.
            </li>
          )}
        </ul>
      )}

      {ready && over.length > 0 && (
        <button
          type="button"
          onClick={() => setShowOver((v) => !v)}
          className="self-center rounded-full px-4 py-2 text-sm font-semibold text-ocean-700 transition hover:bg-ocean-50">
          {showOver ? 'Sadece uygun rotaları göster' : `Bütçeyi aşan ${over.length} rotayı da göster`}
        </button>
      )}

      <CustomRouteForm onPick={onPick} />
    </section>
  );
}

const FIT_STYLES = {
  fits: { badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', label: 'Bütçeye uygun' },
  tight: { badge: 'bg-amber-50 text-amber-700 ring-amber-200', label: 'Sınırda' },
  over: { badge: 'bg-coral-50 text-coral-600 ring-coral-200', label: 'Bütçeyi aşıyor' },
} as const;

function RouteCard({
  estimate,
  selected,
  onSelect,
}: {
  estimate: RouteEstimate;
  selected: boolean;
  onSelect: () => void;
}) {
  const { destination: d, total, remaining, fit } = estimate;
  const style = FIT_STYLES[fit];
  const parts = [
    { label: 'Uçuş', value: estimate.flight },
    { label: 'Konaklama', value: estimate.stay },
    { label: 'Yemek', value: estimate.food },
    { label: 'Yerel', value: estimate.local },
  ];

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`group flex h-full w-full flex-col overflow-hidden rounded-3xl bg-white text-left shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-4 focus-visible:ring-ocean-300 focus-visible:outline-none ${
        selected ? 'ring-2 ring-coral-400' : 'ring-ocean-100'
      } ${fit === 'over' ? 'opacity-80' : ''}`}>
      <div className={`relative bg-gradient-to-br ${d.accent} px-5 pt-4 pb-5 text-white`}>
        <div className="flex items-center justify-between text-xs font-medium text-white/85">
          <span>
            {d.region} · {d.country}
          </span>
          <span className="rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-white/30">
            {d.countryCode}
          </span>
        </div>
        <h3 className="mt-2 text-xl font-semibold tracking-tight">{d.name}</h3>
        <p className="mt-0.5 text-sm text-white/85">{d.tagline}</p>
        {selected && (
          <span className="absolute top-3 right-3 hidden h-7 w-7 items-center justify-center rounded-full bg-white text-coral-500 shadow sm:flex">
            <CheckIcon size={16} />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${style.badge}`}>
            {style.label}
          </span>
          <span className="rounded-full bg-ocean-50 px-2 py-0.5 text-[11px] font-medium text-ocean-700 ring-1 ring-ocean-100">
            {VISA_LABELS[d.visa]}
          </span>
          <span className="rounded-full bg-ocean-50 px-2 py-0.5 font-mono text-[11px] text-ocean-700 ring-1 ring-ocean-100">
            IST → {d.airport}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
          {parts.map((p) => (
            <div key={p.label} className="flex justify-between">
              <dt className="text-ocean-900/50">{p.label}</dt>
              <dd className="font-mono text-ocean-900/80 tabular-nums">{formatTL(p.value)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-auto flex items-end justify-between border-t border-ocean-100 pt-3">
          <div>
            <p className="text-[11px] font-medium text-ocean-900/50">Tahmini toplam</p>
            <p className="font-mono text-lg font-semibold text-ocean-950 tabular-nums">{formatTL(total)}</p>
            <p className={`text-xs font-semibold ${remaining >= 0 ? 'text-emerald-600' : 'text-coral-600'}`}>
              {remaining >= 0 ? `${formatTL(remaining)} artar` : `${formatTL(-remaining)} aşar`}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-coral-500 text-white shadow-md shadow-coral-500/25 transition group-hover:translate-x-0.5">
            <ArrowRightIcon size={18} />
          </span>
        </div>
      </div>
    </button>
  );
}

const SCOPE_OPTIONS = Object.entries(CUSTOM_SCOPES) as [CustomScope, (typeof CUSTOM_SCOPES)[CustomScope]][];

function CustomRouteForm({ onPick }: { onPick: (route: RouteChoice) => void }) {
  const [name, setName] = useState('');
  const [scope, setScope] = useState<CustomScope>('nearby');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onPick(customRoute(name, scope));
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-3xl border-2 border-dashed border-ocean-200 bg-white/70 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-50 text-coral-500">
          <MapPinIcon size={20} />
        </span>
        <div>
          <h3 className="text-base font-semibold text-ocean-950">Aklında başka bir rota mı var?</h3>
          <p className="text-sm text-ocean-900/60">
            Adını yaz, bölgeyi seç; ortalama fiyatlarla başlayalım, sonra hepsini elle düzenleyebilirsin.
          </p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Rota adı</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Lizbon, Batum, Kaş…"
            maxLength={40}
            className="min-h-11 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 text-sm outline-none transition focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ocean-900/60">Bölge</span>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as CustomScope)}
            className="min-h-11 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 text-sm outline-none transition focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100">
            {SCOPE_OPTIONS.map(([key, s]) => (
              <option key={key} value={key}>
                {s.label} — {s.hint}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={!name.trim()}
          className="min-h-11 self-end rounded-2xl bg-ocean-600 px-5 text-sm font-semibold text-white shadow-md shadow-ocean-600/20 transition hover:bg-ocean-700 disabled:cursor-not-allowed disabled:opacity-50">
          Hesapla
        </button>
      </div>
    </form>
  );
}
