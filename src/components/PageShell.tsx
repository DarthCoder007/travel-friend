import type { ReactNode } from 'react';
import type { NavKey } from '@/lib/nav';
import { NavIcon } from './NavIcon';
import { SparkIcon } from './icons';

type PageHeaderProps = { navKey?: NavKey; icon?: ReactNode; eyebrow: string; title: string; description: string };

export function PageHeader({ navKey, icon, eyebrow, title, description }: PageHeaderProps) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ocean-600 via-ocean-700 to-ocean-900 px-6 py-8 text-white shadow-lg shadow-ocean-900/10 sm:px-10 sm:py-10">
      <div className="pointer-events-none absolute -top-16 -right-10 h-56 w-56 rounded-full bg-coral-400/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-ocean-300/20 blur-3xl" />
      <div className="relative flex items-start gap-4">
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 sm:flex">
          {icon ?? (navKey && <NavIcon navKey={navKey} size={24} />)}
        </span>
        <div>
          <p className="text-sm font-medium text-coral-200">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ocean-100 sm:text-base">{description}</p>
        </div>
      </div>
    </div>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-ocean-100 sm:p-6">
      <h2 className="text-base font-semibold text-ocean-950">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Placeholder input slot for the upcoming forms (not interactive yet). */
export function FieldSlot({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 py-3">
      <p className="text-xs font-medium text-ocean-900/60">{label}</p>
      <p className="mt-0.5 truncate text-sm text-ocean-900/40">{hint}</p>
    </div>
  );
}

export function ComingSoon({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-ocean-200 bg-white/60 px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-coral-50 text-coral-500">
        <SparkIcon size={22} />
      </span>
      <p className="max-w-sm text-sm text-ocean-900/60">{text}</p>
    </div>
  );
}

export function PrimaryButtonSlot({ label }: { label: string }) {
  return (
    <button
      type="button"
      disabled
      className="min-h-12 w-full rounded-2xl bg-coral-500 px-6 text-sm font-semibold text-white shadow-md shadow-coral-500/25 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
      {label}
    </button>
  );
}
