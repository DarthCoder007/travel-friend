'use client';

import { useRouter } from 'next/navigation';
import { CopyIcon, SearchIcon } from '@/components/icons';
import { AirlineBadge } from '@/components/ucuslar/FlightCard';
import { toast } from '@/lib/alerts/toastStore';
import { campaignSearchParams, campaignStatus, daysLeft, discountLabel } from '@/lib/campaigns/rules';
import type { Campaign } from '@/lib/campaigns/types';
import { isoDate, shortDate } from '@/lib/dates';
import { AIRLINES } from '@/lib/flights/airlines';
import { findPlace } from '@/lib/flights/places';

const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

const longDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function CampaignCard({ campaign: c, today }: { campaign: Campaign; today: string }) {
  const router = useRouter();
  const status = campaignStatus(c, today);
  const left = daysLeft(c, today);
  const { big, small } = discountLabel(c);
  const airline = AIRLINES[c.airline];
  const destinations = c.destinations.map((id) => findPlace(id)).filter((p) => p !== undefined);

  // Built on click so the date is always the browser's "today".
  const search = (destination?: string) =>
    router.push(`/ucuslar?${campaignSearchParams(c, destination, isoDate(new Date())).toString()}`);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ocean-100">
      <header className="flex items-start justify-between gap-3 p-5 pb-0">
        <div className="flex items-center gap-3">
          <AirlineBadge code={c.airline} />
          <div>
            <p className="text-sm font-semibold text-ocean-950">{airline.name}</p>
            <p className="text-xs text-ocean-900/50">{c.tags.join(' · ')}</p>
          </div>
        </div>
        {status === 'upcoming' ? (
          <span className="rounded-full bg-ocean-50 px-2.5 py-1 text-[11px] font-semibold text-ocean-700 ring-1 ring-ocean-200">
            Yakında
          </span>
        ) : left <= 2 ? (
          <span className="rounded-full bg-coral-500 px-2.5 py-1 text-[11px] font-bold text-white">
            {left === 0 ? 'Son gün!' : `Son ${left + 1} gün`}
          </span>
        ) : (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
            Aktif
          </span>
        )}
      </header>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <p className="font-mono text-3xl font-bold tracking-tight text-coral-600">
            {big}
            <span className="ml-1 font-sans text-base font-semibold text-coral-500">{small}</span>
          </p>
          <h3 className="mt-1 text-lg font-semibold text-ocean-950">{c.title}</h3>
          <p className="mt-1 text-sm text-ocean-900/65">{c.description}</p>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-ocean-50/70 px-3 py-2">
            <dt className="text-ocean-900/50">{status === 'upcoming' ? 'Satış başlıyor' : 'Son biletleme'}</dt>
            <dd className="text-sm font-semibold text-ocean-950">
              {longDate(status === 'upcoming' ? c.bookingStart : c.bookingEnd)}
            </dd>
            {status === 'active' && (
              <dd className={left <= 2 ? 'font-semibold text-coral-600' : 'text-ocean-900/50'}>
                {left === 0 ? 'bugün sona eriyor' : `${left} gün kaldı`}
              </dd>
            )}
          </div>
          <div className="rounded-xl bg-ocean-50/70 px-3 py-2">
            <dt className="text-ocean-900/50">Uçuş dönemi</dt>
            <dd className="text-sm font-semibold text-ocean-950">
              {shortDate(c.travelStart)} – {shortDate(c.travelEnd)}
            </dd>
            {c.weekdays.length > 0 && <dd className="text-ocean-900/50">Sadece {c.weekdays.map((d) => WEEKDAYS[d]).join(', ')}</dd>}
          </div>
        </dl>

        {c.eligibility && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">
            Kimler yararlanabilir: <strong>{c.eligibility}</strong> (arama sonuçlarına yansıtılmaz)
          </p>
        )}

        {destinations.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium text-ocean-900/50">Rotalar — dokun, o şehre ara</p>
            <ul className="flex flex-wrap gap-1.5">
              {destinations.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => search(p.id)}
                    className="min-h-9 rounded-full bg-white px-3 text-xs font-medium text-ocean-700 ring-1 ring-ocean-200 transition hover:bg-ocean-50">
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {c.promoCode && (
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(c.promoCode!).then(
                () => toast({ tone: 'success', title: 'Promosyon kodu kopyalandı', body: c.promoCode }),
                () => toast({ tone: 'warning', title: 'Kopyalanamadı', body: `Kod: ${c.promoCode}` }),
              )
            }
            className="flex min-h-10 items-center justify-between gap-2 rounded-xl border-2 border-dashed border-coral-300 bg-coral-50 px-3 text-sm">
            <span className="text-xs text-ocean-900/60">Promosyon kodu</span>
            <span className="flex items-center gap-1.5 font-mono font-bold text-coral-700">
              {c.promoCode} <CopyIcon size={14} />
            </span>
          </button>
        )}

        <details className="group text-xs text-ocean-900/65">
          <summary className="cursor-pointer list-none font-semibold text-ocean-700 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Koşulları göster</span>
            <span className="hidden group-open:inline">Koşulları gizle</span>
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            {c.conditions.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p className="mt-2 text-ocean-900/40">Kaynak: {c.source.name}</p>
        </details>

        <button
          type="button"
          disabled={status !== 'active'}
          onClick={() => search()}
          className="mt-auto flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-coral-500 px-4 text-sm font-semibold text-white shadow-md shadow-coral-500/25 transition hover:bg-coral-600 disabled:cursor-not-allowed disabled:bg-ocean-100 disabled:text-ocean-900/50 disabled:shadow-none">
          <SearchIcon size={16} />
          {status === 'active' ? 'Bu Kampanyayla Uçuş Ara' : `Satış ${shortDate(c.bookingStart)}’de başlıyor`}
        </button>
      </div>
    </article>
  );
}
