'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  BedIcon,
  CheckIcon,
  CloseIcon,
  PlaneIcon,
  PlusIcon,
  TicketIcon,
  UndoIcon,
  UtensilsIcon,
} from '@/components/icons';
import { placeForDestination } from '@/lib/flights/places';
import { stayCityForRoute } from '@/lib/stays/cities';
import { useTripPlan } from '@/lib/trip/store';
import { autoRooms, CHILD_FACTOR, EXTRA_BASIS_LABELS, formatNumber, formatTL } from '@/lib/trip/calc';
import { findDestination } from '@/lib/trip/destinations';
import type { ExtraBasis, ExtraTemplate, TripPlanState, Travelers } from '@/lib/trip/types';
import { MoneyInput, SourceBadge, Stepper } from '@/components/ui/fields';

const GENERIC_EXTRAS: ExtraTemplate[] = [
  { label: 'Müze girişi', amount: 600, basis: 'person' },
  { label: 'Araç kiralama', amount: 2000, basis: 'day' },
  { label: 'Hediyelik', amount: 2000, basis: 'trip' },
  { label: 'Seyahat sigortası', amount: 700, basis: 'person' },
  { label: 'Havalimanı transferi', amount: 1500, basis: 'trip' },
];

function peopleText(t: Travelers, childFactor?: number) {
  const parts = [`${t.adults} yetişkin`];
  if (t.children > 0) {
    parts.push(
      childFactor != null && childFactor < 1
        ? `${t.children} çocuk (%${Math.round(childFactor * 100)})`
        : `${t.children} çocuk`,
    );
  }
  return parts.join(' + ');
}

/** /ucuslar link prefilled from the plan; searches right away when dates are known. */
function flightSearchHref(state: TripPlanState): string {
  const p = new URLSearchParams({ from: 'ISTANBUL' });
  const placeId =
    state.route?.kind === 'preset'
      ? placeForDestination(state.route.destinationId)?.id
      : stayCityForRoute(state.route)?.flightPlaceId;
  if (placeId) p.set('to', placeId);
  const { dates, travelers } = state.params;
  if (dates.mode === 'range' && dates.start && dates.end) {
    p.set('depart', dates.start);
    p.set('return', dates.end);
  }
  p.set('adults', String(travelers.adults));
  p.set('children', String(travelers.children));
  return `/ucuslar?${p.toString()}`;
}

/** /konaklama link prefilled from the plan; searches right away when dates are known. */
function staySearchHref(state: TripPlanState, rooms: number): string {
  const p = new URLSearchParams();
  const city = stayCityForRoute(state.route);
  if (city) p.set('city', city.id);
  const { dates, travelers } = state.params;
  if (dates.mode === 'range' && dates.start && dates.end > dates.start) {
    p.set('checkin', dates.start);
    p.set('checkout', dates.end);
  }
  p.set('adults', String(travelers.adults));
  p.set('children', String(travelers.children));
  p.set('rooms', String(Math.min(rooms, travelers.adults)));
  return `/konaklama?${p.toString()}`;
}

