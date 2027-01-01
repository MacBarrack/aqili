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
  SlidersHorizontal,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
} from 'recharts';
import { useAqili } from '../context/AqiliContext.tsx';
import { ScrollDotsRail } from './StyledPickers.tsx';
import { UserAvatar } from './UserAvatar.tsx';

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

  const [collapsed, setCollapsed] = useState<boolean>(true);
  const sidebarHydratedRef = useRef(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored === '0') setCollapsed(false);
    } catch {
      // Ignore storage restrictions
    } finally {
      sidebarHydratedRef.current = true;
    }
  }, []);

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
    if (sidebarHydratedRef.current) {
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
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

  const shortDisplayName = useMemo(() => {
    const raw = (user?.name || 'Member').trim();
    const parts = raw.split(/\s+/);
    if (parts.length <= 1) return parts[0];
    return `${parts[0]} ${parts[1].slice(0, 1).toUpperCase()}.`;
  }, [user?.name]);

  const brandMark = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 10.5L11.5 5.5V9.5L5 14.5V10.5Z" fill="#141416" />
      <path d="M12.5 5.5L19 10.5V14.5L12.5 9.5V5.5Z" fill="#141416" opacity="0.88" />
      <path d="M7.5 15L12 11.5L16.5 15L12 18.5L7.5 15Z" fill="#141416" />
    </svg>
  );

  const renderExpandedNav = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between px-3 py-5 gap-4">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top Cream Brand Badge + Portal Name */}
        <div className="flex items-center justify-between gap-2 px-1.5 mb-6 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (navItems[0]?.to) navigate(navItems[0].to);
              setMobileOpen(false);
            }}
            className="flex items-center gap-3 min-w-0 cursor-pointer text-left"
          >
            <span className="console-brand-badge h-11 w-11 rounded-[14px] flex items-center justify-center shrink-0 shadow-sm">
              {brandMark}
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold text-white leading-tight truncate">Aqili</span>
              <span className="block text-[11px] font-medium text-[#8C919D] truncate">{portalLabel}</span>
            </span>
          </button>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#9DA2AD] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#9DA2AD] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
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
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'console-rail-active font-semibold'
                      : 'text-[#9DA2AD] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {badgeTotal > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#C7DFF6] text-[#111317] text-[10.5px] font-bold font-mono-num inline-flex items-center justify-center">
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
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                    active && !isOpen
                      ? 'console-rail-active font-semibold'
                      : active
                        ? 'bg-white/[0.08] text-white font-semibold'
                        : 'text-[#9DA2AD] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate flex-1 text-left">{item.label}</span>
                  {badgeTotal > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C7DFF6] text-[#111317] text-[10px] font-bold font-mono-num inline-flex items-center justify-center">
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
                  <div className="pl-4 pr-1 py-1 space-y-0.5 border-l border-white/10 ml-5">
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
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium transition-all cursor-pointer ${
                            subActive
                              ? 'console-rail-active font-semibold'
                              : 'text-[#8C919D] hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0 opacity-85" />
                          <span className="truncate flex-1 text-left">{sub.label}</span>
                          {typeof sub.badge === 'number' && sub.badge > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C7DFF6] text-[#111317] text-[10px] font-bold font-mono-num inline-flex items-center justify-center">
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
            <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#6D727E]">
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
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#9DA2AD] hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <span className="h-5 w-5 rounded-md bg-white/12 text-white shrink-0 flex items-center justify-center text-[9.5px] font-bold">
                    {fav.label.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate flex-1 text-left">{fav.label}</span>
                  {fav.starred !== false && (
                    <Star className="h-3 w-3 shrink-0 text-[#C7DFF6] fill-[#C7DFF6]/35" />
                  )}
                </button>
              ))}
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Utility Actions */}
      <div className="pt-3 border-t border-white/10 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => setConfirmPublicOpen(true)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#9DA2AD] hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Visit Public Page</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#9DA2AD] hover:text-white hover:bg-white/[0.06] cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[12.5px] font-semibold text-[#F87171] hover:bg-white/[0.06] cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  const renderCollapsedRail = () => (
    <div ref={railRef} className="flex flex-col items-center justify-between h-full py-5 px-2">
      <div className="flex flex-col items-center gap-6">
        {/* Top Cream Rounded Brand Badge (reference centerpiece) */}
        <button
          type="button"
          onClick={() => {
            if (navItems[0]?.to) navigate(navItems[0].to);
          }}
          title={`${portalLabel} · Home`}
          aria-label={`${portalLabel} home`}
          className="console-brand-badge h-11 w-11 rounded-[14px] flex items-center justify-center shrink-0 shadow-sm hover:scale-[1.03] transition-transform cursor-pointer"
        >
          {brandMark}
        </button>

        {/* Primary Icon Stack */}
        <div className="flex flex-col items-center gap-2.5">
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
                  className={`relative h-10 w-10 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    active || flyoutOpen
                      ? 'console-rail-active'
                      : 'text-[#8E939E] hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" />
                  {badgeTotal > 0 && !active && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#C7DFF6] ring-2 ring-[#141416]" />
                  )}
                </button>

                {!flyoutOpen && (
                  <div className="pointer-events-none opacity-0 translate-x-1 group-hover/rail:opacity-100 group-hover/rail:translate-x-0 group-focus-within/rail:opacity-100 group-focus-within/rail:translate-x-0 transition-all duration-150 absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 z-[60] whitespace-nowrap rounded-lg bg-[#1A1B20] border border-white/12 text-white px-3 py-1.5 text-[11.5px] font-semibold shadow-xl">
                    {item.label}
                    {badgeTotal > 0 ? ` · ${badgeTotal}` : ''}
                  </div>
                )}

                {hasChildren && flyoutOpen && (
                  <div className="console-popover animate-fade-up absolute left-[calc(100%+16px)] top-0 z-[60] w-56 rounded-2xl p-2 space-y-0.5">
                    <div className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8E939E]">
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
                              ? 'bg-[#C7DFF6] text-[#111317] font-semibold'
                              : 'text-[#D6DAE2] hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <SubIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate flex-1 text-left">{sub.label}</span>
                          {typeof sub.badge === 'number' && sub.badge > 0 && (
                            <span
                              className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-mono-num inline-flex items-center justify-center ${
                                subActive
                                  ? 'bg-[#141416] text-white'
                                  : 'bg-white/15 text-white'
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
      </div>

      {/* Bottom Utility Icons */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={handleToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="h-9 w-9 rounded-xl flex items-center justify-center text-[#8E939E] hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          <PanelLeftOpen className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          aria-label={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          className="h-9 w-9 rounded-xl flex items-center justify-center text-[#8E939E] hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
        </button>
        <button
          type="button"
          onClick={() => setConfirmPublicOpen(true)}
          title="Visit Public Page"
          aria-label="Visit Public Page"
          className="h-9 w-9 rounded-xl flex items-center justify-center text-[#8E939E] hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          <ExternalLink className="h-[17px] w-[17px]" />
        </button>
        <button
          type="button"
          onClick={handleLogout}
          title="Log Out"
          aria-label="Log Out"
          className="h-9 w-9 rounded-xl flex items-center justify-center text-[#8E939E] hover:text-[#F87171] hover:bg-white/[0.08] cursor-pointer"
        >
          <LogOut className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="console-shell console-canvas min-h-screen w-full flex text-[#111317] dark:text-white">
      <ScrollDotsRail count={5} />

      {/* Desktop Flush Obsidian Left Sidebar */}
      <aside
        className={`console-rail hidden lg:flex flex-col shrink-0 sticky top-0 self-start h-screen z-40 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        {collapsed ? renderCollapsedRail() : renderExpandedNav(false)}
      </aside>

      {/* Mobile Obsidian Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="console-rail relative z-10 w-[278px] max-w-[85vw] h-full shadow-2xl">
            {renderExpandedNav(true)}
          </aside>
        </div>
      )}

      {/* Main Nested White Sheet (matching exact rounded frame in reference) */}
      <div className="console-main-sheet flex-1 min-w-0 min-h-screen lg:min-h-[calc(100vh-20px)] lg:my-2.5 lg:mr-2.5 lg:rounded-[28px] flex flex-col">
        <div className="w-full max-w-[1440px] mx-auto flex-1 flex flex-col px-4 sm:px-7 lg:px-10 py-5 sm:py-6 gap-5 sm:gap-6">
          {/* Clean Sheet Header */}
          <header className="flex flex-col gap-3 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="lg:hidden h-10 w-10 rounded-full bg-[#F3F5F8] dark:bg-white/10 flex items-center justify-center text-[#111317] dark:text-white cursor-pointer shrink-0"
                  aria-label="Open console menu"
                >
                  <Menu className="h-4.5 w-4.5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-[22px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight text-[#111317] dark:text-white truncate">
                    {activeNavLabel}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                {topRightMeta && (
                  <div className="hidden xl:block text-[12px] font-mono-num text-[#7B808C] dark:text-[#9CA3AF] mr-1 whitespace-nowrap">
                    {topRightMeta}
                  </div>
                )}

                {/* Search circular icon expanding softly on focus */}
                <div className="relative flex items-center md:rounded-full md:bg-[#F3F5F8] dark:md:bg-white/[0.08] md:focus-within:ring-2 md:focus-within:ring-[#C7DFF6] transition-all">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.innerWidth >= 768) {
                        desktopSearchRef.current?.focus();
                      } else {
                        setMobileSearchOpen((v) => !v);
                      }
                    }}
                    className="h-10 w-10 rounded-full bg-[#F3F5F8] dark:bg-white/[0.08] md:bg-transparent md:dark:bg-transparent hover:bg-[#E7EBF1] dark:hover:bg-white/14 flex items-center justify-center text-[#111317] dark:text-white shrink-0 cursor-pointer"
                    aria-label="Toggle search"
                    aria-expanded={mobileSearchOpen}
                  >
                    <Search className="h-[17px] w-[17px]" />
                  </button>
                  <input
                    ref={desktopSearchRef}
                    type="text"
                    value={searchValue}
                    onChange={(e) => onSearchChange?.(e.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="hidden md:block w-0 focus:w-44 lg:focus:w-48 peer h-10 pr-0 focus:pl-0 focus:pr-7 bg-transparent text-[13px] placeholder:text-[#8E94A0] text-[#111317] dark:text-white focus:outline-none transition-[width] duration-200"
                    style={searchValue ? { width: '11rem', paddingRight: '1.75rem' } : undefined}
                  />
                  {searchValue && onSearchChange && (
                    <button
                      type="button"
                      onClick={() => {
                        onSearchChange('');
                        desktopSearchRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="hidden md:inline-flex absolute right-2 h-5 w-5 rounded-full items-center justify-center text-[#7B808C] hover:text-[#111317] dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {onRefresh && (
                  <button
                    type="button"
                    onClick={() => void onRefresh()}
                    disabled={isRefreshing}
                    className="hidden sm:inline-flex h-10 w-10 rounded-full bg-[#F3F5F8] dark:bg-white/[0.08] hover:bg-[#E7EBF1] dark:hover:bg-white/14 items-center justify-center text-[#111317] dark:text-white cursor-pointer disabled:opacity-60"
                    aria-label="Refresh live data"
                    title={lastSyncLabel}
                  >
                    <RefreshCw className={`h-[15px] w-[15px] ${isRefreshing ? 'animate-spin' : ''}`} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={openNotificationDrawer}
                  className={`relative h-10 w-10 rounded-full bg-[#F3F5F8] dark:bg-white/[0.08] hover:bg-[#E7EBF1] dark:hover:bg-white/14 flex items-center justify-center text-[#111317] dark:text-white cursor-pointer ${
                    bellPop ? 'aqili-bell-pop ring-2 ring-[#E15252]' : ''
                  }`}
                  aria-label="Open notifications drawer"
                  title="Notifications"
                >
                  <Bell className="h-[17px] w-[17px]" />
                  {totalBellBadge > 0 && (
                    <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#E15252] ring-2 ring-[#F3F5F8] dark:ring-[#1C1D22]" />
                  )}
                </button>

                {user && (
                  <button
                    type="button"
                    onClick={() => setAccountDrawerOpen(true)}
                    className="h-10 pl-1 pr-2.5 sm:pr-3 rounded-full bg-white dark:bg-white/[0.06] hover:bg-[#F3F5F8] dark:hover:bg-white/12 border border-[#EAEDF2] dark:border-white/10 inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                    title="Open account & console switcher"
                    aria-label="Open account drawer"
                  >
                    <UserAvatar
                      user={user}
                      className="h-8 w-8 rounded-full bg-[#E9E3F5] text-[#141416] dark:bg-white dark:text-black font-semibold text-[12px]"
                    />
                    <span className="hidden sm:inline text-[13px] font-semibold text-[#111317] dark:text-white max-w-[100px] truncate">
                      {shortDisplayName}
                    </span>
                    <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#7B808C] dark:text-[#9CA3AF]" />
                  </button>
                )}
              </div>
            </div>

            {mobileSearchOpen && onSearchChange && (
              <div className="md:hidden relative flex items-center">
                <Search className="h-4 w-4 absolute left-3.5 text-[#7B808C] pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full h-10 pl-10 pr-9 rounded-full border border-[#E4E6EC] dark:border-white/16 bg-[#F7F8FA] dark:bg-white/[0.06] text-[13px] text-[#111317] dark:text-white placeholder:text-[#8E94A0] focus:outline-none focus:border-[#6DA4D8]"
                />
                {searchValue && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear search"
                    className="absolute right-3 h-5 w-5 rounded-full flex items-center justify-center text-[#7B808C] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </header>

          {/* Main Content Area */}
          <main className="relative z-10 flex-1 min-w-0 space-y-6 pb-24 lg:pb-4 overflow-x-clip">
            {children}
          </main>
        </div>
      </div>

      {/* Floating Obsidian Mobile Bottom Dock */}
      <nav
        aria-label="Quick console navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 flex justify-center pointer-events-none"
      >
        <div className="console-rail border border-white/10 pointer-events-auto h-[54px] rounded-full px-2 flex items-center gap-1 shadow-2xl max-w-full">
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
                    : 'text-[#8E939E] hover:text-white hover:bg-white/[0.08]'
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
            className="h-10 w-10 rounded-full inline-flex items-center justify-center text-[#8E939E] hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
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
              <UserAvatar
                user={user}
                className="h-12 w-12 bg-[#1C1C1E] dark:bg-white text-white dark:text-black font-bold text-[15px]"
              />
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

const PORTFOLIO_TIMEFRAMES = ['1H', '24H', '1W', '1M', '1Y', 'ALL'] as const;
export type PortfolioTimeframe = (typeof PORTFOLIO_TIMEFRAMES)[number];

/**
 * Ice Sky Blue hero area chart card matching the Portfolio card in the reference image.
 */
export function ConsolePortfolioCard({
  heading,
  value,
  subtitle,
  highlightBadge,
  data,
  valuePrefix = '',
  valueSuffix = '',
  onMenuClick,
  menuLabel = 'More options',
  defaultTimeframe = '1W',
  onTimeframeChange,
}: {
  heading: string;
  value: string;
  subtitle: string;
  highlightBadge?: string;
  data: { label: string; value: number }[];
  valuePrefix?: string;
  valueSuffix?: string;
  onMenuClick?: () => void;
  menuLabel?: string;
  defaultTimeframe?: PortfolioTimeframe;
  onTimeframeChange?: (tf: PortfolioTimeframe) => void;
}) {
  const { theme } = useAqili();
  const [timeframe, setTimeframe] = useState<PortfolioTimeframe>(defaultTimeframe);
  const gradId = useMemo(() => `aqiliSkyGrad-${heading.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'main'}`, [heading]);
  const chartData = useMemo(() => {
    if (data.length >= 2) return data;
    if (data.length === 1) return [{ label: 'Start', value: 0 }, data[0]];
    return [
      { label: 'Mon', value: 0 },
      { label: 'Tue', value: 0 },
      { label: 'Wed', value: 0 },
      { label: 'Thu', value: 0 },
    ];
  }, [data]);

  const handleSelectTimeframe = (tf: PortfolioTimeframe) => {
    setTimeframe(tf);
    onTimeframeChange?.(tf);
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="flex items-center justify-between gap-2 min-h-[24px]">
        <h2 className="text-[17px] sm:text-[18px] font-bold tracking-[-0.015em] text-[#111317] dark:text-white">
          {heading}
        </h2>
      </div>
      <div className="console-sky-card rounded-[22px] p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[228px]">
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="min-w-0">
            <div className="text-[28px] sm:text-[32px] font-bold font-mono-num tracking-[-0.02em] leading-none text-[#111317] dark:text-white">
              {value}
            </div>
            <div className="text-[12.5px] font-medium text-[#4F6175] dark:text-[#98B4CE] mt-2">
              {subtitle}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {highlightBadge && (
              <div className="relative bg-[#181A1F] dark:bg-white text-white dark:text-[#111317] px-3.5 py-1.5 rounded-full text-[12px] font-bold font-mono-num shadow-md whitespace-nowrap">
                {highlightBadge}
                <span className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 h-0 w-0 border-x-[6px] border-x-transparent border-t-[6px] border-t-[#181A1F] dark:border-t-white" />
              </div>
            )}
            {onMenuClick && (
              <button
                type="button"
                onClick={onMenuClick}
                aria-label={menuLabel}
                className="h-8 w-8 rounded-full flex items-center justify-center text-[#5A6C80] hover:bg-black/5 dark:text-[#98B4CE] dark:hover:bg-white/10 cursor-pointer"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="w-full h-[108px] sm:h-[118px] -mx-1 relative z-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 12, right: 8, left: 8, bottom: 2 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={theme === 'dark' ? '#7AB8F5' : '#6DA4D8'} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={theme === 'dark' ? '#7AB8F5' : '#6DA4D8'} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" hide />
              <RechartsTooltip
                cursor={{
                  stroke: theme === 'dark' ? 'rgba(158,203,250,0.45)' : 'rgba(109,164,216,0.5)',
                  strokeDasharray: '3 3',
                }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const val = payload[0]?.value;
                  return (
                    <div className="relative bg-[#181A1F] dark:bg-white text-white dark:text-[#111317] px-3 py-1.5 rounded-full text-[11.5px] font-bold font-mono-num shadow-lg whitespace-nowrap">
                      {valuePrefix}{typeof val === 'number' ? val.toLocaleString() : val}{valueSuffix}
                      <span className="ml-1.5 font-normal opacity-70">{label}</span>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={theme === 'dark' ? '#86C1F7' : '#6DA4D8'}
                strokeWidth={2}
                fill={`url(#${gradId})`}
                activeDot={{
                  r: 5,
                  fill: theme === 'dark' ? '#86C1F7' : '#5896D3',
                  stroke: theme === 'dark' ? '#0F1C28' : '#E8F3FC',
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap relative z-10">
          {PORTFOLIO_TIMEFRAMES.map((tf) => {
            const active = timeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => handleSelectTimeframe(tf)}
                className={`px-2 py-0.5 rounded-md text-[11px] tracking-wide transition-colors cursor-pointer ${
                  active
                    ? 'font-bold text-[#111317] dark:text-white bg-white/55 dark:bg-white/14'
                    : 'font-medium text-[#70869C] hover:text-[#111317] dark:text-[#7E9AB5] dark:hover:text-white'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export type AssetCardVariant = 'lavender' | 'mint' | 'cream' | 'sky';

const ASSET_CARD_CLASSES: Record<AssetCardVariant, { surface: string; delta: string; iconInk: string }> = {
  lavender: {
    surface: 'console-pastel-lavender',
    delta: 'text-[#8C74B8] dark:text-[#C5B3EE]',
    iconInk: 'text-[#1E192B] dark:text-[#E9E3F5]',
  },
  mint: {
    surface: 'console-pastel-mint',
    delta: 'text-[#3F9359] dark:text-[#7BD898]',
    iconInk: 'text-[#122619] dark:text-[#D7F3E0]',
  },
  cream: {
    surface: 'console-pastel-cream',
    delta: 'text-[#C1982B] dark:text-[#F0CC6B]',
    iconInk: 'text-[#2B230C] dark:text-[#FAF1D2]',
  },
  sky: {
    surface: 'console-sky-card',
    delta: 'text-[#3B77B0] dark:text-[#9ECBFA]',
    iconInk: 'text-[#102336] dark:text-[#DCEBFA]',
  },
};

/**
 * Vertical pastel metric card matching the "Your Assets" trio (Lavender, Mint, Cream)
 * in the reference image.
 */
export function ConsoleAssetCard({
  variant,
  value,
  subtitle,
  delta,
  icon,
  onClick,
}: {
  variant: AssetCardVariant;
  value: string | number;
  subtitle: string;
  delta?: string;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  const styles = ASSET_CARD_CLASSES[variant];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${styles.surface} group rounded-[22px] p-4 sm:p-5 text-left flex flex-col justify-between min-h-[176px] sm:min-h-[228px] w-full transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer`}
    >
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="min-w-0">
          <div className="text-[18px] sm:text-[19px] font-bold font-mono-num tracking-[-0.015em] leading-tight text-[#111317] dark:text-white truncate">
            {value}
          </div>
          <div className="text-[12px] font-medium text-[#525660] dark:text-[#B4B8C4] mt-1.5 truncate">
            {subtitle}
          </div>
        </div>
        <MoreVertical className="h-4 w-4 text-[#5A5E68] dark:text-[#9DA2AD] shrink-0 opacity-70 group-hover:opacity-100" />
      </div>

      <div className="flex items-center justify-between gap-2 w-full mt-6">
        <span className={`h-10 w-10 rounded-xl bg-white dark:bg-black/35 shadow-sm flex items-center justify-center shrink-0 ${styles.iconInk}`}>
          {icon}
        </span>
        {delta && (
          <span className={`text-[12px] font-semibold font-mono-num truncate ${styles.delta}`}>
            {delta}
          </span>
        )}
      </div>
    </button>
  );
}

/**
 * Dark obsidian feature promo card with tilted mini badge tag, powder-blue #C7DFF6 CTA pill,
 * subtle bottom wireframe lines, and stacked depth strip beneath.
 */
export function ConsolePromoCard({
  headingPrefix,
  tiltTag,
  headingSuffix,
  description,
  ctaLabel,
  onCtaClick,
}: {
  headingPrefix: string;
  tiltTag?: string;
  headingSuffix: string;
  description: string;
  ctaLabel: string;
  onCtaClick: () => void;
}) {
  return (
    <div className="relative pb-2.5">
      {/* Subtle stacked sheet underneath */}
      <div className="pointer-events-none absolute bottom-0 inset-x-5 h-6 rounded-b-[20px] bg-[#16171A]/10 dark:bg-white/[0.06]" />
      <div className="console-promo-card rounded-[24px] p-6 sm:p-7 relative overflow-hidden flex flex-col justify-between min-h-[248px] h-full">
        {/* Subtle geometric wireframe accent lines bottom-right */}
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -bottom-2 w-44 h-36 opacity-55"
        >
          <path d="M22 140 L76 48 L178 24" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
          <path d="M46 140 L92 66 L180 48" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <path d="M74 140 L108 88 L180 74" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          <rect x="64" y="62" width="110" height="72" rx="14" transform="rotate(-12 64 62)" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        </svg>

        <div className="relative z-10 space-y-3 max-w-[290px]">
          <h3 className="text-[22px] sm:text-[24px] font-bold leading-[1.22] tracking-[-0.02em] text-white">
            <span>{headingPrefix} </span>
            {tiltTag && (
              <span className="inline-flex items-center align-middle mx-0.5 -mt-1 -rotate-6 rounded-[10px] border border-white/60 bg-white/[0.08] px-2.5 py-0.5 text-[16px] font-semibold tracking-tight text-white shadow-sm">
                {tiltTag}
              </span>
            )}
            <span> {headingSuffix}</span>
          </h3>
          <p className="text-[12.5px] leading-relaxed text-[#9CA0AA]">
            {description}
          </p>
        </div>

        <div className="relative z-10 pt-6">
          <button
            type="button"
            onClick={onCtaClick}
            className="console-promo-cta h-10 px-6 rounded-full text-[13px] font-bold inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact header helper for the "Your Assets" row matching the reference sliders icon.
 */
export function ConsoleSectionHeader({
  title,
  onAction,
  actionLabel = 'View all',
}: {
  title: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 min-h-[24px]">
      <h2 className="text-[17px] sm:text-[18px] font-bold tracking-[-0.015em] text-[#111317] dark:text-white">
        {title}
      </h2>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          aria-label={actionLabel}
          title={actionLabel}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-[#3D424D] hover:bg-[#F3F5F8] dark:text-[#C2C7D2] dark:hover:bg-white/10 cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

