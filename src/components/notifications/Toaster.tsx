'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { BellIcon, CheckIcon, CloseIcon, MegaphoneIcon } from '@/components/icons';
import { dismissToast, useToasts, type Toast } from '@/lib/alerts/toastStore';

const TONES = {
  success: { ring: 'ring-emerald-200', icon: 'bg-emerald-500 text-white', Icon: CheckIcon },
  info: { ring: 'ring-ocean-200', icon: 'bg-ocean-600 text-white', Icon: MegaphoneIcon },
  warning: { ring: 'ring-coral-200', icon: 'bg-coral-500 text-white', Icon: BellIcon },
} as const;

/** Toast stack, bottom-right (above the mobile tab bar). */
export function Toaster() {
  const toasts = useToasts();
  return (
    <section
      aria-label="Bildirimler"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-stretch gap-2 md:inset-x-auto md:right-6 md:bottom-6 md:w-96 print:hidden">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </section>
  );
}

function ToastItem({ toast: t }: { toast: Toast }) {
  const tone = TONES[t.tone];

  useEffect(() => {
    if (!t.duration) return;
    const timer = setTimeout(() => dismissToast(t.id), t.duration);
    return () => clearTimeout(timer);
  }, [t.id, t.duration]);

  return (
    <div
      role="status"
      className={`pointer-events-auto flex animate-[toast-in_.25s_ease-out] items-start gap-3 rounded-2xl bg-white p-3.5 shadow-xl ring-1 ${tone.ring}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}>
        <tone.Icon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ocean-950">{t.title}</p>
        {t.body && <p className="mt-0.5 text-xs text-ocean-900/65">{t.body}</p>}
        {t.action && (
          <Link
            href={t.action.href}
            onClick={() => dismissToast(t.id)}
            className="mt-1.5 inline-block text-xs font-semibold text-coral-600 underline-offset-2 hover:underline">
            {t.action.label} →
          </Link>
        )}
      </div>
      <button
        type="button"
        aria-label="Bildirimi kapat"
        onClick={() => dismissToast(t.id)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ocean-900/40 transition hover:bg-ocean-50 hover:text-ocean-900">
        <CloseIcon size={16} />
      </button>
    </div>
  );
}
