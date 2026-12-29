import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import { cn } from '../../lib/utils';

const THEMES = { light: '', dark: '.dark' } as const;

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  );
};

type ChartContextProps = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

export function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }
  return context;
}

export const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<'div'> & {
    config: ChartConfig;
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children'];
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId();
  const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`;

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        ref={ref}
        className={cn(
          'flex w-full justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-black/50 dark:[&_.recharts-cartesian-axis-tick_text]:fill-white/50 [&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-black/10 dark:[&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-white/10 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-black/15 dark:[&_.recharts-curve.recharts-tooltip-cursor]:stroke-white/15 [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-black/5 dark:[&_.recharts-rectangle.recharts-tooltip-cursor]:fill-white/5 [&_.recharts-surface]:outline-none',
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = 'ChartContainer';

export function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  const colorConfig = Object.entries(config).filter(
    ([, itemConfig]) => itemConfig.theme || itemConfig.color
  );

  if (!colorConfig.length || !safeId) return null;

  const css = Object.entries(THEMES)
    .map(([theme, prefix]) => {
      const vars = colorConfig
        .map(([key, itemConfig]) => {
          const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '');
          const color =
            itemConfig.theme?.[theme as keyof typeof itemConfig.theme] || itemConfig.color;
          const isSafeColor = typeof color === 'string' && /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(rgb|hsl)a?\([^;{}<>]+\)|var\(--[a-zA-Z0-9_-]+\))$/.test(color.trim());
          return safeKey && isSafeColor ? `  --color-${safeKey}: ${color.trim()};` : null;
        })
        .filter(Boolean)
        .join('\n');
      return `${prefix} [data-chart="${safeId}"] {\n${vars}\n}`;
    })
    .join('\n');

  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}

export const ChartTooltip = RechartsPrimitive.Tooltip;

export interface ChartTooltipItem {
  dataKey?: string | number;
  name?: string | number;
  value?: string | number | ReadonlyArray<string | number>;
  color?: string;
  payload?: Record<string, unknown>;
}

interface ChartTooltipContentProps extends React.HTMLAttributes<HTMLDivElement> {
  active?: boolean;
  payload?: ChartTooltipItem[];
  label?: string | number;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: 'line' | 'dot' | 'dashed';
  valueFormatter?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

export const ChartTooltipContent = React.forwardRef<HTMLDivElement, ChartTooltipContentProps>(
  (
    {
      active,
      payload,
      className,
      indicator = 'dot',
      hideLabel = false,
      hideIndicator = false,
      label,
      valueFormatter,
      labelFormatter,
    },
    ref
  ) => {
    const { config } = useChart();

    if (!active || !payload?.length) return null;

    const displayLabel =
      label !== undefined && label !== null
        ? labelFormatter
          ? labelFormatter(String(label))
          : String(label)
        : null;

    return (
      <div
        ref={ref}
        className={cn(
          'grid min-w-[9rem] items-start gap-1.5 rounded-2xl border border-black/10 dark:border-white/15 bg-white/95 dark:bg-[#191b22]/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur-md',
          className
        )}
      >
        {!hideLabel && displayLabel && (
          <div className="font-semibold text-[#18191D] dark:text-[#F4F2EE] pb-0.5 border-b border-black/5 dark:border-white/10">
            {displayLabel}
          </div>
        )}
        <div className="grid gap-1.5">
          {payload.map((item, idx) => {
            const key = String(item.dataKey ?? item.name ?? idx);
            const itemConfig = config[key] || config[String(item.name ?? '')];
            const indicatorColor =
              item.color ||
              (item.payload?.fill as string | undefined) ||
              `var(--color-${key})`;
            const rawNum =
              typeof item.value === 'number' ? item.value : Number(item.value ?? 0);
            const formatted = valueFormatter
              ? valueFormatter(Number.isFinite(rawNum) ? rawNum : 0, String(item.name ?? key))
              : Number.isFinite(rawNum)
              ? rawNum.toLocaleString('en-US')
              : String(item.value ?? '');

            return (
              <div key={`${key}-${idx}`} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-black/65 dark:text-white/65">
                  {!hideIndicator && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full',
                        indicator === 'dot' && 'h-2.5 w-2.5',
                        indicator === 'line' && 'h-3 w-1',
                        indicator === 'dashed' && 'h-0 w-3 border-t-2 border-dashed'
                      )}
                      style={{
                        backgroundColor: indicator === 'dashed' ? 'transparent' : indicatorColor,
                        borderColor: indicatorColor,
                      }}
                    />
                  )}
                  <span className="truncate">{itemConfig?.label ?? item.name ?? key}</span>
                </div>
                <span className="font-semibold tabular-nums text-[#18191D] dark:text-[#F4F2EE]">
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
ChartTooltipContent.displayName = 'ChartTooltipContent';

export const ChartLegend = RechartsPrimitive.Legend;

interface ChartLegendItem {
  value?: string;
  dataKey?: string | number;
  color?: string;
}

export const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { payload?: ChartLegendItem[] }
>(({ className, payload }, ref) => {
  const { config } = useChart();
  if (!payload?.length) return null;

  return (
    <div ref={ref} className={cn('flex flex-wrap items-center justify-center gap-4 pt-2', className)}>
      {payload.map((item, idx) => {
        const key = String(item.dataKey ?? item.value ?? idx);
        const itemConfig = config[key];
        return (
          <div key={`${key}-${idx}`} className="flex items-center gap-1.5 text-xs text-black/65 dark:text-white/65">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm"
              style={{ backgroundColor: item.color || `var(--color-${key})` }}
            />
            <span>{itemConfig?.label ?? item.value ?? key}</span>
          </div>
        );
      })}
    </div>
  );
});
ChartLegendContent.displayName = 'ChartLegendContent';
