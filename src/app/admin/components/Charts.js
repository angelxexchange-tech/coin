'use client';
import { useState } from 'react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, LabelList,
} from 'recharts';
import styles from '../admin.module.css';
import { axisTick, bucketLabel } from './format';

// Chart colours, validated with the dataviz palette checker against the admin card
// surface (#0f172a, dark mode): categorical slots 1-2 of the reference palette pass
// every check (CVD ΔE 26.8, normal-vision ΔE 31.8, contrast >= 3:1). The brand sky
// #31A9F6 was tried for slot 1 and fails the dark lightness band (L 0.705 > 0.67).
const CATEGORICAL = ['#3987e5', '#d95926'];
export const SERIES = { deposits: CATEGORICAL[0], withdrawals: CATEGORICAL[1] };
export const SINGLE = CATEGORICAL[0]; // any chart with one series
const SURFACE = '#0f172a';
const GRID = '#1e293b';      // hairline, one step off the surface
const BASELINE = '#334155';
const TICK = '#94a3b8';      // 6.96:1 on the surface
const TICK_STYLE = { fill: TICK, fontSize: 11, fontVariantNumeric: 'tabular-nums' };

// Card with a Chart/Table toggle; the table is the accessible twin of the chart
export function ChartCard({ title, subtitle, legend, table, children, className = '' }) {
  const [view, setView] = useState('chart');
  return (
    <section className={`${styles.chartCard} ${className}`}>
      <header className={styles.chartHeader}>
        <div style={{ minWidth: 0 }}>
          <h3 className={styles.chartTitle}>{title}</h3>
          {subtitle && <p className={styles.chartSub}>{subtitle}</p>}
        </div>
        {table && (
          <div className={styles.viewToggle} role="group" aria-label={`${title} view`}>
            {['chart', 'table'].map((v) => (
              <button key={v} type="button" aria-pressed={view === v} className={view === v ? styles.viewToggleActive : ''} onClick={() => setView(v)}>
                {v === 'chart' ? 'Chart' : 'Table'}
              </button>
            ))}
          </div>
        )}
      </header>
      {legend && view === 'chart' && <div className={styles.legend}>{legend}</div>}
      {view === 'table' && table ? <ChartTable {...table} /> : children}
    </section>
  );
}

function ChartTable({ columns, rows }) {
  return (
    <div className={styles.chartTableWrap}>
      <table className={styles.table} style={{ minWidth: 0 }}>
        <thead>
          <tr>{columns.map((c) => <th key={c.label} style={{ textAlign: c.align || 'left' }}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.label} style={{ textAlign: c.align || 'left', fontVariantNumeric: 'tabular-nums' }}>{c.value(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LegendItem({ color, label, value, shape = 'line' }) {
  return (
    <span className={styles.legendItem}>
      <span className={shape === 'line' ? styles.legendLine : styles.legendRect} style={{ background: color }} />
      <span>{label}</span>
      {value != null && <b>{value}</b>}
    </span>
  );
}

// What a series row covers: "30 Oct", "30 Oct, 14:00" (IST) or "2 Aug – 8 Aug" for a week
export function bucketTitle(row) {
  if (row.end) return `${bucketLabel(row.key)} – ${bucketLabel(row.end)}`;
  if (row.key.length > 10) return `${bucketLabel(row.key.slice(0, 10))}, ${bucketLabel(row.key)}`;
  return bucketLabel(row.key);
}

// One tooltip for every series at the hovered position: value first, series name after
function ChartTooltip({ active, payload, unit, names }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className={styles.chartTooltip}>
      <div className={styles.chartTooltipTitle}>{bucketTitle(row)}{row.key.length > 10 ? ' IST' : ''}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className={styles.chartTooltipRow}>
          {payload.length > 1 && <span className={styles.chartTooltipKey} style={{ background: p.stroke || p.color }} />}
          <b>{Number(p.value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}{unit ? ` ${unit}` : ''}</b>
          <span>{names[p.dataKey] || p.name}</span>
        </div>
      ))}
    </div>
  );
}

const axisProps = {
  x: {
    dataKey: 'key',
    tickFormatter: bucketLabel,
    tick: TICK_STYLE,
    tickLine: false,
    axisLine: { stroke: BASELINE },
    minTickGap: 28,
    tickMargin: 8,
  },
  y: { tickFormatter: axisTick, tick: TICK_STYLE, tickLine: false, axisLine: false, width: 44, allowDecimals: false },
};

// Clean y-axis ticks: 0 then steps of 1, 2, 2.5 or 5 × 10^n (0, 10K, 20K, 30K), never fractional
function yTicks(series, keys) {
  const max = Math.max(0, ...series.flatMap((row) => keys.map((k) => row[k] || 0)));
  if (!max) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw));
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
const yAxis = (ticks) => <YAxis {...axisProps.y} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} interval={0} />;

