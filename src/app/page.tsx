import Link from 'next/link';
import { LogoMark } from '@/components/Logo';
import { NavIcon } from '@/components/NavIcon';
import { ArrowRightIcon } from '@/components/icons';
import { NAV_ITEMS } from '@/lib/nav';

export default function Home() {
  return (
    <div className="flex flex-col gap-8 md:gap-12">
      <section className="flex flex-col items-start gap-5 pt-2 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-coral-50 px-3 py-1 text-xs font-semibold text-coral-600 ring-1 ring-coral-100">
            Yol arkadaşın, cebinin dostu
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-ocean-950 sm:text-5xl">
            Seyahatini <span className="text-ocean-600">kıyasla</span>, bütçeni{' '}
            <span className="text-coral-500">planla</span>.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ocean-900/65 sm:text-lg">
            Uçuşları ve konaklamaları tek ekranda karşılaştır, gideceğin yerin toplam maliyetini
            dakikalar içinde gör.
          </p>
        </div>
        <LogoMark size={120} className="hidden drop-shadow-xl md:block" />
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="group flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-ocean-100 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-ocean-200">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ocean-50 text-ocean-600 transition-colors group-hover:bg-ocean-600 group-hover:text-white">
              <NavIcon navKey={item.key} size={22} />
            </span>
            <div>
              <h2 className="font-semibold text-ocean-950">{item.label}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ocean-900/60">{item.description}</p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-coral-500">
              Başla{' '}
              <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
