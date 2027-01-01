import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { ScrollDotsRail } from './StyledPickers.tsx';

export type FolderTint = 'lavender' | 'sky' | 'peach' | 'mint' | 'amber' | 'rose';

export interface ConsoleNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  to: string;
  badge?: number;
  children?: ConsoleNavItem[];
}

export interface ConsoleFavourite {
  label: string;
  color: string;
  to: string;
  starred?: boolean;
}

interface ConsoleShellProps {
  portalLabel: string;
  activeSection: string;
  navItems: ConsoleNavItem[];
  notificationCount?: number;
  notificationTo?: string;
  favourites?: ConsoleFavourite[];
  topRightMeta?: React.ReactNode;
  searchValue?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  onRefresh?: () => void | Promise<void>;
  isRefreshing?: boolean;
  lastUpdated?: Date | null;
  mobileDockItems?: ConsoleNavItem[];
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'aqili_console_sidebar_collapsed_v2';

function getItemBadgeTotal(item: ConsoleNavItem): number {
  const self = item.badge || 0;
  const childSum = (item.children || []).reduce((acc, c) => acc + (c.badge || 0), 0);
  return self + childSum;
}

function isItemActive(item: ConsoleNavItem, activeSection: string): boolean {
  if (item.key === activeSection) return true;
  if (item.children?.some((c) => c.key === activeSection)) return true;
  return false;
}

/**
 * Isolated full-viewport console shell matching the floating pill-rail reference
 * in light mode and strict black-and-white liquid glassmorphism in dark mode.
 */
export function ConsoleShell({
  portalLabel,
  activeSection,
  navItems,
  notificationCount = 0,
  notificationTo,
  favourites = [],
  topRightMeta,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search me...',
  onRefresh,
  isRefreshing = false,
  lastUpdated = null,
  mobileDockItems,
  children,
}: ConsoleShellProps) {
  const {
    user,
    isAdmin,
    isWriter,
    activateWriter,
    theme,
    toggleTheme,
    navigate,
    logout,
    toast,
    consoleAlerts,
    unreadConsoleAlertsCount,
    markConsoleAlertsRead,
    clearConsoleAlerts,
  } = useAqili();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [bellPop, setBellPop] = useState(false);
  const [confirmPublicOpen, setConfirmPublicOpen] = useState(false);
  const [activatingWriter, setActivatingWriter] = useState(false);
  const [openFlyoutKey, setOpenFlyoutKey] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const prevAlertsLenRef = useRef<number>(consoleAlerts.length);

  useEffect(() => {
    if (consoleAlerts.length > prevAlertsLenRef.current) {
      setBellPop(true);
      const timer = window.setTimeout(() => setBellPop(false), 620);
      prevAlertsLenRef.current = consoleAlerts.length;
      return () => window.clearTimeout(timer);
    }
    prevAlertsLenRef.current = consoleAlerts.length;
  }, [consoleAlerts.length]);

  const totalBellBadge = notificationCount + unreadConsoleAlertsCount;

  const openNotificationDrawer = () => {
    setNotifDrawerOpen(true);
    if (unreadConsoleAlertsCount > 0) {
      markConsoleAlertsRead();
    }
  };

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored === '0') return false;
      return true;
    } catch {
      return true;
    }
  });

  const activeParentKey = useMemo(() => {
    const match = navItems.find((item) => item.children?.some((c) => c.key === activeSection));
    return match?.key || null;
  }, [navItems, activeSection]);

  const activeNavLabel = useMemo(() => {
    for (const item of navItems) {
      if (item.key === activeSection) return item.label;
      const sub = item.children?.find((c) => c.key === activeSection);
      if (sub) return sub.label;
    }
    return portalLabel;
  }, [navItems, activeSection, portalLabel]);

  const resolvedMobileDock = useMemo<ConsoleNavItem[]>(() => {
    if (mobileDockItems && mobileDockItems.length > 0) return mobileDockItems.slice(0, 4);
    const flat: ConsoleNavItem[] = [];
    for (const item of navItems) {
      if (flat.length >= 4) break;
      if (item.children?.length) {
        flat.push(item.children[0]);
      } else {
        flat.push(item);
      }
    }
    return flat;
  }, [mobileDockItems, navItems]);

  const lastSyncLabel = useMemo(() => {
    if (!lastUpdated) return 'Refresh data';
    return `Last synced ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — click to refresh`;
  }, [lastUpdated]);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (activeParentKey) initial[activeParentKey] = true;
    return initial;
  });

  useEffect(() => {
    if (activeParentKey) {
      setOpenGroups((prev) => (prev[activeParentKey] ? prev : { ...prev, [activeParentKey]: true }));
    }
  }, [activeParentKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
    if (!collapsed) setOpenFlyoutKey(null);
  }, [collapsed]);

  useEffect(() => {
    if (!openFlyoutKey) return;
    const onPointerDown = (e: MouseEvent) => {
      if (railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenFlyoutKey(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFlyoutKey(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openFlyoutKey]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  const handleToggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLogout = () => {
    logout();
  };

  const handleVisitPublic = () => {
    setConfirmPublicOpen(false);
    setAccountDrawerOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  const handleBecomeWriter = async () => {
    setActivatingWriter(true);
    try {
      await activateWriter();
      setAccountDrawerOpen(false);
      navigate('/writer');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to activate Writer Studio', 'error');
    } finally {
      setActivatingWriter(false);
    }
  };

  const renderExpandedNav = (isMobile = false) => (
    <div className="flex flex-col h-full gap-3">
      {/* Main Capsule Panel */}
      <div className="console-rail flex-1 rounded-[26px] p-3 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-[#ECEAE4] dark:border-white/10">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E6C66] dark:text-white/60 truncate">
            {portalLabel}
          </span>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="h-7 w-7 rounded-full flex items-center justify-center text-[#55534E] hover:bg-black/[0.06] dark:text-white/75 dark:hover:bg-white/12 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="h-7 w-7 rounded-full flex items-center justify-center text-[#55534E] hover:bg-black/[0.06] dark:text-white/75 dark:hover:bg-white/12 cursor-pointer"
              title="Collapse sidebar to icon rail"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto pr-0.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const hasChildren = Boolean(item.children?.length);
            const active = isItemActive(item, activeSection);
            const isOpen = Boolean(openGroups[item.key]);
            const badgeTotal = getItemBadgeTotal(item);

            if (!hasChildren) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setMobileOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'console-rail-active font-semibold'
                      : 'text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {badgeTotal > 0 && (
                    <span
                      className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10.5px] font-bold font-mono-num inline-flex items-center justify-center ${
                        active
                          ? 'bg-[#111111] text-white dark:bg-black dark:text-white'
                          : 'bg-[#F9EAE4] text-[#111111] border border-[#C65D3B]/60 dark:bg-white/18 dark:text-white dark:border-transparent'
                      }`}
                    >
                      {badgeTotal}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <div key={item.key} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => handleToggleGroup(item.key)}
                  aria-expanded={isOpen}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                    active && !isOpen
                      ? 'console-rail-active font-semibold'
                      : active
                        ? 'bg-[#F9EAE4] text-[#111111] dark:bg-white/14 dark:text-white font-semibold'
                        : 'text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {badgeTotal > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F9EAE4] text-[#111111] border border-[#C65D3B]/60 dark:bg-white/18 dark:text-white dark:border-transparent text-[10px] font-bold font-mono-num inline-flex items-center justify-center">
                      {badgeTotal}
                    </span>
                  )}
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="pl-5 pr-1 py-1 space-y-0.5 border-l border-[#E6E4DF] dark:border-white/12 ml-5">
                    {item.children!.map((sub) => {
                      const SubIcon = sub.icon;
                      const subActive = activeSection === sub.key;
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          onClick={() => {
                            navigate(sub.to);
                            setMobileOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-[12.5px] font-medium transition-all cursor-pointer ${
                            subActive
                              ? 'console-rail-active font-semibold'
                              : 'text-[#5C5A54] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/68 dark:hover:text-white dark:hover:bg-white/10'
                          }`}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                          <span className="truncate flex-1 text-left">{sub.label}</span>
                          {typeof sub.badge === 'number' && sub.badge > 0 && (
                            <span
                              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono-num inline-flex items-center justify-center ${
                                subActive
                                  ? 'bg-[#111111] text-white'
                                  : 'bg-[#F9EAE4] text-[#111111] dark:bg-white/18 dark:text-white'
                              }`}
                            >
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {favourites.length > 0 && (
            <div className="pt-3 mt-3 border-t border-[#ECEAE4] dark:border-white/10 space-y-1">
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#7A7770] dark:text-white/45">
                Quick Access
              </div>
              {favourites.map((fav) => (
                <button
                  key={fav.label}
                  type="button"
                  onClick={() => {
                    navigate(fav.to);
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-full text-[12px] font-medium text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer"
                >
                  <span
                    className="h-4.5 w-4.5 rounded-full shrink-0 flex items-center justify-center text-[9.5px] font-bold text-white dark:text-black dark:bg-white"
                    style={theme === 'dark' ? undefined : { backgroundColor: fav.color }}
                  >
                    {fav.label.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate flex-1 text-left">{fav.label}</span>
                  {fav.starred !== false && (
                    <Star className="h-3 w-3 shrink-0 text-[#A84A2C] fill-[#C65D3B] dark:text-white/45 dark:fill-white/45" />
                  )}
                </button>
              ))}
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Utility Capsule */}
      <div className="console-rail rounded-[24px] p-2 space-y-1">
        <button
          type="button"
          onClick={() => setConfirmPublicOpen(true)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-full text-[12.5px] font-medium text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/78 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Visit Public Page</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-full text-[12.5px] font-medium text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/78 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-full text-[12.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] dark:text-white dark:hover:bg-white/14 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  const renderCollapsedRail = () => (
    <div ref={railRef} className="flex flex-col items-center justify-between h-full py-1 gap-4">
      {/* Main Floating Vertical Pill Rail */}
      <div className="console-rail rounded-full p-2 flex flex-col items-center gap-2 relative">
        {navItems.map((item) => {
          const Icon = item.icon;
          const hasChildren = Boolean(item.children?.length);
          const active = isItemActive(item, activeSection);
          const flyoutOpen = openFlyoutKey === item.key;
          const badgeTotal = getItemBadgeTotal(item);

          return (
            <div key={item.key} className="relative group/rail">
              <button
                type="button"
                aria-label={item.label}
                aria-expanded={hasChildren ? flyoutOpen : undefined}
                onClick={() => {
                  if (hasChildren) {
                    setOpenFlyoutKey((prev) => (prev === item.key ? null : item.key));
                  } else {
                    setOpenFlyoutKey(null);
                    navigate(item.to);
                  }
                }}
                className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer ${
                  active || flyoutOpen
                    ? 'console-rail-active'
                    : 'text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/72 dark:hover:text-white dark:hover:bg-white/12'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {badgeTotal > 0 && !active && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#C65D3B] ring-2 ring-white dark:ring-black" />
                )}
              </button>

              {!flyoutOpen && (
                <div className="pointer-events-none opacity-0 translate-x-1 group-hover/rail:opacity-100 group-hover/rail:translate-x-0 group-focus-within/rail:opacity-100 group-focus-within/rail:translate-x-0 transition-all duration-150 absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 z-40 whitespace-nowrap rounded-full bg-[#111111] dark:bg-white text-white dark:text-black px-3 py-1.5 text-[11.5px] font-semibold shadow-lg">
                  {item.label}
                  {badgeTotal > 0 ? ` · ${badgeTotal}` : ''}
                </div>
              )}

              {hasChildren && flyoutOpen && (
                <div className="console-popover animate-fade-up absolute left-[calc(100%+14px)] top-0 z-50 w-56 rounded-2xl p-2 space-y-0.5">
                  <div className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7A7770] dark:text-white/50">
                    {item.label}
                  </div>
                  {item.children!.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = activeSection === sub.key;
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        onClick={() => {
                          setOpenFlyoutKey(null);
                          navigate(sub.to);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                          subActive
                            ? 'bg-[#C65D3B] text-white font-semibold'
                            : 'text-[#4A4844] hover:text-[#111111] hover:bg-black/[0.05] dark:text-white/80 dark:hover:text-white dark:hover:bg-white/10'
                        }`}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate flex-1 text-left">{sub.label}</span>
                        {typeof sub.badge === 'number' && sub.badge > 0 && (
                          <span
                            className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono-num inline-flex items-center justify-center ${
                              subActive
                                ? 'bg-[#111111] text-white'
                                : 'bg-[#F9EAE4] text-[#111111] dark:bg-white/18 dark:text-white'
                            }`}
                          >
                            {sub.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Floating Utility Pill */}
      <div className="console-rail rounded-full p-2 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="h-10 w-10 rounded-full flex items-center justify-center text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/72 dark:hover:text-white dark:hover:bg-white/12 cursor-pointer"
        >
          <PanelLeftOpen className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          aria-label={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          className="h-10 w-10 rounded-full flex items-center justify-center text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/72 dark:hover:text-white dark:hover:bg-white/12 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
        </button>
        <button
          type="button"
          onClick={() => setConfirmPublicOpen(true)}
          title="Visit Public Page"
          aria-label="Visit Public Page"
          className="h-10 w-10 rounded-full flex items-center justify-center text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/72 dark:hover:text-white dark:hover:bg-white/12 cursor-pointer"
        >
          <ExternalLink className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={handleLogout}
          title="Log Out"
          aria-label="Log Out"
          className="h-10 w-10 rounded-full flex items-center justify-center text-[#B91C1C] hover:bg-[#FEF2F2] dark:text-white/72 dark:hover:text-white dark:hover:bg-white/12 cursor-pointer"
        >
          <LogOut className="h-[17px] w-[17px]" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="console-shell console-canvas min-h-screen w-full text-[#18181A] dark:text-white flex flex-col">
      <ScrollDotsRail count={5} />

      <div className="w-full max-w-[1600px] mx-auto flex-1 flex flex-col px-3.5 sm:px-6 lg:px-8 py-3.5 sm:py-5 gap-4 sm:gap-5">
        {/* Top Bar */}
        <header className="flex flex-col gap-3 shrink-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden h-10 w-10 rounded-full border border-[#D8D6CF] dark:border-white/20 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Open console menu"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (navItems[0]?.to) navigate(navItems[0].to);
                }}
                className="flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer min-w-0 group"
                title={`Stay in ${portalLabel}`}
              >
                <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black flex items-center justify-center font-serif-read font-bold text-[18px] sm:text-[19px] shrink-0 shadow-sm">
                  A
                </span>
                <span className="min-w-0">
                  <span className="block text-[10.5px] sm:text-[11px] font-medium text-[#7B7A74] dark:text-[#A3A3A3] leading-tight truncate">
                    {portalLabel}
                  </span>
                  <span className="block sm:hidden text-[15px] font-extrabold tracking-tight leading-tight text-[#18181A] dark:text-white truncate max-w-[118px]">
                    {activeNavLabel}
                  </span>
                  <span className="hidden sm:block text-[18px] font-extrabold tracking-tight leading-tight text-[#18181A] dark:text-white truncate">
                    Aqili
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleToggleCollapse}
                className="hidden lg:inline-flex h-9 w-9 ml-1 rounded-full border border-[#DCDBD5] dark:border-white/15 items-center justify-center text-[#5A5954] dark:text-[#D4D4D4] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {topRightMeta && (
                <div className="hidden xl:block text-[12px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3] mr-1 whitespace-nowrap">
                  {topRightMeta}
                </div>
              )}

              {onRefresh && (
                <button
                  type="button"
                  onClick={() => void onRefresh()}
                  disabled={isRefreshing}
                  className="hidden sm:inline-flex h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-[#C9C8C2] dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 items-center justify-center text-[#18181A] dark:text-white cursor-pointer disabled:opacity-60"
                  aria-label="Refresh live data"
                  title={lastSyncLabel}
                >
                  <RefreshCw className={`h-[15px] w-[15px] sm:h-[16px] sm:w-[16px] ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
              )}

              <button
                type="button"
                onClick={openNotificationDrawer}
                className={`relative h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-[#C9C8C2] dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#111111] dark:text-white cursor-pointer ${
                  bellPop ? 'aqili-bell-pop border-[#C65D3B] dark:border-[#C65D3B]' : ''
                }`}
                aria-label="Open notifications drawer"
                title="Notifications"
              >
                <Bell className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />
                {totalBellBadge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C65D3B] text-white border border-white dark:border-black text-[10px] font-bold font-mono-num inline-flex items-center justify-center shadow-sm">
                    {totalBellBadge > 9 ? '9+' : totalBellBadge}
                  </span>
                )}
              </button>

              <div className="relative flex items-center md:rounded-full md:border md:border-transparent md:focus-within:border-[#C9C8C2] dark:md:focus-within:border-white/25 md:focus-within:bg-black/[0.03] dark:md:focus-within:bg-white/[0.06] transition-colors">
                <button
                  type="button"
                  onClick={() => {
                    if (window.innerWidth >= 768) {
                      desktopSearchRef.current?.focus();
                    } else {
                      setMobileSearchOpen((v) => !v);
                    }
                  }}
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-[#C9C8C2] dark:border-white/20 md:group-focus-within:border-transparent hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#18181A] dark:text-white shrink-0 cursor-pointer"
                  aria-label="Toggle search"
                  aria-expanded={mobileSearchOpen}
                >
                  <Search className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />
                </button>
                <input
                  ref={desktopSearchRef}
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange?.(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="hidden md:block w-36 lg:w-44 h-10 pl-2.5 pr-7 bg-transparent text-[13px] placeholder:text-[#8E8D87] dark:placeholder:text-[#7A7A7A] text-[#18181A] dark:text-white focus:outline-none"
                />
                {searchValue && onSearchChange && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      desktopSearchRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="hidden md:inline-flex absolute right-2 h-5 w-5 rounded-full items-center justify-center text-[#7B7A74] hover:text-[#18181A] dark:text-[#A3A3A3] dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-[#C9C8C2] dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" /> : <Moon className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />}
              </button>

              {user && (
                <button
                  type="button"
                  onClick={() => setAccountDrawerOpen(true)}
                  className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#1C1C1E] dark:bg-white text-white dark:text-black font-serif-read font-semibold text-[14px] sm:text-[15px] flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90 transition-opacity ring-2 ring-transparent hover:ring-black/15 dark:hover:ring-white/30 overflow-hidden"
                  title="Open account & console switcher"
                  aria-label="Open account drawer"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    user.initials
                  )}
                </button>
              )}
            </div>
          </div>

          {mobileSearchOpen && onSearchChange && (
            <div className="md:hidden relative flex items-center">
              <Search className="h-4 w-4 absolute left-3.5 text-[#7B7A74] dark:text-[#A3A3A3] pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full h-10 pl-10 pr-9 rounded-full border border-[#D8D6CF] dark:border-white/20 bg-white dark:bg-white/6 text-[13px] text-[#111111] dark:text-white placeholder:text-[#8E8D87] dark:placeholder:text-[#7A7A7A] focus:outline-none focus:border-[#C65D3B] dark:focus:border-[#C65D3B]"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 h-5 w-5 rounded-full flex items-center justify-center text-[#7B7A74] dark:text-[#A3A3A3] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </header>

        {/* Body Layout: Floating Pill Rail + Main Canvas */}
        <div className="flex-1 flex gap-4 lg:gap-7 min-h-0">
          {/* Desktop Rail / Collapsible Sidebar */}
          <aside
            className={`hidden lg:flex flex-col shrink-0 sticky top-5 self-start transition-[width] duration-200 ease-out ${
              collapsed ? 'w-[60px] min-h-[calc(100vh-148px)]' : 'w-[248px] max-h-[calc(100vh-132px)]'
            }`}
          >
            {collapsed ? renderCollapsedRail() : renderExpandedNav(false)}
          </aside>

          {/* Mobile Sidebar Drawer */}
          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
              <aside className="relative z-10 w-[280px] max-w-[86vw] h-full p-3 bg-[#FAF9F7] dark:bg-black shadow-2xl">
                {renderExpandedNav(true)}
              </aside>
            </div>
          )}

          {/* Main Content Area */}
          <main className="flex-1 min-w-0 space-y-5 sm:space-y-6 pb-24 lg:pb-6 overflow-x-clip">
            {children}
          </main>
        </div>
      </div>

      {/* Floating Pill Mobile Bottom Dock (matches desktop floating rail) */}
      <nav
        aria-label="Quick console navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 flex justify-center pointer-events-none"
      >
        <div className="console-rail pointer-events-auto h-[54px] rounded-full px-2 flex items-center gap-1 shadow-2xl max-w-full">
          {resolvedMobileDock.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={`dock-${item.key}`}
                type="button"
                onClick={() => navigate(item.to)}
                aria-label={item.label}
                title={item.label}
                className={`h-10 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'console-rail-active'
                    : 'text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10'
                }`}
              >
                <Icon className="h-[17px] w-[17px] shrink-0" />
                {active && <span className="max-w-[78px] truncate">{item.label}</span>}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="All menu sections"
            title="Menu"
            className="h-10 w-10 rounded-full inline-flex items-center justify-center text-[#55534E] hover:text-[#111111] hover:bg-black/[0.06] dark:text-white/75 dark:hover:text-white dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <Menu className="h-[17px] w-[17px]" />
          </button>
        </div>
      </nav>

      {/* Quick Account & Workspace Switcher Drawer */}
      <ConsoleDrawer
        open={accountDrawerOpen}
        onClose={() => setAccountDrawerOpen(false)}
        eyebrow={`${portalLabel} Account`}
        title={user?.name || 'Account'}
        subtitle={user?.email}
      >
        {user && (
          <div className="space-y-6">
            <div className="flex items-center gap-3.5 pb-4 border-b border-[#E6E4DF] dark:border-white/12">
              <div className="h-12 w-12 rounded-full bg-[#1C1C1E] dark:bg-white text-white dark:text-black font-bold text-[15px] flex items-center justify-center overflow-hidden shrink-0">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : (
                  user.initials
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-bold truncate">{user.name}</div>
                <div className="text-[12px] text-[#737373] dark:text-[#A3A3A3] truncate">{user.email}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {user.roles.map((r) => (
                <span
                  key={r}
                  className="px-2.5 py-1 rounded-md bg-[#EAE9E4] dark:bg-white/10 text-[11px] font-semibold capitalize text-[#3D3C38] dark:text-[#E5E5E5]"
                >
                  {r.replace(/_/g, ' ')}
                </span>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8B8A84] dark:text-[#8E8E8E]">
                Switch Console
              </div>
              <button
                type="button"
                onClick={() => {
                  setAccountDrawerOpen(false);
                  navigate('/reader');
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#E2E1DC] dark:border-white/14 hover:bg-black/5 dark:hover:bg-white/10 text-left text-[13px] font-semibold cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#A84A2C] dark:text-[#C65D3B]" />
                <span>Reader Portal</span>
              </button>
              {isWriter ? (
                <button
                  type="button"
                  onClick={() => {
                    setAccountDrawerOpen(false);
                    navigate('/writer');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#E2E1DC] dark:border-white/14 hover:bg-black/5 dark:hover:bg-white/10 text-left text-[13px] font-semibold cursor-pointer"
                >
                  <PenTool className="h-4 w-4 text-[#A84A2C] dark:text-[#C65D3B]" />
                  <span>Writer Studio</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={activatingWriter}
                  onClick={() => void handleBecomeWriter()}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-2xl border border-[#C65D3B] bg-[#F9EAE4] dark:bg-[#C65D3B]/12 dark:border-[#C65D3B]/45 text-left text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  <span className="inline-flex items-center gap-3">
                    <PenTool className="h-4 w-4 text-[#111111] dark:text-[#C65D3B]" />
                    <span>{activatingWriter ? 'Activating...' : 'Become a Writer'}</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#111111] dark:text-[#C65D3B]">Toggle</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountDrawerOpen(false);
                    navigate('/admin');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl border border-[#E2E1DC] dark:border-white/14 hover:bg-black/5 dark:hover:bg-white/10 text-left text-[13px] font-semibold cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-[#A84A2C] dark:text-[#C65D3B]" />
                  <span>Admin Console</span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[#E2E1DC] dark:border-white/12 space-y-2">
              <button
                type="button"
                onClick={handleVisitPublic}
                className="w-full h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/18 hover:bg-black/5 dark:hover:bg-white/10 text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Visit Public Page</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-10 px-4 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
              >
                <LogOut className="h-4 w-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        )}
      </ConsoleDrawer>

      {/* Confirmation Popup before leaving console for public site */}
      <ConsoleModal
        open={confirmPublicOpen}
        onClose={() => setConfirmPublicOpen(false)}
        eyebrow="Leave Console"
        title="Visit Public Page?"
        description={`You are currently inside the isolated ${portalLabel}. Confirm if you want to leave and open the public AQILI storefront.`}
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmPublicOpen(false)}
            className="h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[13px] font-semibold cursor-pointer"
          >
            Stay in Console
          </button>
          <button
            type="button"
            onClick={handleVisitPublic}
            className="h-10 px-5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Visit Public Page</span>
          </button>
        </div>
      </ConsoleModal>

      {/* Notification Bell Slide-Over Drawer */}
      <ConsoleDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        eyebrow="Live Activity"
        title="Notifications"
        subtitle={
          consoleAlerts.length > 0
            ? `${consoleAlerts.length} recent update${consoleAlerts.length === 1 ? '' : 's'} in this session`
            : 'Submissions, approvals, declines, and alerts appear here'
        }
        widthClass="max-w-md"
      >
        <div className="space-y-4">
          {notificationTo && notificationCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setNotifDrawerOpen(false);
                navigate(notificationTo);
              }}
              className="w-full rounded-2xl border border-[#C65D3B] bg-[#F9EAE4] dark:bg-[#C65D3B]/12 dark:border-[#C65D3B]/45 p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-95"
            >
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-[#111111] dark:text-[#C65D3B]">
                  Pending Queue Items
                </div>
                <div className="text-[12px] text-[#525252] dark:text-[#D4D4D4] mt-0.5">
                  {notificationCount} item{notificationCount === 1 ? '' : 's'} waiting for admin review
                </div>
              </div>
              <span className="h-8 px-3 rounded-full bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[11px] font-bold inline-flex items-center shrink-0">
                Open Queue
              </span>
            </button>
          )}

          {consoleAlerts.length > 0 && (
            <div className="flex items-center justify-between gap-2 pb-1">
              <button
                type="button"
                onClick={markConsoleAlertsRead}
                className="text-[11.5px] font-semibold text-[#525252] dark:text-[#B5B5B5] hover:text-[#111111] dark:hover:text-white cursor-pointer"
              >
                Mark all read
              </button>
              <button
                type="button"
                onClick={clearConsoleAlerts}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:opacity-80 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear all
              </button>
            </div>
          )}

          {consoleAlerts.length === 0 ? (
            <div className="console-card rounded-[24px] p-8 text-center">
              <Bell className="h-8 w-8 mx-auto mb-2.5 text-[#737373] dark:text-[#8A8A8A]" />
              <p className="text-[14px] font-bold text-[#111111] dark:text-white">You are all caught up</p>
              <p className="text-[12px] text-[#737373] dark:text-[#A3A3A3] mt-1">
                Every submission, approval, verification, or decline will pop up near the bell and land here.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {consoleAlerts.map((alert) => {
                const isSuccess = alert.tone === 'success';
                const isError = alert.tone === 'error';
                const wrapperCls = isSuccess
                  ? 'border-[#86EFAC] bg-[#ECFDF3]/75 dark:border-[#4ADE80]/35 dark:bg-[#16A34A]/10'
                  : isError
                    ? 'border-[#FCA5A5] bg-[#FEF2F2]/80 dark:border-[#F87171]/35 dark:bg-[#DC2626]/10'
                    : 'border-[#E6E4DF] bg-white dark:border-white/14 dark:bg-white/[0.04]';
                const iconCls = isSuccess
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : isError
                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                    : 'text-[#A84A2C] dark:text-[#C65D3B]';
                const content = (
                  <div className="flex items-start gap-3">
                    <span className={`mt-0.5 shrink-0 ${iconCls}`}>
                      {isSuccess ? (
                        <CheckCircle2 className="h-4.5 w-4.5" />
                      ) : isError ? (
                        <AlertCircle className="h-4.5 w-4.5" />
                      ) : (
                        <Bell className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-[#111111] dark:text-white leading-snug">
                          {alert.message}
                        </p>
                        {!alert.read && (
                          <span className="h-2 w-2 rounded-full bg-[#C65D3B] shrink-0 mt-1" />
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[10.5px] font-mono-num text-[#737373] dark:text-[#A3A3A3]">
                          {new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        {alert.targetPath && (
                          <span className="text-[10.5px] font-bold text-[#111111] dark:text-[#C65D3B]">
                            View →
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
                if (alert.targetPath) {
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setNotifDrawerOpen(false);
                        navigate(alert.targetPath!);
                      }}
                      className={`w-full text-left rounded-2xl border p-3.5 transition hover:opacity-90 cursor-pointer ${wrapperCls}`}
                    >
                      {content}
                    </button>
                  );
                }
                return (
                  <div key={alert.id} className={`rounded-2xl border p-3.5 ${wrapperCls}`}>
                    {content}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ConsoleDrawer>
    </div>
  );
}

/**
 * Reusable vertical pill bar chart matching the Balance Statistics card in the reference.
 * Strictly monochrome in dark mode.
 */
export function ConsolePillBarChart({
  data,
  height = 84,
}: {
  data: { label: string; value: number }[];
  height?: number;
}) {
  const maxVal = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-between gap-2.5 pt-2" style={{ minHeight: height + 24 }}>
      {data.map((item, idx) => {
        const pct = Math.max(18, Math.round((item.value / maxVal) * 100));
        return (
          <div key={`${item.label}-${idx}`} className="flex-1 flex flex-col items-center gap-2 min-w-0">
            <div className="w-full flex items-end justify-center" style={{ height }}>
              <div
                title={`${item.label}: ${item.value}`}
                className="w-4 sm:w-5 rounded-full transition-all duration-300 bg-[#C65D3B] dark:bg-[#C65D3B]"
                style={{
                  height: `${pct}%`,
                  opacity: idx === data.length - 1 ? 1 : 0.65,
                }}
              />
            </div>
            <span className="text-[10.5px] font-medium text-[#7B7A74] dark:text-[#A3A3A3] truncate max-w-full">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Semi-circular multi-segment SVG arc gauge matching the Analytics card in the reference.
 * Soft periwinkle/sand/blush in light mode; strict white/silver/charcoal in dark mode.
 */
export function ConsoleArcGauge({
  percentage,
  centerLabel,
  segments,
}: {
  percentage: number;
  centerLabel: string;
  segments: { label: string; value: number; lightColor: string; darkShade: string }[];
}) {
  const { theme } = useAqili();
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const total = Math.max(1, segments.reduce((s, seg) => s + Math.max(0, seg.value), 0));
  const radius = 58;
  const cx = 74;
  const cy = 70;
  const arcLen = Math.PI * radius;

  let offset = 0;
  return (
    <div className="flex flex-col items-center">
      <div className="space-y-1 self-start mb-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center gap-2 text-[11.5px] text-[#5B5A55] dark:text-[#B5B5B5]">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: theme === 'dark' ? seg.darkShade : seg.lightColor }}
            />
            <span>{seg.label}</span>
          </div>
        ))}
      </div>
      <div className="relative w-[148px] h-[82px]">
        <svg viewBox="0 0 148 82" className="w-full h-full overflow-visible">
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={theme === 'dark' ? 'rgba(255,255,255,0.12)' : '#E4E3DD'}
            strokeWidth="12"
            strokeLinecap="round"
          />
          {segments.map((seg) => {
            const frac = Math.max(0, seg.value) / total;
            const len = Math.max(0, frac * arcLen);
            const dashOffset = -offset;
            offset += len;
            if (len < 1) return null;
            return (
              <path
                key={seg.label}
                d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                fill="none"
                stroke={theme === 'dark' ? seg.darkShade : seg.lightColor}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${len} ${arcLen}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-0.5 text-center">
          <div className="text-[22px] font-extrabold font-mono-num leading-none text-[#18181A] dark:text-white">
            {clamped}%
          </div>
          <div className="text-[11px] font-medium text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">{centerLabel}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Rounded pill strip of overlapping avatars/monograms + trailing chevron button,
 * directly matching the greeting-row pill in the reference image.
 */
export function ConsoleAvatarStrip({
  items,
  onClick,
  ariaLabel = 'View directory',
}: {
  items: { key: string; label: string; initials: string; imageUrl?: string }[];
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const lightBgs = ['#111111', '#B35032', '#262626', '#C65D3B', '#404040', '#A84A2C', '#171717'];
  const darkBgs = ['#262626', '#C65D3B', '#404040', '#B35032', '#525252', '#171717', '#333333'];
  const { theme } = useAqili();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="console-card h-[58px] pl-3.5 pr-3 rounded-full inline-flex items-center gap-2.5 cursor-pointer hover:opacity-95 transition-opacity max-w-full"
    >
      <div className="flex items-center -space-x-2 sm:-space-x-1.5 overflow-hidden">
        {items.slice(0, 7).map((item, idx) => (
          <span
            key={item.key}
            title={item.label}
            className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border-2 border-[#FAF9F7] dark:border-[#121212] shrink-0 overflow-hidden inline-flex items-center justify-center text-[11px] font-bold"
            style={{
              backgroundColor: theme === 'dark' ? darkBgs[idx % darkBgs.length] : lightBgs[idx % lightBgs.length],
              color: (theme === 'dark' ? [1, 3] : [1, 3]).includes(idx % 7) ? '#111111' : '#FFFFFF',
            }}
          >
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.label} className="h-full w-full object-cover dark:grayscale" />
            ) : (
              item.initials
            )}
          </span>
        ))}
      </div>
      <ChevronRight className="h-4 w-4 text-[#5B5A55] dark:text-[#D4D4D4] shrink-0" />
    </button>
  );
}

/**
 * Clean collapsible accordion card for combined Admin logs, settings, and system checks.
 */
export function ConsoleCollapsibleSection({
  title,
  subtitle,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  subtitle?: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="console-card rounded-[24px] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] cursor-pointer"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-bold text-[#18181A] dark:text-white truncate">{title}</h2>
            {typeof count === 'number' && (
              <span className="h-5 min-w-[22px] px-1.5 rounded-full bg-[#E8E7E1] dark:bg-white/12 text-[11px] font-mono-num font-semibold inline-flex items-center justify-center text-[#54534E] dark:text-[#E5E5E5]">
                {count}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-[#5B5A55] dark:text-[#D4D4D4] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && (
        <div className="border-t border-[#E2E1DC] dark:border-white/10 p-5">
          {children}
        </div>
      )}
    </section>
  );
}

/**
 * Reusable slide-over Drawer for all AQILI consoles (Reader, Writer, Admin).
 */
export function ConsoleDrawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  widthClass = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <aside className={`console-glass-modal animate-slide-in-right relative z-10 w-[calc(100vw-1rem)] sm:w-full ${widthClass} h-full border-l flex flex-col shadow-2xl`}>
        <div className="p-4 sm:p-6 border-b border-[#E2E1DC] dark:border-white/12 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A84A2C] dark:text-[#C65D3B] mb-1">
                {eyebrow}
              </div>
            )}
            <h2 className="text-[18px] sm:text-[20px] font-extrabold tracking-tight truncate text-[#18181A] dark:text-white">{title}</h2>
            {subtitle && (
              <p className="text-[12.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="h-9 w-9 rounded-full border border-[#D8D6CF] dark:border-white/18 hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </aside>
    </div>
  );
}

/**
 * Reusable centered Modal / Popup for confirmations and focused workflows inside consoles.
 */
export function ConsoleModal({
  open,
  onClose,
  eyebrow,
  title,
  description,
  maxWidthClass = 'max-w-md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`console-glass-modal w-full max-w-[96vw] ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-[24px] sm:rounded-[28px] p-4 sm:p-6 space-y-4 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E1DC] dark:border-white/12 pb-3.5">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#A84A2C] dark:text-[#C65D3B] mb-1">
                {eyebrow}
              </div>
            )}
            <h2 className="text-[18px] sm:text-[19px] font-extrabold tracking-tight text-[#18181A] dark:text-white">{title}</h2>
            {description && (
              <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="h-8 w-8 rounded-full text-[#7B7A74] hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Folder Card styled for Fenco light palette & B&W liquid glass in dark mode.
 */
export function FolderCard({
  tint,
  title,
  value,
  meta,
  initials = [],
  extraCount,
  onClick,
}: {
  tint: FolderTint;
  title: string;
  value: string | number;
  meta: string;
  initials?: string[];
  extraCount?: number;
  onClick?: () => void;
}) {
  const { theme } = useAqili();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`folder-${tint} group relative w-full text-left pt-3 focus:outline-none cursor-pointer transition-transform duration-200 hover:-translate-y-0.5`}
    >
      <div
        className="w-[44%] h-4 rounded-t-xl border-t border-l border-r ml-0.5 -mb-[1px] relative z-10"
        style={{
          backgroundColor: 'var(--folder-tab)',
          borderColor: 'var(--folder-border)',
        }}
      />
      <div
        className="rounded-b-[22px] rounded-tr-[22px] border p-4 sm:p-5 flex flex-col justify-between min-h-[126px]"
        style={{
          backgroundColor: 'var(--folder-bg)',
          borderColor: 'var(--folder-border)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-mono-num text-[13px] font-semibold tracking-[-0.01em]" style={{ color: 'var(--folder-ink)' }}>
              {title}
            </div>
            <div className="text-[26px] font-extrabold font-mono-num mt-1 leading-none text-[#18181A] dark:text-white">
              {value}
            </div>
          </div>
          <span className="h-7 w-7 rounded-full bg-white/70 dark:bg-white/10 flex items-center justify-center text-[#5A5954] dark:text-white/80">
            <MoreVertical className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-4">
          <div className="flex items-center -space-x-1.5">
            {initials.map((ini, i) => (
              <span
                key={i}
                className="h-6 w-6 rounded-full border-2 border-white dark:border-black text-[9.5px] font-bold flex items-center justify-center text-white"
                style={{
                  backgroundColor:
                    theme === 'dark'
                      ? ['#262626', '#C65D3B', '#404040', '#A84A2C'][i % 4]
                      : ['#111111', '#B35032', '#3F3F46', '#C65D3B'][i % 4],
                  color: i % 2 === 1 ? '#111111' : '#FFFFFF',
                }}
              >
                {ini}
              </span>
            ))}
            {typeof extraCount === 'number' && extraCount > 0 && (
              <span className="h-6 px-1.5 rounded-full bg-white/85 dark:bg-white/15 border border-black/10 dark:border-white/20 text-[10px] font-mono-num font-semibold flex items-center justify-center text-[#3B3A36] dark:text-white">
                +{extraCount}
              </span>
            )}
          </div>
          <span className="text-[11.5px] font-medium text-[#6B6A64] dark:text-[#B3B3B3] font-mono-num">
            {meta}
          </span>
        </div>
      </div>
    </button>
  );
}

/**
 * Layered showcase card styled for light reference & strict B&W glass in dark mode.
 */
export function LayeredShowcaseCard({
  bannerStyle,
  bannerImage,
  eyebrow,
  title,
  footerLeft,
  footerRight,
  onClick,
}: {
  bannerStyle?: string;
  bannerImage?: string;
  eyebrow: string;
  title: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`console-card rounded-[24px] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div
        className="h-20 relative bg-cover bg-center dark:grayscale"
        style={{
          backgroundImage: bannerImage
            ? `url(${bannerImage})`
            : bannerStyle || 'linear-gradient(135deg, #C65D3B 0%, #B35032 100%)',
        }}
      >
        <div className="absolute inset-0 bg-black/15 dark:bg-black/45" />
        <span className="absolute top-2.5 right-2.5 h-6 px-2 rounded-full bg-white dark:bg-black/75 text-[#3B3A36] dark:text-white inline-flex items-center justify-center border border-transparent dark:border-white/20">
          <MoreVertical className="h-3 w-3" />
        </span>
      </div>

      <div className="relative -mt-5 rounded-t-[20px] bg-[#F7F6F3] dark:bg-[#101010]/95 p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-[#7B7A74] dark:text-[#A3A3A3] font-mono-num">
            {eyebrow}
          </div>
          <div className="text-[14.5px] font-bold font-mono-num leading-snug mt-1 text-[#18181A] dark:text-white line-clamp-1">
            {title}
          </div>
        </div>
        {(footerLeft || footerRight) && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E1DC] dark:border-white/10 text-[11.5px]">
            <div className="min-w-0 truncate">{footerLeft}</div>
            <div className="shrink-0">{footerRight}</div>
          </div>
        )}
      </div>
    </div>
  );
}
