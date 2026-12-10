'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from '@/lib/nav';
import { NavIcon } from './NavIcon';

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/** Pill tabs in the header (tablet / desktop). */
export function DesktopNav() {
  const isActive = useIsActive();
  return (
    <nav aria-label="Ana menü" className="hidden md:block">
      <ul className="flex items-center gap-1 rounded-full bg-ocean-50 p-1 ring-1 ring-ocean-100">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white text-ocean-700 shadow-sm ring-1 ring-ocean-100'
                    : 'text-ocean-900/70 hover:text-ocean-700'
                }`}>
                <NavIcon navKey={item.key} size={17} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Bottom tab bar on phones. */
export function MobileTabBar() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Ana menü"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ocean-100 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  active ? 'text-ocean-700' : 'text-ocean-900/55'
                }`}>
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-ocean-100' : ''
                  }`}>
                  <NavIcon navKey={item.key} size={20} />
                </span>
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
