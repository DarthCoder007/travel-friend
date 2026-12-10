import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Geist, Geist_Mono } from 'next/font/google';
import { Logo } from '@/components/Logo';
import { AlertScheduler } from '@/components/notifications/AlertScheduler';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { Toaster } from '@/components/notifications/Toaster';
import { DesktopNav, MobileTabBar } from '@/components/SiteNav';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin', 'latin-ext'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'Travel Friend', template: '%s · Travel Friend' },
  description: 'Uçuş ve konaklama fiyatlarını kıyasla, seyahat bütçeni planla.',
};

export const viewport: Viewport = {
  themeColor: '#1570d6',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="tr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-40 border-b border-ocean-100/80 bg-white/85 backdrop-blur-md print:hidden">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" aria-label="Travel Friend ana sayfa" className="rounded-xl">
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <DesktopNav />
              <NotificationCenter />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pt-10 md:pb-16 print:max-w-none print:p-0">
          {children}
        </main>

        <footer className="hidden border-t border-ocean-100 py-6 text-center text-sm text-ocean-900/50 md:block print:hidden">
          Travel Friend · Akıllı seyahat bütçesi
        </footer>

        <MobileTabBar />
        <Toaster />
        <AlertScheduler />
      </body>
    </html>
  );
}
