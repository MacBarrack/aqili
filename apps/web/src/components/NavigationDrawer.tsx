import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  LogOut,
  Moon,
  PenTool,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliLogo } from './AqiliLogo.tsx';
import { M3_EASE } from './MaterialMotion.tsx';

export function NavigationDrawer() {
  const {
    menuDrawerOpen,
    setMenuDrawerOpen,
    navigate,
    user,
    isWriter,
    logout,
    theme,
    toggleTheme,
    currency,
    setCurrency,
    library,
  } = useAqili();

  const unreadCount = library.notifications.filter((n) => !n.read).length;

  return (
    <AnimatePresence>
      {menuDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="AQILI Menu">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: M3_EASE.standard }}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setMenuDrawerOpen(false)}
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: M3_EASE.emphasizedDecel }}
            className="relative z-10 flex h-full w-full max-w-[380px] flex-col bg-[#FAF8F6] dark:bg-[#141416] text-[#141414] dark:text-[#F5F3F0] border-l border-[#E2E2E6] dark:border-[#29292D] overflow-y-auto will-change-transform"
          >
        {/* Header */}
        <div className="flex items-center justify-between px-7 py-6 border-b border-[#E5E4E0] dark:border-[#262629]">
          <AqiliLogo variant="full" size="sm" />
          <button
            type="button"
            onClick={() => setMenuDrawerOpen(false)}
            className="h-10 w-10 flex items-center justify-center hover:bg-[#EAEAEF] dark:hover:bg-[#232326] transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 px-7 py-6 space-y-8">
          {/* Primary Marketplace */}
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#76767C] dark:text-[#8E8A84] mb-3">
              Marketplace
            </p>
            <div className="flex flex-col divide-y divide-[#ECEBE7] dark:divide-[#242427]">
              {[
                { label: 'Home Showcase', to: '/' },
                { label: 'Discover All', to: '/discover' },
                { label: 'Ebooks Catalog', to: '/books' },
                { label: 'Audiobooks', to: '/audiobooks' },
                { label: 'Free Open Reads', to: '/free-books' },
                { label: 'Awards & Voting', to: '/awards' },
                { label: 'Offers & Discounts', to: '/offers' },
                { label: 'Authors Directory', to: '/authors' },
                { label: 'Writer Packages', to: '/pricing' },
              ].map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className="flex items-center justify-between py-3 text-[15px] font-medium hover:text-[#C65D3B] dark:hover:text-[#C65D3B] transition-colors text-left cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4 opacity-40" />
                </button>
              ))}
            </div>
          </div>

          {/* Connected Products & Portals */}
          <div>
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#76767C] dark:text-[#8E8A84] mb-3">
              Portals & Apps
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigate(user ? '/reader' : '/login')}
                className="flex w-full items-center gap-3.5 px-3 py-3 text-left hover:bg-[#EFECE8] dark:hover:bg-[#1E1E21] transition-colors cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#C65D3B] dark:text-[#C65D3B] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold">Reader Portal</div>
                  <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C]">
                    Library, reading progress & notifications{unreadCount > 0 ? ` (${unreadCount} new)` : ''}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate(user ? '/writer' : '/login')}
                className="flex w-full items-center gap-3.5 px-3 py-3 text-left hover:bg-[#EFECE8] dark:hover:bg-[#1E1E21] transition-colors cursor-pointer"
              >
                <PenTool className="h-4 w-4 text-[#C65D3B] dark:text-[#C65D3B] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold">Writer Studio</div>
                  <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C]">
                    {isWriter ? 'Publish, offers, analytics & payouts' : 'Activate your 14-day author trial'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/mobile')}
                className="flex w-full items-center gap-3.5 px-3 py-3 text-left hover:bg-[#EFECE8] dark:hover:bg-[#1E1E21] transition-colors cursor-pointer"
              >
                <Smartphone className="h-4 w-4 text-[#C65D3B] dark:text-[#C65D3B] shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold">iOS & Android Apps</div>
                  <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C]">
                    Preview AQILI Reader & Writer mobile UX
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-4 pt-2 border-t border-[#E5E4E0] dark:border-[#262629]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#5A5A60] dark:text-[#A19D97]">Appearance</span>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#EAEAEF] dark:bg-[#232326] text-[12px] font-medium cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#5A5A60] dark:text-[#A19D97]">Currency</span>
              <div className="inline-flex bg-[#EAEAEF] dark:bg-[#232326] p-0.5">
                {(['USD', 'KES'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCurrency(c)}
                    className={`px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                      currency === c
                        ? 'bg-[#141414] text-white dark:bg-[#C65D3B] dark:text-white'
                        : 'text-[#626268] dark:text-[#A19D97]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer action */}
        <div className="px-7 py-5 border-t border-[#E5E4E0] dark:border-[#262629]">
          {user ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[14px] font-semibold truncate">{user.name}</div>
                <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C] truncate">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium border border-[#D4D4D8] dark:border-[#34343A] hover:bg-[#141414] hover:text-white dark:hover:bg-white dark:hover:text-[#111111] transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="flex-1 h-10 bg-[#141414] text-white dark:bg-[#C65D3B] dark:text-white text-[13px] font-semibold cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="flex-1 h-10 border border-[#141414] dark:border-[#3F3F44] text-[13px] font-semibold cursor-pointer"
              >
                Create Account
              </button>
            </div>
          )}
        </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
