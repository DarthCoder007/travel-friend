'use client';

import type { ReactNode } from 'react';
import { ArrowRightIcon, BagIcon, CoffeeIcon, LuggageIcon, SeatIcon, TrolleyIcon } from '@/components/icons';
import { AIRLINES } from '@/lib/flights/airlines';
import { AIRPORTS } from '@/lib/flights/places';
import { dayDiff, formatDuration } from '@/lib/flights/results';
import type { AirlineCode, FareServices, FlightOffer, Itinerary } from '@/lib/flights/types';
import { formatTL } from '@/lib/trip/calc';

type Props = {
  offer: FlightOffer;
  passengers: number;
  cheapest: boolean;
  fastest: boolean;
  onSend: () => void;
};

export function FlightCard({ offer, passengers, cheapest, fastest, onSend }: Props) {
  const airline = AIRLINES[offer.airline];
  const highlighted = cheapest || fastest || !!offer.campaign;

  return (
    <article
      aria-label={`${airline.name}, ${formatTL(offer.totalPrice)}`}
      className={`overflow-hidden rounded-3xl bg-white shadow-sm ring-1 transition hover:shadow-md ${
        cheapest ? 'ring-2 ring-emerald-400' : fastest ? 'ring-2 ring-ocean-400' : 'ring-ocean-100'
      }`}>
      {highlighted && (
        <div className="flex gap-2 px-5 pt-4 sm:px-6">
          {cheapest && (
            <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
              En Uygun
            </span>
          )}
          {fastest && (
            <span className="rounded-full bg-ocean-600 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
              En Hızlı
            </span>
          )}
          {offer.campaign && (
            <span
              title={offer.campaign.title}
              className="rounded-full bg-coral-500 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white uppercase">
              Kampanya · {offer.campaign.label}
            </span>
          )}
        </div>
      )}

      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <AirlineBadge code={offer.airline} />
            <div>
              <p className="text-sm font-semibold text-ocean-950">{airline.name}</p>
              <p className="text-xs text-ocean-900/50">
                {offer.fareName} · {offer.outbound.segments.map((s) => s.flightNo).join(', ')}
              </p>
            </div>
          </div>

          <LegRow label="Gidiş" leg={offer.outbound} />
          {offer.inbound && <LegRow label="Dönüş" leg={offer.inbound} />}
          {!offer.inbound && offer.returnDate && <ReturnAtSource date={offer.returnDate} />}

          <ServiceTags services={offer.services} />
          {offer.servicesEstimated && (
            <p className="text-[11px] text-ocean-900/45">
              Bagaj ve hizmetler {AIRLINES[offer.airline].short} {offer.fareName} tarifesinin genel kuralına göre; satın
              almadan önce havayolunun sitesinde kontrol et.
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-ocean-100 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <div className="flex items-end justify-between gap-2 lg:block lg:text-right">
            <div>
              <p className="text-[11px] font-medium text-ocean-900/50">
                Toplam · {passengers} yolcu{offer.inbound || offer.returnDate ? ' · gidiş-dönüş' : ' · tek yön'}
              </p>
              {offer.totalBeforeDiscount != null && (
                <p className="font-mono text-sm text-ocean-900/40 line-through tabular-nums">
                  <span className="sr-only">Kampanyasız fiyat: </span>
                  {formatTL(offer.totalBeforeDiscount)}
                </p>
              )}
              <p
                className={`font-mono text-2xl font-semibold tabular-nums ${
                  offer.campaign ? 'text-coral-600' : 'text-ocean-950'
                }`}>
                {formatTL(offer.totalPrice)}
              </p>
              <p className="text-xs text-ocean-900/50">Yetişkin başı {formatTL(offer.pricePerAdult)}</p>
            </div>
            {offer.seatsLeft != null && (
              <p className="text-xs font-semibold text-coral-600">Son {offer.seatsLeft} koltuk</p>
            )}
          </div>
          <button
            type="button"
            onClick={onSend}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral-500 px-4 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600">
            Seyahat Planına Aktar
            <ArrowRightIcon size={16} />
          </button>
          {offer.verifyUrl && (
            <a
              href={offer.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-center text-xs font-semibold text-ocean-700 underline-offset-2 hover:underline">
              Bileti Kaynağında Doğrula ↗<span className="sr-only"> (Google Flights, yeni sekmede açılır)</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function AirlineBadge({ code, size = 'md' }: { code: AirlineCode; size?: 'sm' | 'md' }) {
  const a = AIRLINES[code];
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-xl font-mono font-bold ${a.badge} ${
        size === 'sm' ? 'h-6 w-6 text-[10px]' : 'h-11 w-11 text-sm'
      }`}>
      {code}
    </span>
  );
}

const time = (iso: string) => iso.slice(11, 16);

/** Live round trip: the combined fare is known, the return flight is chosen on Google Flights. */
function ReturnAtSource({ date }: { date: string }) {
  const label = new Date(`${date}T00:00:00Z`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });
  return (
    <div className="rounded-2xl bg-ocean-50/70 px-3 py-2 text-xs text-ocean-900/70 ring-1 ring-ocean-100">
      <span className="font-medium text-ocean-900">Dönüş · {label}</span> — fiyat gidiş-dönüş paket bilet fiyatıdır;
      dönüş uçuş saatini Google Flights’ta seçersin.
    </div>
  );
}

function LegRow({ label, leg }: { label: string; leg: Itinerary }) {
  const plusDays = dayDiff(leg.departAt, leg.arriveAt);
  const from = AIRPORTS[leg.from];
  const to = AIRPORTS[leg.to];
  const date = new Date(`${leg.departAt.slice(0, 10)}T00:00:00Z`).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
    timeZone: 'UTC',
  });

  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-5">
      <div>
        <p className="text-[11px] font-medium text-ocean-900/50">
          {label} · {date}
        </p>
        <p className="font-mono text-xl font-semibold text-ocean-950 tabular-nums">{time(leg.departAt)}</p>
        <p className="font-mono text-xs text-ocean-900/60" title={from?.name}>
          {leg.from}
        </p>
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-xs text-ocean-900/60">{formatDuration(leg.durationMin)}</p>
        <div className="relative flex w-full items-center">
          <span className="h-px flex-1 bg-ocean-200" />
          {leg.layovers.map((l) => (
            <span key={l.airport} className="mx-1 h-2 w-2 rounded-full bg-coral-400 ring-2 ring-white" />
          ))}
          <span className="h-px flex-1 bg-ocean-200" />
        </div>
        {leg.stops === 0 ? (
          <p className="text-xs font-semibold text-emerald-600">Direkt</p>
        ) : (
          <p className="text-xs font-semibold text-coral-600">
            {leg.stops} Aktarma
            <span className="font-normal text-ocean-900/50">
              {' '}
              · {leg.layovers.map((l) => `${l.airport} ${formatDuration(l.minutes)}`).join(', ')}
            </span>
          </p>
        )}
      </div>

      <div className="text-right">
        <p className="text-[11px] text-transparent select-none" aria-hidden>
          .
        </p>
        <p className="font-mono text-xl font-semibold text-ocean-950 tabular-nums">
          {time(leg.arriveAt)}
          {plusDays > 0 && (
            <sup className="ml-0.5 font-sans text-[10px] font-semibold text-coral-600" title="Ertesi gün varış">
              +{plusDays}
            </sup>
          )}
        </p>
        <p className="font-mono text-xs text-ocean-900/60" title={to?.name}>
          {leg.to}
        </p>
      </div>
    </div>
  );
}

function ServiceTags({ services: s }: { services: FareServices }) {
  const items: { icon: ReactNode; label: string; on: boolean }[] = [
    { icon: <BagIcon size={14} />, label: 'El bagajı', on: s.personalItem },
    { icon: <TrolleyIcon size={14} />, label: s.cabinBagKg ? `Kabin ${s.cabinBagKg} kg` : 'Kabin bagajı', on: !!s.cabinBagKg },
    { icon: <LuggageIcon size={14} />, label: s.checkedBagKg ? `${s.checkedBagKg} kg bagaj` : 'Uçak altı bagaj', on: !!s.checkedBagKg },
    { icon: <CoffeeIcon size={14} />, label: 'İkram', on: s.meal },
    { icon: <SeatIcon size={14} />, label: 'Koltuk seçimi', on: s.seatSelection },
  ];
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Fiyata dahil hizmetler">
      {items.map((it) => (
        <li
          key={it.label}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
            it.on ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-ocean-50/50 text-ocean-900/35 line-through ring-ocean-100'
          }`}>
          {it.icon}
          <span>
            <span className="sr-only">{it.on ? 'Dahil: ' : 'Dahil değil: '}</span>
            {it.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