export function BudgetCalculator() {
  const { state, dispatch, breakdown } = useTripPlan();
  if (!breakdown || !state.route) return null;

  const { lines, params } = state;
  const t = params.travelers;
  const { days, nights } = breakdown.duration;
  const destination = state.route.kind === 'preset' ? findDestination(state.route.destinationId) : undefined;

  const quickExtras = [...(destination?.suggestedExtras ?? []), ...GENERIC_EXTRAS].filter(
    (tpl, i, arr) =>
      arr.findIndex((x) => x.label === tpl.label) === i &&
      !lines.extras.some((x) => x.label.toLocaleLowerCase('tr') === tpl.label.toLocaleLowerCase('tr')),
  );

  const addExtra = (tpl?: ExtraTemplate) =>
    dispatch({
      type: 'addExtra',
      item: {
        id: crypto.randomUUID(),
        label: tpl?.label ?? '',
        amount: tpl?.amount ?? null,
        basis: tpl?.basis ?? 'trip',
      },
    });

  return (
    <div className="flex flex-col gap-4">
      {/* ---------------- Flight ---------------- */}
      <LineCard
        icon={<PlaneIcon size={20} />}
        tone="bg-ocean-100 text-ocean-700"
        title="Uçak bileti"
        badge={
          lines.flight.source === 'imported' ? (
            <SourceBadge tone="imported">Uçuşlar sayfasından</SourceBadge>
          ) : lines.flight.source === 'manual' ? (
            <SourceBadge tone="manual">Elle girildi</SourceBadge>
          ) : (
            <SourceBadge tone="estimate">Ortalama fiyat</SourceBadge>
          )
        }
        total={breakdown.flight.total}>
        {lines.flight.source === 'imported' && lines.flight.imported ? (
          <>
            <ImportedRow
              title={`${lines.flight.imported.airline} · ${lines.flight.imported.from} → ${lines.flight.imported.to}`}
              detail={[
                lines.flight.imported.fareName,
                lines.flight.imported.returnAt ? 'gidiş-dönüş' : 'tek yön',
                `${lines.flight.imported.passengers} yolcu`,
                lines.flight.imported.stops === 0 ? 'direkt' : `${lines.flight.imported.stops} aktarma`,
              ]
                .filter(Boolean)
                .join(' · ')}
              onReset={() => dispatch({ type: 'resetFlight' })}
            />
            {lines.flight.imported.passengers !== breakdown.people && (
              <p className="mt-2 text-xs text-coral-600">
                Bu uçuş {lines.flight.imported.passengers} yolcu için fiyatlandı, planda {breakdown.people} kişi var.{' '}
                <Link href={flightSearchHref(state)} className="font-semibold underline underline-offset-2">
                  Yeniden ara
                </Link>
              </p>
            )}
            {!lines.flight.imported.returnAt && (
              <p className="mt-2 text-xs text-ocean-900/50">Tek yön bilet aktarıldı; dönüş ücreti dahil değil.</p>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <MoneyInput
                label="Kişi başı gidiş-dönüş"
                className="w-full sm:w-56"
                value={breakdown.flight.unit}
                onChange={(v) => dispatch({ type: 'setFlightManual', perAdult: v })}
              />
              {lines.flight.source === 'manual' && (
                <ResetButton onClick={() => dispatch({ type: 'resetFlight' })}>Ortalamaya dön</ResetButton>
              )}
              <Link
                href={flightSearchHref(state)}
                className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-coral-600 transition hover:bg-coral-50">
                <PlaneIcon size={16} /> Gerçek uçuşları kıyasla
              </Link>
            </div>
            <Formula>
              {formatTL(breakdown.flight.unit ?? 0)} × {peopleText(t, CHILD_FACTOR.flight)}
            </Formula>
          </>
        )}
      </LineCard>

      {/* ---------------- Stay ---------------- */}
      <LineCard
        icon={<BedIcon size={20} />}
        tone="bg-ocean-50 text-ocean-500"
        title="Konaklama"
        badge={
          lines.stay.source === 'imported' ? (
            <SourceBadge tone="imported">Konaklama sayfasından</SourceBadge>
          ) : lines.stay.source === 'manual' ? (
            <SourceBadge tone="manual">Elle girildi</SourceBadge>
          ) : (
            <SourceBadge tone="estimate">Ortalama fiyat</SourceBadge>
          )
        }
        total={breakdown.stay.total}>
        {lines.stay.source === 'imported' && lines.stay.imported ? (
          <>
            <ImportedRow
              title={lines.stay.imported.name}
              detail={[
                `${lines.stay.imported.provider === 'airbnb' ? 'Airbnb' : 'Otel'}${
                  lines.stay.imported.propertyType ? ` · ${lines.stay.imported.propertyType}` : ''
                }`,
                lines.stay.imported.location,
                `${formatTL(lines.stay.imported.nightlyPrice)} / gece`,
                `${lines.stay.imported.nights} gece`,
                lines.stay.imported.provider === 'hotel' && lines.stay.imported.rooms
                  ? `${lines.stay.imported.rooms} oda`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              onReset={() => dispatch({ type: 'resetStay' })}
            />
            {(lines.stay.imported.nights !== nights ||
              (lines.stay.imported.travelers &&
                lines.stay.imported.travelers.adults + lines.stay.imported.travelers.children !== breakdown.people)) && (
              <p className="mt-2 text-xs text-coral-600">
                Bu konaklama {lines.stay.imported.nights} gece
                {lines.stay.imported.travelers &&
                  `, ${lines.stay.imported.travelers.adults + lines.stay.imported.travelers.children} misafir`}{' '}
                için fiyatlandı; plan {nights} gece, {breakdown.people} kişi.{' '}
                <Link href={staySearchHref(state, breakdown.rooms)} className="font-semibold underline underline-offset-2">
                  Yeniden ara
                </Link>
              </p>
            )}
          </>
        ) : nights === 0 ? (
          <p className="text-sm text-ocean-900/60">Günübirlik plan — konaklama gerekmiyor.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <MoneyInput
                label="Gecelik oda ücreti"
                className="w-full sm:w-56"
                value={breakdown.stay.unit}
                onChange={(v) => dispatch({ type: 'setStayManual', perRoomNight: v })}
              />
              <div className="w-full sm:w-60">
                <Stepper
                  label="Oda"
                  hint={lines.stay.rooms == null ? 'Otomatik (2 yetişkin/oda)' : 'Elle seçildi'}
                  value={breakdown.rooms}
                  min={1}
                  max={10}
                  onChange={(v) => dispatch({ type: 'setStayRooms', rooms: v === autoRooms(t) ? null : v })}
                />
              </div>
              {lines.stay.source === 'manual' && (
                <ResetButton onClick={() => dispatch({ type: 'resetStay' })}>Ortalamaya dön</ResetButton>
              )}
            </div>
            <Link
              href={staySearchHref(state, breakdown.rooms)}
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-coral-600 transition hover:bg-coral-50">
              <BedIcon size={16} /> Gerçek konaklama seçeneklerini kıyasla
            </Link>
            <Formula>
              {formatTL(breakdown.stay.unit ?? 0)} × {breakdown.rooms} oda × {nights} gece
            </Formula>
          </>
        )}
      </LineCard>

      {/* ---------------- Food ---------------- */}
      <LineCard
        icon={<UtensilsIcon size={20} />}
        tone="bg-coral-100 text-coral-600"
        title="Yemek"
        badge={
          lines.food.status === 'accepted' ? (
            <SourceBadge tone="estimate">Öneri kabul edildi</SourceBadge>
          ) : lines.food.status === 'custom' ? (
            <SourceBadge tone="manual">Kendi tahminin</SourceBadge>
          ) : (
            <SourceBadge tone="pending">Henüz eklenmedi</SourceBadge>
          )
        }
        total={breakdown.food.total}
        muted={!breakdown.food.counted}>
        <div className="flex flex-col gap-3">
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 ring-1 ${
              lines.food.status === 'accepted' ? 'bg-emerald-50 ring-emerald-200' : 'bg-coral-50/70 ring-coral-100'
            }`}>
            <div>
              <p className="text-xs font-medium text-ocean-900/60">
                Travel Friend önerisi{destination ? ` · ${destination.name}` : ''}
              </p>
              <p className="font-mono text-base font-semibold text-ocean-950 tabular-nums">
                {formatTL(breakdown.food.suggested)}
                <span className="ml-1 font-sans text-xs font-normal text-ocean-900/50">/ kişi / gün</span>
              </p>
            </div>
            {lines.food.status === 'accepted' ? (
              <span className="flex min-h-10 items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <CheckIcon size={16} /> Hesaba eklendi
              </span>
            ) : (
              <button
                type="button"
                onClick={() => dispatch({ type: 'acceptFoodSuggestion' })}
                className="flex min-h-10 items-center gap-1.5 rounded-xl bg-coral-500 px-4 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600">
                <CheckIcon size={16} /> Öneriyi Kabul Et
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <MoneyInput
              label="…ya da kendi günlük tahminin (kişi başı)"
              className="w-full sm:w-72"
              placeholder={formatNumber(breakdown.food.suggested)}
              value={lines.food.status === 'custom' ? lines.food.customPerAdultDay : null}
              onChange={(v) =>
                v == null && lines.food.status === 'custom'
                  ? dispatch({ type: 'resetFood' })
                  : dispatch({ type: 'setFoodCustom', perAdultDay: v })
              }
            />
            {lines.food.status !== 'pending' && (
              <ResetButton onClick={() => dispatch({ type: 'resetFood' })}>Hesaptan çıkar</ResetButton>
            )}
          </div>

          {breakdown.food.counted ? (
            <Formula>
              {formatTL(breakdown.food.unit ?? 0)} × {peopleText(t, CHILD_FACTOR.food)} × {days} gün
            </Formula>
          ) : (
            <p className="text-xs text-coral-600">
              Yemek tutarı toplam maliyete dahil değil. Öneriyi kabul et ya da kendi tahminini yaz.
            </p>
          )}
        </div>
      </LineCard>

      {/* ---------------- Extras ---------------- */}
      <LineCard
        icon={<TicketIcon size={20} />}
        tone="bg-coral-50 text-coral-500"
        title="Ekstra harcamalar"
        badge={
          <SourceBadge tone="estimate">
            {lines.extras.length} kalem
          </SourceBadge>
        }
        total={breakdown.extras.total}>
        <div className="flex flex-col gap-3">
          {breakdown.extras.items.length > 0 && (
            <ul className="flex flex-col gap-2">
              {breakdown.extras.items.map((x) => (
                <li
                  key={x.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl bg-ocean-50/60 p-2 ring-1 ring-ocean-100 sm:grid-cols-[1.4fr_1fr_8rem_6.5rem_auto]">
                  <input
                    aria-label="Kalem adı"
                    value={x.label}
                    placeholder="Kalem adı"
                    maxLength={40}
                    onChange={(e) => dispatch({ type: 'updateExtra', id: x.id, patch: { label: e.target.value } })}
                    className="col-span-1 min-h-10 min-w-0 w-full rounded-xl border border-transparent bg-white px-3 text-sm outline-none focus:border-ocean-300 focus:ring-2 focus:ring-ocean-100"
                  />
                  <button
                    type="button"
                    aria-label={`${x.label || 'Kalemi'} sil`}
                    onClick={() => dispatch({ type: 'removeExtra', id: x.id })}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-ocean-900/40 transition hover:bg-coral-50 hover:text-coral-600 sm:order-last">
                    <CloseIcon size={16} />
                  </button>
                  <MoneyInput
                    label="Tutar"
                    hideLabel
                    value={x.amount}
                    onChange={(v) => dispatch({ type: 'updateExtra', id: x.id, patch: { amount: v } })}
                  />
                  <select
                    aria-label="Hesaplama şekli"
                    value={x.basis}
                    onChange={(e) =>
                      dispatch({ type: 'updateExtra', id: x.id, patch: { basis: e.target.value as ExtraBasis } })
                    }
                    className="min-h-11 rounded-xl border border-ocean-100 bg-white px-2 text-sm outline-none focus:border-ocean-300">
                    {(Object.keys(EXTRA_BASIS_LABELS) as ExtraBasis[]).map((b) => (
                      <option key={b} value={b}>
                        {EXTRA_BASIS_LABELS[b]}
                      </option>
                    ))}
                  </select>
                  <p className="col-span-2 text-right font-mono text-sm font-semibold text-ocean-950 tabular-nums sm:col-span-1">
                    {x.multiplier !== 1 && (
                      <span className="mr-1 font-sans text-[11px] font-normal text-ocean-900/40">
                        ×{formatNumber(x.multiplier)}
                      </span>
                    )}
                    {formatTL(x.total)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addExtra()}
              className="flex min-h-10 items-center gap-1.5 rounded-xl bg-ocean-600 px-3.5 text-sm font-semibold text-white transition hover:bg-ocean-700">
              <PlusIcon size={16} /> Kalem ekle
            </button>
            {quickExtras.slice(0, 6).map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => addExtra(tpl)}
                className="flex min-h-10 items-center gap-1 rounded-xl bg-white px-3 text-xs font-medium text-ocean-700 ring-1 ring-ocean-100 transition hover:bg-ocean-50">
                <PlusIcon size={12} /> {tpl.label}
              </button>
            ))}
          </div>
        </div>
      </LineCard>
    </div>
  );
}

function LineCard({
  icon,
  tone,
  title,
  badge,
  total,
  muted,
  children,
}: {
  icon: ReactNode;
  tone: string;
  title: string;
  badge: ReactNode;
  total: number;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${tone}`}>{icon}</span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-ocean-950">{title}</h3>
            <div className="mt-0.5">{badge}</div>
          </div>
        </div>
        <p
          className={`shrink-0 font-mono text-lg font-semibold tabular-nums ${
            muted ? 'text-ocean-900/30 line-through decoration-1' : 'text-ocean-950'
          }`}>
          {formatTL(total)}
        </p>
      </header>
      {children}
    </section>
  );
}

function Formula({ children }: { children: ReactNode }) {
  return <p className="mt-3 break-words font-mono text-xs text-ocean-900/50">= {children}</p>;
}

function ResetButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-ocean-700 transition hover:bg-ocean-50">
      <UndoIcon size={16} /> {children}
    </button>
  );
}

function ImportedRow({ title, detail, onReset }: { title: string; detail: string; onReset: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 ring-1 ring-emerald-200">
      <div>
        <p className="text-sm font-semibold text-ocean-950">{title}</p>
        <p className="text-xs text-ocean-900/60">{detail}</p>
      </div>
      <ResetButton onClick={onReset}>Tahmine dön</ResetButton>
    </div>
  );
}
