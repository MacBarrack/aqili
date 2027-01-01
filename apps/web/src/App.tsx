/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AqiliProvider, useAqili } from './context/AqiliContext.tsx';
import {
  M3_EASE,
  M3CircularProgress,
  M3LinearProgress,
  M3PageTransition,
  M3Skeleton,
  M3WorkspaceSkeleton,
} from './components/MaterialMotion.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { NavigationDrawer } from './components/NavigationDrawer.tsx';
import { SearchOverlay } from './components/SearchOverlay.tsx';
import { EbookReader } from './components/EbookReader.tsx';
import { AudiobookPlayer } from './components/AudiobookPlayer.tsx';
import { AuthorProfileDrawer } from './components/AuthorProfileDrawer.tsx';
import { HomePage } from './views/HomePage.tsx';
import { CatalogPage } from './views/CatalogPage.tsx';
import { PublicationDetailPage } from './views/PublicationDetailPage.tsx';
import { AuthorsPage } from './views/AuthorsPage.tsx';
import { PricingPage } from './views/PricingPage.tsx';
import { AuthPage, StaticInfoPage } from './views/InfoAndAuthPages.tsx';
import { ReaderPortalPage } from './views/ReaderPortalPage.tsx';
import { WriterPortalPage } from './views/WriterPortalPage.tsx';
import { AdminConsolePage } from './views/AdminConsolePage.tsx';
import { MobilePreviewPage } from './views/MobilePreviewPage.tsx';
import { AwardsPage } from './views/AwardsPage.tsx';
import { AdvertisePage } from './views/AdvertisePage.tsx';

