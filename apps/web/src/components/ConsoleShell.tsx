import React, { useEffect, useState } from 'react';
import {
  Bell,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Search,
  ShieldCheck,
  Star,
  Sun,
  BookOpen,
  X,
} from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliLogo } from './AqiliLogo.tsx';
import { ScrollDotsRail } from './StyledPickers.tsx';

export type FolderTint = 'lavender' | 'sky' | 'peach' | 'mint' | 'amber' | 'rose';

export interface ConsoleNavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  to: string;
  badge?: number;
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
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'aqili_console_sidebar_collapsed';

/**
 * Isolated full-viewport console shell.
 * Keeps users strictly inside the active console until they explicitly click "Visit Public Page".
 * Supports collapsible desktop sidebar, mobile slide-over menu, and a quick workspace/account drawer.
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
  searchPlaceholder = 'Search...',
  children,
}: ConsoleShellProps) {
  const { user, isAdmin, isWriter, activateWriter, theme, toggleTheme, navigate, logout, toast } = useAqili();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [confirmPublicOpen, setConfirmPublicOpen] = useState(false);
  const [activatingWriter, setActivatingWriter] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage restrictions
    }
  }, [collapsed]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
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

  const sidebarContent = (isMobile = false) => {
    const isMini = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#000000] text-[#18191D] dark:text-[#FFFFFF]">
        {/* Brand Row */}
        <div
          className={`flex h-16 items-center border-b border-[#ECEEF3] dark:border-[#23232A] ${
            isMini ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!isMini && (
            <button
              type="button"
              onClick={() => {
                if (navItems[0]?.to) navigate(navItems[0].to);
                setMobileOpen(false);
              }}
              className="flex items-center gap-2 cursor-pointer min-w-0"
              title={`Stay in ${portalLabel}`}
            >
              <AqiliLogo variant="full" size="sm" />
            </button>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6C707A] hover:bg-[#F3F4F7] dark:hover:bg-[#22222A] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6C707A] hover:bg-[#F3F4F7] dark:hover:bg-[#22222A] hover:text-[#18191D] dark:hover:text-white cursor-pointer"
              title={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isMini ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!isMini}
            >
              {isMini ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          <div className="space-y-0.5">
            {!isMini && (
              <div className="px-3 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#9296A1] dark:text-[#6E6C78]">
                {portalLabel}
              </div>
            )}
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={isMini ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => {
                    navigate(item.to);
                    setMobileOpen(false);
                  }}
                  className={`relative w-full flex items-center rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    isMini ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5'
                  } ${
                    active
                      ? 'bg-[#F1F2F7] text-[#141519] dark:bg-[#F4B49C] dark:text-[#000000] font-semibold'
                      : 'text-[#5A5E68] hover:bg-[#F6F7FA] dark:text-[#A4A1AA] dark:hover:bg-[#1B1B22]'
                  }`}
                >
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                  {!isMini && <span className="truncate flex-1 text-left">{item.label}</span>}
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    isMini ? (
                      <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#CF432E] dark:bg-[#F4B49C]" />
                    ) : (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E63946] dark:bg-[#F4B49C] text-white dark:text-[#111115] text-[10.5px] font-bold font-mono-num inline-flex items-center justify-center">
                        {item.badge}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>

          {/* Notifications Row */}
          {notificationTo && (
            <div className="pt-3 border-t border-[#ECEEF3] dark:border-[#23232A]">
              <button
                type="button"
                title={isMini ? 'Notifications' : undefined}
                aria-label="Notifications"
                onClick={() => {
                  navigate(notificationTo);
                  setMobileOpen(false);
                }}
                className={`relative w-full flex items-center rounded-xl text-[13px] font-medium text-[#5A5E68] hover:bg-[#F6F7FA] dark:text-[#A4A1AA] dark:hover:bg-[#1B1B22] cursor-pointer ${
                  isMini ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Bell className="h-[17px] w-[17px] shrink-0" />
                  {!isMini && <span>Notifications</span>}
                </span>
                {notificationCount > 0 && (
                  isMini ? (
                    <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#CF432E]" />
                  ) : (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#E63946] dark:bg-[#F4B49C] text-white dark:text-[#111115] text-[10.5px] font-bold font-mono-num inline-flex items-center justify-center">
                      {notificationCount}
                    </span>
                  )
                )}
              </button>
            </div>
          )}

          {/* Favourites / Quick Access */}
          {!isMini && favourites.length > 0 && (
            <div className="pt-3 border-t border-[#ECEEF3] dark:border-[#23232A] space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold text-[#9296A1] dark:text-[#6E6C78]">
                Favourites
              </div>
              {favourites.map((fav) => (
                <button
                  key={fav.label}
                  type="button"
                  onClick={() => {
                    navigate(fav.to);
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium text-[#3B3E47] dark:text-[#D5D3DC] hover:bg-[#F6F7FA] dark:hover:bg-[#1B1B22] cursor-pointer"
                >
                  <span
                    className="h-5 w-5 rounded-md shrink-0 flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ backgroundColor: fav.color }}
                  >
                    {fav.label.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate flex-1 text-left">{fav.label}</span>
                  {fav.starred !== false && (
                    <Star className="h-3.5 w-3.5 fill-[#F5C542] text-[#F5C542] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Actions: Visit Public Page, Theme Toggle, Log Out */}
        <div className="p-2.5 border-t border-[#ECEEF3] dark:border-[#23232A] space-y-1">
          <button
            type="button"
            title={isMini ? 'Visit Public Page' : undefined}
            aria-label="Visit Public Page"
            onClick={() => setConfirmPublicOpen(true)}
            className={`w-full flex items-center rounded-xl text-[12.5px] font-medium text-[#5A5E68] hover:bg-[#F6F7FA] dark:text-[#A4A1AA] dark:hover:bg-[#1B1B22] cursor-pointer ${
              isMini ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-2'
            }`}
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {!isMini && <span>Visit Public Page</span>}
          </button>
          <button
            type="button"
            title={isMini ? (theme === 'dark' ? 'Light Mode' : 'Dark Mode') : undefined}
            aria-label="Toggle theme"
            onClick={toggleTheme}
            className={`w-full flex items-center rounded-xl text-[12.5px] font-medium text-[#5A5E68] hover:bg-[#F6F7FA] dark:text-[#A4A1AA] dark:hover:bg-[#1B1B22] cursor-pointer ${
              isMini ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-2'
            }`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            {!isMini && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          <button
            type="button"
            title={isMini ? 'Log Out' : undefined}
            aria-label="Log Out"
            onClick={handleLogout}
            className={`w-full flex items-center rounded-xl text-[12.5px] font-semibold text-[#C93B2B] dark:text-[#F4B49C] hover:bg-[#FDEEEF] dark:hover:bg-[#F4B49C]/12 cursor-pointer ${
              isMini ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-2'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isMini && <span>Log Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F4F5F8] dark:bg-[#000000] text-[#18191D] dark:text-[#FFFFFF] p-0 sm:p-2.5 lg:p-3 gap-0 lg:gap-3">
      <ScrollDotsRail count={5} />

      {/* Desktop Sidebar (collapsible) */}
      <aside
        className={`hidden lg:block shrink-0 rounded-2xl overflow-hidden border border-[#E6E8EF] dark:border-[#262626] sticky top-3 h-[calc(100vh-24px)] transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full border-r border-[#E6E8EF] dark:border-[#262626] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 min-w-0 flex flex-col bg-white dark:bg-[#000000] sm:rounded-2xl border-0 sm:border border-[#E6E8EF] dark:border-[#262626] overflow-x-clip">
        {/* Top Utility Bar */}
        <header className="h-16 px-4 sm:px-7 border-b border-[#ECEEF3] dark:border-[#262626] flex items-center justify-between gap-4 sticky top-0 z-30 bg-white dark:bg-[#000000]">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-9 w-9 rounded-xl flex items-center justify-center border border-[#E6E8EF] dark:border-[#2B2B34] cursor-pointer"
              aria-label="Open console menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="hidden lg:inline-flex h-9 w-9 rounded-xl items-center justify-center border border-[#E6E8EF] dark:border-[#2B2B34] hover:bg-[#F6F7FA] dark:hover:bg-[#22222A] cursor-pointer shrink-0"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#9296A1] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-9 pl-9 pr-14 rounded-xl bg-[#F6F7FA] dark:bg-[#1E1E26] border border-[#E6E8EF] dark:border-[#2A2A34] text-[13px] placeholder:text-[#9296A1] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
              />
              <span className="hidden sm:inline-flex items-center gap-0.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-[10.5px] font-mono-num text-[#9296A1]">
                <kbd className="px-1 py-0.5 rounded border border-[#E0E2E9] dark:border-[#32323E] bg-white dark:bg-[#16161B]">⌘</kbd>
                <kbd className="px-1 py-0.5 rounded border border-[#E0E2E9] dark:border-[#32323E] bg-white dark:bg-[#16161B]">F</kbd>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {topRightMeta && (
              <div className="hidden md:block text-[12px] text-[#6C707A] dark:text-[#9E9AA4] font-mono-num whitespace-nowrap">
                {topRightMeta}
              </div>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 rounded-xl border border-[#E6E8EF] dark:border-[#2B2B34] hover:bg-[#F6F7FA] dark:hover:bg-[#22222A] inline-flex items-center justify-center cursor-pointer"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setConfirmPublicOpen(true)}
              className="hidden sm:inline-flex h-9 px-3 rounded-xl border border-[#E6E8EF] dark:border-[#2B2B34] hover:bg-[#F6F7FA] dark:hover:bg-[#22222A] items-center gap-1.5 text-[12px] font-medium cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Visit Public Page</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex h-9 px-3 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] items-center gap-1.5 text-[12px] font-semibold cursor-pointer hover:opacity-90"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setAccountDrawerOpen(true)}
                className="h-9 w-9 rounded-full bg-[#24242C] dark:bg-[#F4B49C] text-white dark:text-[#111115] text-[12px] font-bold flex items-center justify-center shrink-0 cursor-pointer hover:ring-2 hover:ring-[#CF432E]/40 transition-all"
                title="Open account & console switcher drawer"
                aria-label="Open account drawer"
              >
                {user.initials}
              </button>
            )}
          </div>
        </header>

        {/* Console Content Body */}
        <main className="flex-1 p-5 sm:p-7 lg:p-8 space-y-8 overflow-x-hidden">
          {children}
        </main>
      </div>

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
            <div className="flex flex-wrap gap-1.5">
              {user.roles.map((r) => (
                <span
                  key={r}
                  className="px-2.5 py-1 rounded-md bg-[#F2F3F7] dark:bg-[#222226] text-[11px] font-semibold capitalize text-[#3F434D] dark:text-[#D4D4D8]"
                >
                  {r.replace(/_/g, ' ')}
                </span>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8B8F9A]">
                Switch Console
              </div>
              <button
                type="button"
                onClick={() => {
                  setAccountDrawerOpen(false);
                  navigate('/reader');
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E6E8EF] dark:border-[#26262F] hover:bg-[#F6F7FA] dark:hover:bg-[#1B1B22] text-left text-[13px] font-semibold cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                <span>Reader Portal</span>
              </button>
              {isWriter ? (
                <button
                  type="button"
                  onClick={() => {
                    setAccountDrawerOpen(false);
                    navigate('/writer');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E6E8EF] dark:border-[#26262F] hover:bg-[#F6F7FA] dark:hover:bg-[#1B1B22] text-left text-[13px] font-semibold cursor-pointer"
                >
                  <PenTool className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                  <span>Writer Studio</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={activatingWriter}
                  onClick={() => void handleBecomeWriter()}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#F0B8A8] bg-[#FFF8F6] dark:bg-[#221614] dark:border-[#6A3B2F] text-left text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  <span className="inline-flex items-center gap-3">
                    <PenTool className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                    <span>{activatingWriter ? 'Activating...' : 'Become a Writer'}</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#CF432E] dark:text-[#F4B49C]">Toggle</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountDrawerOpen(false);
                    navigate('/admin');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-[#E6E8EF] dark:border-[#26262F] hover:bg-[#F6F7FA] dark:hover:bg-[#1B1B22] text-left text-[13px] font-semibold cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                  <span>Admin Console</span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-[#ECEEF3] dark:border-[#23232A] space-y-2">
              <button
                type="button"
                onClick={handleVisitPublic}
                className="w-full h-10 px-4 rounded-xl border border-[#E6E8EF] dark:border-[#2B2B34] hover:bg-[#F6F7FA] dark:hover:bg-[#1E1E24] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Visit Public Page</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-10 px-4 rounded-xl bg-[#FEF3F2] dark:bg-[#2B1416] border border-[#F5C2C0] dark:border-[#5E2326] text-[#B42318] dark:text-[#FCA5A5] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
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
            className="h-10 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold cursor-pointer"
          >
            Stay in Console
          </button>
          <button
            type="button"
            onClick={handleVisitPublic}
            className="h-10 px-5 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Visit Public Page</span>
          </button>
        </div>
      </ConsoleModal>
    </div>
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
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <aside className={`relative z-10 w-full ${widthClass} h-full bg-white dark:bg-[#111115] border-l border-[#E6E8EF] dark:border-[#26262F] shadow-2xl flex flex-col`}>
        <div className="p-6 border-b border-[#ECEEF3] dark:border-[#24242D] flex items-start justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C] mb-1">
                {eyebrow}
              </div>
            )}
            <h2 className="text-[20px] font-extrabold tracking-tight truncate">{title}</h2>
            {subtitle && (
              <p className="text-[12.5px] text-[#6C707A] dark:text-[#9E9AA4] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="h-9 w-9 rounded-xl border border-[#E6E8EF] dark:border-[#2B2B34] hover:bg-[#F6F7FA] dark:hover:bg-[#1E1E26] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-2xl bg-white dark:bg-[#141418] border border-[#E6E8EF] dark:border-[#26262F] p-6 space-y-4 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEEF3] dark:border-[#24242D] pb-3.5">
          <div>
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C] mb-1">
                {eyebrow}
              </div>
            )}
            <h2 className="text-[19px] font-extrabold tracking-tight">{title}</h2>
            {description && (
              <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4] mt-1">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="h-8 w-8 rounded-lg text-[#6C707A] hover:bg-[#F6F7FA] dark:hover:bg-[#1E1E26] flex items-center justify-center shrink-0 cursor-pointer"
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
 * Signature Floe-style pastel Folder Card with raised rounded top-left tab.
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
        className="rounded-b-2xl rounded-tr-2xl border p-4 sm:p-5 flex flex-col justify-between min-h-[126px]"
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
            <div className="text-[26px] font-extrabold font-mono-num mt-1 leading-none text-[#18191D] dark:text-white">
              {value}
            </div>
          </div>
          <span className="h-7 w-7 rounded-full bg-white/70 dark:bg-black/25 flex items-center justify-center text-[#5A5E68] dark:text-[#C5C3CE]">
            <MoreVertical className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mt-4">
          <div className="flex items-center -space-x-1.5">
            {initials.map((ini, i) => (
              <span
                key={i}
                className="h-6 w-6 rounded-full border-2 border-white dark:border-[#16161B] text-[9.5px] font-bold flex items-center justify-center text-white"
                style={{ backgroundColor: ['#4A5568', '#C95D3A', '#3B6E8C', '#6B4F9E'][i % 4] }}
              >
                {ini}
              </span>
            ))}
            {typeof extraCount === 'number' && extraCount > 0 && (
              <span className="h-6 px-1.5 rounded-full bg-white/85 dark:bg-black/40 border border-black/10 dark:border-white/15 text-[10px] font-mono-num font-semibold flex items-center justify-center text-[#3B3E47] dark:text-[#E5E3EC]">
                +{extraCount}
              </span>
            )}
          </div>
          <span className="text-[11.5px] font-medium text-[#626670] dark:text-[#B4B2BE] font-mono-num">
            {meta}
          </span>
        </div>
      </div>
    </button>
  );
}

/**
 * Signature Floe-style layered showcase card.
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
      className={`rounded-2xl overflow-hidden border border-[#E6E8EF] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] flex flex-col transition-transform duration-200 hover:-translate-y-0.5 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div
        className="h-20 relative bg-cover bg-center"
        style={{
          backgroundImage: bannerImage
            ? `url(${bannerImage})`
            : bannerStyle || 'linear-gradient(135deg, #2d3e6f 0%, #6b72a8 50%, #e4b6a4 100%)',
        }}
      >
        <div className="absolute inset-0 bg-black/15" />
        <span className="absolute top-2.5 right-2.5 h-6 px-2 rounded-full bg-white dark:bg-[#000000] text-[#3B3E47] dark:text-[#F4B49C] inline-flex items-center justify-center">
          <MoreVertical className="h-3 w-3" />
        </span>
      </div>

      <div className="relative -mt-5 rounded-t-2xl bg-white dark:bg-[#0A0A0A] p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="text-[11px] font-medium text-[#848894] dark:text-[#B5B5B5] font-mono-num">
            {eyebrow}
          </div>
          <div className="text-[14.5px] font-bold font-mono-num leading-snug mt-1 text-[#18191D] dark:text-[#FFFFFF] line-clamp-1">
            {title}
          </div>
        </div>
        {(footerLeft || footerRight) && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0F1F5] dark:border-[#262630] text-[11.5px]">
            <div className="min-w-0 truncate">{footerLeft}</div>
            <div className="shrink-0">{footerRight}</div>
          </div>
        )}
      </div>
    </div>
  );
}
