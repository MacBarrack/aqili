import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import type { UserRole } from '../../shared/types.ts';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

/**
 * Custom styled dropdown picker with keyboard & click-outside support.
 * Replaces native OS <select> controls across dark and light modes.
 */
export function AqiliSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Select option',
  className = '',
  size = 'md',
}: {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 bg-[#F6F6F8] dark:bg-[#131317] border border-[#DFDFE5] dark:border-[#2C2C34] hover:border-[#B6B6C0] dark:hover:border-[#F4B49C]/60 text-left transition-colors cursor-pointer ${
          size === 'sm' ? 'h-8 px-2.5 text-[12px]' : 'h-10 px-3 text-[13px]'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`truncate ${selected ? 'text-[#141414] dark:text-[#F5F3F0] font-medium' : 'text-[#6E6E74]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#6E6E74] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-1.5 left-0 min-w-full w-max max-w-[280px] max-h-60 overflow-y-auto bg-white dark:bg-[#1B1B20] border border-[#DFDFE5] dark:border-[#303038] shadow-xl py-1 animate-fade-up"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 flex items-start justify-between gap-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FFF1EB] text-[#B83825] dark:bg-[#F4B49C]/14 dark:text-[#F4B49C]'
                    : 'hover:bg-[#F4F4F7] dark:hover:bg-[#24242B] text-[#141414] dark:text-[#F5F3F0]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium truncate">{opt.label}</div>
                  {opt.description && (
                    <div className="text-[11px] text-[#6E6E74] dark:text-[#96928C] leading-snug">{opt.description}</div>
                  )}
                </div>
                {active && <Check className="h-3.5 w-3.5 shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Custom styled date picker with calendar grid + quick range presets.
 */
export function AqiliDatePicker({
  value,
  onChange,
  label = 'Filter by date',
  className = '',
}: {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const initialDate = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const days = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1).getDay();
    const total = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = Array(first).fill(null);
    for (let d = 1; d <= total; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const formatIso = (y: number, m: number, d: number) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const applyPreset = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    onChange(formatIso(d.getFullYear(), d.getMonth(), d.getDate()));
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full h-10 px-3 flex items-center justify-between gap-2 bg-[#F6F6F8] dark:bg-[#131317] border border-[#DFDFE5] dark:border-[#2C2C34] hover:border-[#B6B6C0] dark:hover:border-[#F4B49C]/60 text-[13px] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Calendar className="h-3.5 w-3.5 text-[#CF432E] dark:text-[#F4B49C]" />
          <span className={value ? 'font-mono-num font-medium' : 'text-[#6E6E74]'}>
            {value || label}
          </span>
        </span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                onChange('');
              }
            }}
            className="text-[11px] text-[#6E6E74] hover:text-[#CF432E] dark:hover:text-[#F4B49C]"
          >
            Clear
          </span>
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#6E6E74]" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-1.5 w-[280px] bg-white dark:bg-[#1B1B20] border border-[#DFDFE5] dark:border-[#303038] shadow-xl p-3 space-y-3 animate-fade-up">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => applyPreset(0)} className="px-2 py-1 text-[11px] font-medium bg-[#F4F4F7] dark:bg-[#25252D] hover:bg-[#FFF1EB] dark:hover:bg-[#F4B49C]/15 cursor-pointer">Today</button>
            <button type="button" onClick={() => applyPreset(7)} className="px-2 py-1 text-[11px] font-medium bg-[#F4F4F7] dark:bg-[#25252D] hover:bg-[#FFF1EB] dark:hover:bg-[#F4B49C]/15 cursor-pointer">Last 7d</button>
            <button type="button" onClick={() => applyPreset(30)} className="px-2 py-1 text-[11px] font-medium bg-[#F4F4F7] dark:bg-[#25252D] hover:bg-[#FFF1EB] dark:hover:bg-[#F4B49C]/15 cursor-pointer">Last 30d</button>
            <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="px-2 py-1 text-[11px] font-medium bg-[#F4F4F7] dark:bg-[#25252D] hover:bg-[#FFF1EB] dark:hover:bg-[#F4B49C]/15 cursor-pointer">All time</button>
          </div>
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => shiftMonth(-1)} className="p-1 hover:bg-[#F4F4F7] dark:hover:bg-[#25252D] cursor-pointer" aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-[12.5px] font-bold">{monthLabel}</span>
            <button type="button" onClick={() => shiftMonth(1)} className="p-1 hover:bg-[#F4F4F7] dark:hover:bg-[#25252D] cursor-pointer" aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#6E6E74]">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {days.map((d, i) => {
              if (!d) return <span key={i} />;
              const iso = formatIso(viewYear, viewMonth, d);
              const active = iso === value;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-7 text-[11.5px] font-mono-num transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111] font-bold'
                      : 'hover:bg-[#F4F4F7] dark:hover:bg-[#25252D]'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Compact numeric stepper for pricing slots, trial days, limits, and commissions.
 */
export function AqiliNumberStepper({
  value,
  onChange,
  min = 0,
  max = 9999,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Number(n.toFixed(2))));
  return (
    <div className="inline-flex items-center h-9 bg-[#F6F6F8] dark:bg-[#131317] border border-[#DFDFE5] dark:border-[#2C2C34] w-full">
      <button
        type="button"
        onClick={() => onChange(clamp(value - step))}
        className="h-full px-2.5 hover:bg-[#E8E8EE] dark:hover:bg-[#23232A] text-[#6E6E74] hover:text-[#141414] dark:hover:text-white cursor-pointer"
        aria-label="Decrease"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(clamp(Number(e.target.value) || 0))}
        className="flex-1 min-w-0 h-full text-center font-mono-num text-[13px] bg-transparent outline-none"
      />
      {suffix && <span className="text-[11px] text-[#6E6E74] pr-1">{suffix}</span>}
      <button
        type="button"
        onClick={() => onChange(clamp(value + step))}
        className="h-full px-2.5 hover:bg-[#E8E8EE] dark:hover:bg-[#23232A] text-[#6E6E74] hover:text-[#141414] dark:hover:text-white cursor-pointer"
        aria-label="Increase"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export const ROLE_META: Record<UserRole, { label: string; desc: string; tint: string }> = {
  super_admin: {
    label: 'Super Admin',
    desc: 'Full control, create admins, assign roles, system settings',
    tint: 'card-tint-peach',
  },
  admin: {
    label: 'Operations Admin',
    desc: 'Manage users, catalog, payouts, packages & support',
    tint: 'card-tint-lavender',
  },
  finance_admin: {
    label: 'Finance Admin',
    desc: 'Payouts, Paystack ledger, commissions & pricing tiers',
    tint: 'card-tint-mint',
  },
  content_moderator: {
    label: 'Content Moderator',
    desc: 'Approve books/audio, handle reports & copyright',
    tint: 'card-tint-sky',
  },
  writer: {
    label: 'Writer',
    desc: 'Publish books/audiobooks, offers & earnings studio',
    tint: 'card-tint-amber',
  },
  reader: {
    label: 'Reader',
    desc: 'Buy, read, listen, bookmark & review titles',
    tint: 'card-tint-rose',
  },
};

/**
 * Multi-role picker used by Super Admins when creating admins or assigning roles.
 */
export function AqiliRolePicker({
  selected,
  onChange,
  allowedRoles = ['super_admin', 'admin', 'finance_admin', 'content_moderator', 'writer', 'reader'],
}: {
  selected: UserRole[];
  onChange: (roles: UserRole[]) => void;
  allowedRoles?: UserRole[];
}) {
  const toggle = (role: UserRole) => {
    if (selected.includes(role)) {
      if (selected.length === 1) return; // keep at least 1 role
      onChange(selected.filter((r) => r !== role));
    } else {
      onChange([...selected, role]);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      {allowedRoles.map((role) => {
        const meta = ROLE_META[role];
        const active = selected.includes(role);
        return (
          <button
            key={role}
            type="button"
            onClick={() => toggle(role)}
            className={`p-3 text-left transition-all cursor-pointer ${
              active
                ? `${meta.tint} ring-1 ring-[#CF432E] dark:ring-[#F4B49C]`
                : 'bg-[#F6F6F8] dark:bg-[#141418] border border-[#E2E2E6] dark:border-[#26262C] opacity-75 hover:opacity-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold">{meta.label}</span>
              <span
                className={`h-4 w-4 flex items-center justify-center rounded-full border ${
                  active
                    ? 'bg-[#CF432E] border-[#CF432E] dark:bg-[#F4B49C] dark:border-[#F4B49C] text-white dark:text-[#111111]'
                    : 'border-[#A0A0AA] dark:border-[#4A4A55]'
                }`}
              >
                {active && <Check className="h-2.5 w-2.5" />}
              </span>
            </div>
            <p className="text-[11px] text-[#626268] dark:text-[#9A9690] mt-1 leading-snug">{meta.desc}</p>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Horizontal scroll container paired with interactive dot pagination.
 * Users can scroll naturally with mouse wheel / trackpad / touch OR click any dot.
 */
export function DotScroller({
  children,
  className = '',
  contentClassName = 'flex gap-2',
  dotCount = 4,
  orientation = 'horizontal',
  label = 'Scroll sections',
}: {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  dotCount?: number;
  orientation?: 'horizontal' | 'vertical';
  label?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeDot, setActiveDot] = useState(0);
  const [canScroll, setCanScroll] = useState(false);

  const syncScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (orientation === 'horizontal') {
      const max = el.scrollWidth - el.clientWidth;
      setCanScroll(max > 12);
      if (max > 0) {
        const ratio = el.scrollLeft / max;
        setActiveDot(Math.min(dotCount - 1, Math.round(ratio * (dotCount - 1))));
      }
    } else {
      const max = el.scrollHeight - el.clientHeight;
      setCanScroll(max > 12);
      if (max > 0) {
        const ratio = el.scrollTop / max;
        setActiveDot(Math.min(dotCount - 1, Math.round(ratio * (dotCount - 1))));
      }
    }
  };

  useEffect(() => {
    syncScroll();
    window.addEventListener('resize', syncScroll);
    return () => window.removeEventListener('resize', syncScroll);
  }, [dotCount]);

  const jumpToDot = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const ratio = dotCount > 1 ? idx / (dotCount - 1) : 0;
    if (orientation === 'horizontal') {
      el.scrollTo({ left: ratio * (el.scrollWidth - el.clientWidth), behavior: 'smooth' });
    } else {
      el.scrollTo({ top: ratio * (el.scrollHeight - el.clientHeight), behavior: 'smooth' });
    }
    setActiveDot(idx);
  };

  return (
    <div className={`relative ${className}`}>
      <div
        ref={scrollRef}
        onScroll={syncScroll}
        className={`${orientation === 'horizontal' ? 'overflow-x-auto no-scrollbar' : 'overflow-y-auto no-scrollbar'} ${contentClassName}`}
      >
        {children}
      </div>
      {canScroll && (
        <div
          className={`flex items-center justify-center gap-2 ${
            orientation === 'horizontal' ? 'mt-2.5' : 'flex-col absolute right-1 top-1/2 -translate-y-1/2'
          }`}
          role="tablist"
          aria-label={label}
        >
          {Array.from({ length: dotCount }).map((_, idx) => {
            const active = idx === activeDot;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Jump to position ${idx + 1}`}
                onClick={() => jumpToDot(idx)}
                className={`rounded-full transition-all duration-200 cursor-pointer ${
                  active
                    ? orientation === 'horizontal'
                      ? 'h-2 w-5 bg-[#CF432E] dark:bg-[#F4B49C]'
                      : 'w-2 h-5 bg-[#CF432E] dark:bg-[#F4B49C]'
                    : 'h-2 w-2 bg-[#C8C8D0] dark:bg-[#3A3A44] hover:bg-[#CF432E]/70 dark:hover:bg-[#F4B49C]/70'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Floating vertical scroll-dot rail for long console pages & views.
 * Tracks window scroll position live and lets users click any dot to jump smoothly.
 */
export function ScrollDotsRail({ count = 5 }: { count?: number }) {
  const [active, setActive] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setShow(max > 280);
      if (max > 0) {
        const ratio = window.scrollY / max;
        setActive(Math.min(count - 1, Math.round(ratio * (count - 1))));
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [count]);

  if (!show) return null;

  const jump = (idx: number) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = count > 1 ? idx / (count - 1) : 0;
    window.scrollTo({ top: Math.round(ratio * max), behavior: 'smooth' });
  };

  return (
    <div
      className="fixed right-3 top-1/2 -translate-y-1/2 z-30 hidden md:flex flex-col items-center gap-2.5 py-2.5 px-1.5 rounded-full bg-white/75 dark:bg-[#16161B]/80 backdrop-blur-md border border-[#E2E2E6] dark:border-[#2C2C34]"
      aria-label="Page scroll indicator"
    >
      {Array.from({ length: count }).map((_, idx) => {
        const isActive = idx === active;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => jump(idx)}
            aria-label={`Scroll to section ${idx + 1}`}
            className={`rounded-full transition-all duration-200 cursor-pointer ${
              isActive
                ? 'w-2 h-5 bg-[#CF432E] dark:bg-[#F4B49C]'
                : 'w-2 h-2 bg-[#C2C2CC] dark:bg-[#44444E] hover:bg-[#CF432E]/70 dark:hover:bg-[#F4B49C]/70'
            }`}
          />
        );
      })}
    </div>
  );
}