function ToastStack({ isConsole = false }: { isConsole?: boolean }) {
  const { toasts } = useAqili();
  return (
    <div
      className={`fixed z-[70] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2rem)] sm:max-w-sm ${
        isConsole ? 'top-16 sm:top-20 right-4 sm:right-8' : 'bottom-24 right-5'
      }`}
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const toneClass =
            t.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#DC2626]/45 dark:bg-[#1A0808] dark:text-[#F87171] dark:border-[#F87171]/45'
              : t.tone === 'success'
                ? 'bg-[#ECFDF3] text-[#15803D] border-[#16A34A]/45 dark:bg-[#071A0E] dark:text-[#4ADE80] dark:border-[#4ADE80]/45'
                : 'bg-[#111111] text-white border-[#C65D3B]/60 dark:bg-[#0A0A0A] dark:text-[#C65D3B] dark:border-[#C65D3B]/50';
          return (
            <motion.div
              key={t.id}
              layout
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: isConsole ? -12 : 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: isConsole ? -18 : 12,
                x: isConsole ? 18 : 0,
                scale: 0.88,
                transition: { duration: 0.18, ease: M3_EASE.emphasizedAccel },
              }}
              transition={{ duration: 0.28, ease: M3_EASE.emphasizedDecel }}
              className={`rounded-2xl px-4 py-2.5 text-[12.5px] font-semibold shadow-xl border flex items-center gap-2 ${toneClass}`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  t.tone === 'error'
                    ? 'bg-[#DC2626] dark:bg-[#F87171]'
                    : t.tone === 'success'
                      ? 'bg-[#16A34A] dark:bg-[#4ADE80]'
                      : 'bg-[#C65D3B]'
                }`}
              />
              <span className="leading-snug">{t.message}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function AqiliShell() {
  const { path, pathHydrated, loading, authLoading, bootstrapError, refreshBootstrap, publications, audio } = useAqili();
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');

  if (!pathHydrated) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] dark:bg-[#000000] flex flex-col items-center justify-center gap-4">
        <div className="fixed top-0 inset-x-0 z-50">
          <M3LinearProgress className="rounded-none h-[3px]" />
        </div>
        <M3CircularProgress size={38} strokeWidth={3} label="Starting AQILI" />
      </div>
    );
  }

  let page: React.ReactNode;
  if (clean === '/') {
    page = <HomePage />;
  } else if (clean === '/discover' || clean === '/new-releases' || clean === '/trending' || clean === '/categories') {
    page = <CatalogPage mode="discover" />;
  } else if (clean === '/books') {
    page = <CatalogPage mode="books" />;
  } else if (clean === '/audiobooks') {
    page = <CatalogPage mode="audiobooks" />;
  } else if (clean === '/free-books') {
    page = <CatalogPage mode="free" />;
  } else if (clean === '/offers') {
    page = <CatalogPage mode="offers" />;
  } else if (clean.startsWith('/books/')) {
    page = <PublicationDetailPage slug={clean.slice('/books/'.length)} />;
  } else if (clean.startsWith('/audiobooks/')) {
    page = <PublicationDetailPage slug={clean.slice('/audiobooks/'.length)} />;
  } else if (clean === '/authors') {
    page = <AuthorsPage />;
  } else if (clean.startsWith('/authors/')) {
    page = <AuthorsPage slug={clean.slice('/authors/'.length)} />;
  } else if (clean === '/awards') {
    page = <AwardsPage />;
  } else if (clean === '/advertise') {
    page = <AdvertisePage />;
  } else if (clean === '/partners') {
    page = <AdvertisePage initialTab="partner" />;
  } else if (clean === '/pricing') {
    page = <PricingPage />;
  } else if (clean === '/mobile') {
    page = <MobilePreviewPage />;
  } else if (clean === '/login') {
    page = <AuthPage mode="login" />;
  } else if (clean === '/register') {
    page = <AuthPage mode="register" />;
  } else if (clean === '/about') {
    page = <StaticInfoPage kind="about" />;
  } else if (clean === '/help' || clean === '/contact') {
    page = <StaticInfoPage kind="help" />;
  } else if (clean === '/terms') {
    page = <StaticInfoPage kind="terms" />;
  } else if (clean === '/privacy') {
    page = <StaticInfoPage kind="privacy" />;
  } else if (clean === '/data-policy') {
    page = <StaticInfoPage kind="data-policy" />;
  } else if (clean === '/copyright') {
    page = <StaticInfoPage kind="copyright" />;
  } else if (clean === '/reader' || clean.startsWith('/reader/')) {
    page = <ReaderPortalPage subPath={clean.slice('/reader'.length).replace(/^\//, '')} />;
  } else if (clean === '/writer' || clean.startsWith('/writer/')) {
    page = <WriterPortalPage subPath={clean.slice('/writer'.length).replace(/^\//, '')} />;
  } else if (clean === '/admin' || clean.startsWith('/admin/')) {
    page = <AdminConsolePage subPath={clean.slice('/admin'.length).replace(/^\//, '')} />;
  } else {
    page = <HomePage />;
  }

  const isConsoleRoute =
    clean === '/reader' ||
    clean.startsWith('/reader/') ||
    clean === '/writer' ||
    clean.startsWith('/writer/') ||
    clean === '/admin' ||
    clean.startsWith('/admin/');

  if (isConsoleRoute) {
    return (
      <div className={`min-h-screen bg-[#F4F5F8] dark:bg-[#000000] text-[#18191D] dark:text-[#FFFFFF] ${audio.publication ? 'pb-24' : ''}`}>
        {bootstrapError && !loading && (
          <div className="mx-auto max-w-[1440px] px-4 md:px-8 pt-4">
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#C65D3B]/40 dark:border-[#C65D3B]/40 bg-[#F9EAE4] dark:bg-[#1A0D0A] px-4 py-3 text-[13px]"
            >
              <span className="font-semibold text-[#8A3B22] dark:text-[#C65D3B]">
                API connection error: {bootstrapError}
              </span>
              <button
                type="button"
                onClick={() => void refreshBootstrap()}
                className="h-8 px-3.5 rounded-lg bg-[#141414] dark:bg-[#C65D3B] text-white dark:text-white text-[12px] font-bold shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}
        {loading || authLoading ? (
          <M3WorkspaceSkeleton label="Loading workspace…" />
        ) : (
          <M3PageTransition motionKey={clean.split('/').slice(0, 2).join('/')}>
            {page}
          </M3PageTransition>
        )}
        <EbookReader />
        <AudiobookPlayer />
        <AuthorProfileDrawer />
        <ToastStack isConsole />
      </div>
    );
  }

  const isHomeRoute = clean === '/';

  return (
    <div
      className={`${
        isHomeRoute
          ? 'min-h-[100dvh] md:h-[100dvh] md:overflow-hidden bg-[#F4F5F7] dark:bg-[#000000]'
          : 'min-h-screen bg-[#F2F2F4] dark:bg-[#000000]'
      } flex flex-col text-[#111111] dark:text-[#FFFFFF] ${audio.publication && !isHomeRoute ? 'pb-24' : ''}`}
    >
      <Navbar />
      <main className={isHomeRoute ? 'flex-1 min-h-0 flex flex-col' : 'flex-1'}>
        {bootstrapError && !loading && (
          <div className="mx-auto max-w-[1440px] px-6 md:px-12 pt-4 w-full">
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#C65D3B]/40 bg-[#F9EAE4] dark:bg-[#1A0D0A] px-5 py-3 text-[13px]"
            >
              <div>
                <div className="font-bold text-[#8A3B22] dark:text-[#D86E4A]">
                  Unable to reach AQILI API service
                </div>
                <p className="text-[#5C3A30] dark:text-[#E8D5CE] mt-0.5">{bootstrapError}</p>
              </div>
              <button
                type="button"
                onClick={() => void refreshBootstrap()}
                className="h-9 px-4 rounded-xl bg-[#111111] dark:bg-[#C65D3B] text-white text-[12px] font-bold shrink-0 cursor-pointer hover:opacity-90"
              >
                Retry connection
              </button>
            </div>
          </div>
        )}
        {loading ? (
          <div className="mx-auto max-w-[1160px] w-full px-6 md:px-12 flex-1 flex flex-col items-center justify-center py-12 gap-5">
            <div className="fixed top-0 inset-x-0 z-50">
              <M3LinearProgress className="rounded-none h-[3px]" />
            </div>
            <div className="w-full flex items-center justify-center gap-4">
              {[0, 1, 2, 3].map((i) => (
                <M3Skeleton
                  key={i}
                  className={
                    i === 1
                      ? 'w-[280px] h-[280px] rounded-[24px]'
                      : 'hidden md:block w-[220px] h-[200px] rounded-[20px]'
                  }
                />
              ))}
            </div>
          </div>
        ) : (
          <M3PageTransition motionKey={clean} className={isHomeRoute ? 'flex-1 min-h-0 flex flex-col' : undefined}>
            {page}
          </M3PageTransition>
        )}
        {!loading && bootstrapError && publications.length === 0 && clean === '/' && (
          <div className="mx-auto max-w-[1440px] px-6 md:px-12 pb-6 text-center text-[12.5px] text-[#626268] dark:text-[#A19D97]">
            Live catalog data will appear here once the backend API is connected.
          </div>
        )}
      </main>
      {!isHomeRoute && <Footer />}
      <NavigationDrawer />
      <SearchOverlay />
      <EbookReader />
      <AudiobookPlayer />
      <AuthorProfileDrawer />
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <AqiliProvider>
      <AqiliShell />
    </AqiliProvider>
  );
}
