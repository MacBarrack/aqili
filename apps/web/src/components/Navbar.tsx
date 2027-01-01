import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Compass,
  Headphones,
  Layers,
  Menu,
  Moon,
  Search,
  Sun,
  Tag,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliLogo } from './AqiliLogo.tsx';

const NAV_ITEMS = [
  { label: 'Discover', to: '/discover', icon: Compass },
  { label: 'Books', to: '/books', icon: BookOpen },
  { label: 'Audio', to: '/audiobooks', icon: Headphones },
  { label: 'Awards', to: '/awards', icon: Trophy },
  { label: 'Offers', to: '/offers', icon: Tag },
  { label: 'Pricing', to: '/pricing', icon: Layers },
] as const;

export function Navbar() {
  const { path, navigate, user, theme, toggleTheme, setMenuDrawerOpen, setSearchOverlayOpen } = useAqili();
  const [scrolled, setScrolled] = useState(false);

  const isHome = path === '/' || path === '';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`${isHome ? 'relative' : 'sticky top-0'} z-40 transition-all duration-300 ${
        !isHome && scrolled
          ? 'glass-surface border-b border-black/[0.06] dark:border-white/[0.08] shadow-[0_8px_32px_-12px_rgba(0,0,0,0.18)] dark:shadow-[0_12px_36px_-12px_rgba(0,0,0,0.65)]'
          : 'bg-transparent border-b border-transparent shadow-none'
      }`}
    >
      <div className={`mx-auto flex ${isHome ? 'h-[72px]' : 'h-[68px]'} max-w-[1440px] items-center justify-between gap-4 px-6 md:px-12`}>
        {/* Left: Brand mark */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center text-[#111111] dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C65D3B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="AQILI Home"
        >
          <AqiliLogo variant={isHome ? 'mark' : 'full'} size={isHome ? 'md' : 'sm'} />
          {isHome && (
            <span className="ml-2 text-[14px] font-extrabold tracking-[0.16em] text-[#C65D3B] uppercase">
              AQILI
            </span>
          )}
        </button>

        {/* Center: Pure floating creative icons on inner catalog pages (hidden on / to match reference) */}
        {!isHome && (
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = path === item.to || path.startsWith(`${item.to}/`);

              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  className={`group relative h-9 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'px-3.5 text-[#C65D3B] dark:text-white'
                      : 'w-9 text-[#4A4A52] hover:text-[#141414] dark:text-[#B5B1AA] dark:hover:text-[#D86E4A]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="aqili-nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#C65D3B]/12 dark:bg-[#C65D3B]"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110"
                    strokeWidth={active ? 2.25 : 1.85}
                  />
                  {active ? (
                    <span className="relative z-10 ml-1.5 text-[12px] font-semibold tracking-tight whitespace-nowrap">
                      {item.label}
                    </span>
                  ) : (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-[#141416] dark:bg-white text-white dark:text-[#111111] text-[11px] font-semibold whitespace-nowrap opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150 shadow-lg"
                    >
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Right: Minimal controls */}
        <div className="flex items-center gap-2 shrink-0">
          {!isHome && (
            <button
              type="button"
              onClick={() => setSearchOverlayOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#45454A] hover:text-[#141414] dark:text-[#C5C0B8] dark:hover:text-[#D86E4A] transition-colors cursor-pointer"
              aria-label="Search catalog"
              title="Search"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#45454A] hover:text-[#111111] dark:text-[#C5C0B8] dark:hover:text-white transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="h-[17px] w-[17px]" strokeWidth={1.85} />
            ) : (
              <Moon className="h-[17px] w-[17px]" strokeWidth={1.85} />
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => navigate('/reader')}
              aria-label="Open Reader Portal"
              title={user.name}
              className="h-9 pl-1.5 pr-3 rounded-full bg-black/[0.04] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#111111] dark:text-white inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.06em] uppercase transition-colors cursor-pointer"
            >
              <span className="h-6 w-6 rounded-full bg-[#C65D3B] text-white flex items-center justify-center text-[10px] font-bold overflow-hidden shrink-0">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : (
                  user.initials
                )}
              </span>
              <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              aria-label="Join AQILI"
              className={`h-8 px-4 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
                isHome
                  ? 'rounded-[3px] bg-[#E8E9ED] hover:bg-[#C65D3B] text-[#111111] hover:text-white dark:bg-[#1A1A1A] dark:text-white dark:hover:bg-[#C65D3B]'
                  : 'rounded-full bg-[#141414] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white dark:hover:bg-[#D86E4A] text-white'
              }`}
            >
              {!isHome && <UserRound className="h-3.5 w-3.5" strokeWidth={2.2} />}
              <span>{isHome ? 'JOIN US' : 'Join'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMenuDrawerOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#111111] dark:text-white hover:text-[#C65D3B] transition-colors cursor-pointer"
            aria-label="Open menu"
            title="Menu"
          >
            <Menu className="h-[20px] w-[20px]" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </header>
  );
}
