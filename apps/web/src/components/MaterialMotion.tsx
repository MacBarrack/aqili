'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../lib/utils';

/**
 * Official Google Material 3 easing curves (as Framer Motion cubic-bezier tuples)
 * tuned for crisp, zero-lag compositor-only choreography across AQILI.
 */
export const M3_EASE = {
  emphasized: [0.2, 0, 0, 1] as const,
  emphasizedDecel: [0.05, 0.7, 0.1, 1] as const,
  emphasizedAccel: [0.3, 0, 0.8, 0.15] as const,
  standard: [0.2, 0, 0, 1] as const,
  standardDecel: [0, 0, 0, 1] as const,
};

export const M3_DURATION = {
  short: 0.16,
  medium: 0.28,
  long: 0.42,
};

/**
 * Google Material 3 dual-bar indeterminate linear progress indicator
 * (the exact top-edge loading bar pattern used in Gmail, Drive, and YouTube).
 */
export function M3LinearProgress({
  active = true,
  className,
  value,
}: {
  active?: boolean;
  className?: string;
  value?: number;
}) {
  if (!active) return null;
  const determinate = typeof value === 'number' && Number.isFinite(value);
  const pct = determinate ? Math.max(0, Math.min(100, value)) : 0;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={determinate ? Math.round(pct) : undefined}
      aria-label="Loading"
      className={cn('m3-linear-track w-full h-[3px] rounded-full overflow-hidden', className)}
    >
      {determinate ? (
        <div
          className="h-full rounded-full bg-[#C65D3B] transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      ) : (
        <>
          <div className="m3-linear-bar m3-linear-bar-1 bg-[#C65D3B]" />
          <div className="m3-linear-bar m3-linear-bar-2 bg-[#C65D3B]" />
        </>
      )}
    </div>
  );
}

/**
 * Google Material 3 variable-arc circular progress indicator.
 */
export function M3CircularProgress({
  size = 36,
  strokeWidth = 3,
  className,
  label = 'Loading',
}: {
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  return (
    <span
      role="progressbar"
      aria-label={label}
      className={cn('inline-flex items-center justify-center shrink-0', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="m3-circular-svg"
        fill="none"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-black/[0.08] dark:text-white/[0.12]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#C65D3B"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="m3-circular-arc"
        />
      </svg>
    </span>
  );
}

/**
 * GPU-composited Material 3 sweeping shimmer skeleton.
 */
export function M3Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('m3-shimmer rounded-2xl', className)} />;
}

/**
 * Structured workspace skeleton shown while Reader, Writer, or Admin consoles
 * hydrate (replaces blank white/black screens with immediate spatial orientation).
 */
export function M3WorkspaceSkeleton({ label = 'Loading workspace…' }: { label?: string }) {
  return (
    <div className="min-h-screen w-full console-canvas flex flex-col">
      <div className="fixed top-0 inset-x-0 z-50">
        <M3LinearProgress className="rounded-none h-[3px]" />
      </div>
      <div className="w-full max-w-[1600px] mx-auto flex-1 flex flex-col px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 gap-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <M3Skeleton className="h-10 w-10 rounded-full" />
            <div className="space-y-2">
              <M3Skeleton className="h-3 w-20 rounded-full" />
              <M3Skeleton className="h-4 w-28 rounded-full" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <M3Skeleton className="h-10 w-10 rounded-full" />
            <M3Skeleton className="h-10 w-10 rounded-full hidden sm:block" />
            <M3Skeleton className="h-10 w-10 rounded-full" />
          </div>
        </div>

        <div className="flex-1 flex gap-4 lg:gap-7">
          <div className="hidden lg:flex flex-col gap-3 w-[60px] shrink-0 pt-1">
            <M3Skeleton className="h-[340px] w-full rounded-full" />
            <M3Skeleton className="h-[180px] w-full rounded-full mt-auto" />
          </div>

          <div className="flex-1 min-w-0 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
              <div className="space-y-2.5">
                <M3Skeleton className="h-7 w-56 rounded-xl" />
                <M3Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
              </div>
              <M3Skeleton className="h-10 w-36 rounded-full" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[0, 1, 2, 3].map((i) => (
                <M3Skeleton key={i} className="h-28 rounded-[24px]" />
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <M3Skeleton className="h-64 rounded-[24px] lg:col-span-2" />
              <M3Skeleton className="h-64 rounded-[24px]" />
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-2 text-[12px] font-medium text-[#6C6A64] dark:text-[#A3A3A3]">
              <M3CircularProgress size={16} strokeWidth={2.2} />
              <span>{label}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Material 3 Shared-Axis Y transition for page, route, and tab switches.
 */
export function M3PageTransition({
  motionKey,
  className,
  children,
}: {
  motionKey: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      key={motionKey}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: M3_DURATION.medium, ease: M3_EASE.emphasizedDecel }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Material 3 smooth expand/collapse container for accordions, sidebar groups,
 * and collapsible console panels.
 */
export function M3ExpandPanel({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: M3_EASE.emphasized }}
          className={cn('overflow-hidden', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
