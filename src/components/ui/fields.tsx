'use client';

import { useId, type ReactNode } from 'react';
import { MinusIcon, PlusIcon } from '@/components/icons';

const grouping = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });

type MoneyInputProps = {
  value: number | null;
  onChange: (value: number | null) => void;
  label?: string;
  hideLabel?: boolean;
  placeholder?: string;
  suffix?: string;
  size?: 'md' | 'lg';
  className?: string;
};

/** Numeric text field that shows thousand separators (60.000) and stores a plain number. */
export function MoneyInput({
  value,
  onChange,
  label,
  hideLabel,
  placeholder = '0',
  suffix = '₺',
  size = 'md',
  className = '',
}: MoneyInputProps) {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      {label && (
        <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-ocean-900/60'}>
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={value == null ? '' : grouping.format(value)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            onChange(digits === '' ? null : Math.min(Number(digits), 99_999_999));
          }}
          className={`w-full min-w-0 rounded-2xl border border-ocean-100 bg-ocean-50/60 pr-10 pl-4 font-mono text-ocean-950 tabular-nums outline-none transition placeholder:text-ocean-900/30 focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100 ${
            size === 'lg' ? 'min-h-14 text-xl font-semibold' : 'min-h-11 text-sm'
          }`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-ocean-900/40">
          {suffix}
        </span>
      </div>
    </div>
  );
}

type StepperProps = {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
};

export function Stepper({ label, hint, value, min = 0, max = 20, onChange }: StepperProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-ocean-100 bg-ocean-50/60 px-4 py-2">
      <div>
        <p className="text-sm font-medium text-ocean-950">{label}</p>
        {hint && <p className="text-xs text-ocean-900/50">{hint}</p>}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`${label} azalt`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ocean-700 ring-1 ring-ocean-100 transition hover:bg-ocean-100 disabled:cursor-not-allowed disabled:opacity-40">
          <MinusIcon size={16} />
        </button>
        <output aria-live="polite" className="w-8 text-center font-mono text-base font-semibold tabular-nums">
          {value}
        </output>
        <button
          type="button"
          aria-label={`${label} artır`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ocean-700 ring-1 ring-ocean-100 transition hover:bg-ocean-100 disabled:cursor-not-allowed disabled:opacity-40">
          <PlusIcon size={16} />
        </button>
      </div>
    </div>
  );
}

type SegmentedProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-ocean-50 p-1 ring-1 ring-ocean-100">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${
              active ? 'bg-white text-ocean-700 shadow-sm ring-1 ring-ocean-100' : 'text-ocean-900/50 hover:text-ocean-800'
            }`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SourceBadge({ tone, children }: { tone: 'estimate' | 'manual' | 'imported' | 'pending'; children: ReactNode }) {
  const tones = {
    estimate: 'bg-ocean-50 text-ocean-700 ring-ocean-100',
    manual: 'bg-amber-50 text-amber-700 ring-amber-200',
    imported: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    pending: 'bg-coral-50 text-coral-600 ring-coral-200',
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (c: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm text-ocean-950">
      {label}
      <span className="relative inline-flex">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full bg-ocean-100 transition peer-checked:bg-ocean-600 peer-focus-visible:ring-4 peer-focus-visible:ring-ocean-200" />
        <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