// The plot fills whatever height the card has (cards in a row match the tallest). It's drawn
// in an absolute layer so its own height never props the row open.
function Plot({ minHeight, children }) {
  return (
    <div className={styles.chartBody} style={{ minHeight }}>
      <div className={styles.chartFill}>
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

const crosshair = { stroke: BASELINE, strokeWidth: 1 };
const activeDot = { r: 4, stroke: SURFACE, strokeWidth: 2 }; // 8px marker with a surface ring

// Name labels at the right end of each line, dropped when the ends are too close to read apart
function endLabel(name, lastIndex, show) {
  return function EndLabel({ x, y, index }) {
    if (!show || index !== lastIndex || x == null || y == null) return null;
    return <text x={x + 8} y={y} dy={4} fill="#cbd5e1" fontSize={11} fontWeight={600}>{name}</text>;
  };
}

const NAMES = { deposits: 'Deposits', withdrawals: 'Withdrawals', signups: 'New users', earned: 'Commission' };

// Deposits vs withdrawals per bucket (same unit, one axis). Straight segments: the points
// are totals per bucket, so a smooth curve would invent a shape between them.
export function FlowChart({ series }) {
  const last = series.length - 1;
  const max = Math.max(1, ...series.map((s) => Math.max(s.deposits, s.withdrawals)));
  const a = series[last]?.deposits || 0;
  const b = series[last]?.withdrawals || 0;
  const showEnds = last >= 0 && Math.abs(a - b) / max >= 0.1;
  return (
    <Plot minHeight={260}>
      <LineChart data={series} margin={{ top: 12, right: showEnds ? 84 : 16, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis {...axisProps.x} />
        {yAxis(yTicks(series, ['deposits', 'withdrawals']))}
        <Tooltip cursor={crosshair} content={<ChartTooltip unit="USDT" names={NAMES} />} isAnimationActive={false} />
        {['deposits', 'withdrawals'].map((k) => (
          <Line
            key={k}
            type="linear"
            dataKey={k}
            name={NAMES[k]}
            stroke={SERIES[k]}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={false}
            activeDot={activeDot}
            isAnimationActive={false}
          >
            <LabelList dataKey={k} content={endLabel(NAMES[k], last, showEnds)} />
          </Line>
        ))}
      </LineChart>
    </Plot>
  );
}

// New users per bucket: small whole-number counts, so columns (single series, no legend box)
export function SignupsChart({ series }) {
  return (
    <Plot minHeight={200}>
      <BarChart data={series} margin={{ top: 12, right: 16, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis {...axisProps.x} />
        {yAxis(yTicks(series, ['signups']))}
        <Tooltip cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }} content={<ChartTooltip names={NAMES} />} isAnimationActive={false} />
        {/* <= 24px wide, 4px rounded top, square at the baseline */}
        <Bar dataKey="signups" name="New users" fill={SINGLE} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </Plot>
  );
}

// Commission earned per period: separate totals, so columns (single series, no legend box)
export function EarningsChart({ series }) {
  return (
    <Plot minHeight={200}>
      <BarChart data={series} margin={{ top: 12, right: 16, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis {...axisProps.x} />
        {yAxis(yTicks(series, ['earned']))}
        <Tooltip cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }} content={<ChartTooltip unit="USDT" names={NAMES} />} isAnimationActive={false} />
        <Bar dataKey="earned" name="Commission" fill={SINGLE} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </Plot>
  );
}

// Totals for the legend: "Deposits 3,250 USDT"
export const seriesTotal = (series, key) => series.reduce((sum, s) => sum + (s[key] || 0), 0);
