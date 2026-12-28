/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AqiliProvider, useAqili } from './context/AqiliContext.tsx';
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

function ToastStack() {
  const { toasts } = useAqili();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-24 right-5 z-[60] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-fade-up px-4 py-2.5 text-[13px] font-medium shadow-lg border ${
            t.tone === 'error'
              ? 'bg-[#2B1414] text-[#FCA5A5] border-[#5C2424]'
              : t.tone === 'success'
                ? 'bg-[#141416] text-[#F4B49C] border-[#333338]'
                : 'bg-[#141416] text-white border-[#2E2E34]'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

function AqiliShell() {
  const { path, loading, audio } = useAqili();
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');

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
        {loading ? (
          <div className="min-h-screen flex items-center justify-center">
            <div className="w-10 h-10 rounded-full border-2 border-[#E2E2E6] dark:border-[#262626] border-t-[#CF432E] dark:border-t-[#F4B49C] animate-spin" />
          </div>
        ) : (
          page
        )}
        <EbookReader />
        <AudiobookPlayer />
        <AuthorProfileDrawer />
        <ToastStack />
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col bg-[#F2F2F4] dark:bg-[#000000] text-[#141414] dark:text-[#FFFFFF] ${audio.publication ? 'pb-24' : ''}`}>
      <Navbar />
      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-24">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-pulse">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-square bg-[#E4E4E9] dark:bg-[#1D1D21]" />
              ))}
            </div>
          </div>
        ) : (
          page
        )}
      </main>
      <Footer />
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
