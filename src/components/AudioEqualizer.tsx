import React from 'react';
import { cn } from '../lib/utils.ts';

interface AudioEqualizerProps {
  active: boolean;
  bars?: 3 | 4 | 5;
  size?: 'xs' | 'sm' | 'md';
  colorClass?: string;
  className?: string;
}

const HEIGHT_CLASSES = {
  xs: 'h-3',
  sm: 'h-3.5',
  md: 'h-4',
};

const WIDTH_CLASSES = {
  xs: 'w-[2px]',
  sm: 'w-[2.5px]',
  md: 'w-[3px]',
};

const IDLE_SCALES = [0.42, 0.72, 0.54, 0.85, 0.48];
const DURATIONS = ['0.72s', '0.94s', '0.62s', '0.84s', '0.76s'];
const DELAYS = ['0ms', '140ms', '70ms', '210ms', '110ms'];

export function AudioEqualizer({
  active,
  bars = 4,
  size = 'sm',
  colorClass = 'bg-current',
  className,
}: AudioEqualizerProps) {
  return (
    <span
      className={cn(
        'inline-flex items-end gap-[2px] shrink-0',
        HEIGHT_CLASSES[size],
        className
      )}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => (
        <span
          key={idx}
          className={cn(
            'block h-full rounded-full origin-bottom will-change-transform',
            WIDTH_CLASSES[size],
            colorClass,
            active ? 'aqili-eq-bar' : 'transition-transform duration-300'
          )}
          style={
            active
              ? {
                  animationDuration: DURATIONS[idx % DURATIONS.length],
                  animationDelay: DELAYS[idx % DELAYS.length],
                }
              : { transform: `scaleY(${IDLE_SCALES[idx % IDLE_SCALES.length]})` }
          }
        />
      ))}
    </span>
  );
}
