import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatSignedPercent } from '../utils/marketMovement';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const formatMoney = (amount) => dollars.format(amount);

export function withCurrentPortfolioValue(history, value) {
  const last = history[history.length - 1];
  if (!last || !Number.isFinite(value) || formatMoney(last.value) === formatMoney(value)) return history;
  return [...history, { label: 'Latest', value, isCurrent: true }];
}

export function ChartViewToggle({ view, onChange }) {
  return (
    <div className="og-segment" role="group" aria-label="Chart view">
      <button type="button" aria-pressed={view === 'portfolio'} onClick={() => onChange('portfolio')}>Portfolio</button>
      <button type="button" aria-pressed={view === 'stock'} onClick={() => onChange('stock')}>Stock</button>
    </div>
  );
}

const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
});
const axisDollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const signedDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', signDisplay: 'exceptZero' });

export default function PortfolioChart({ data, label, headingId, currentValue, description, actions, emptyMessage, currentEstimated }) {
  const chartId = useId();
  const plot = useRef(null);
  const [selection, setSelection] = useState(null);
  const point = selection?.data === data ? data[selection.index] : null;
  const value = point?.value ?? currentValue ?? data[data.length - 1]?.value;
  const readout = value == null ? '—' : formatMoney(value);
  const detail = point && !point.isCurrent ? point.detail ?? `${point.label} · ${description}`
    : currentEstimated ? 'Current estimate · some quotes unavailable' : description;

  useEffect(() => {
    const clearOutsidePlot = (event) => {
      if (!plot.current?.contains(event.target)) setSelection(null);
    };
    document.addEventListener('pointerdown', clearOutsidePlot);
    return () => document.removeEventListener('pointerdown', clearOutsidePlot);
  }, []);

  const selectPoint = (state) => {
    const index = state?.activeTooltipIndex;
    setSelection(previous => {
      if (!data[index]) return null;
      return previous?.data === data && previous.index === index ? previous : { data, index };
    });
  };

  const fillId = `portfolio-fill-${chartId}`;
  const strokeId = `portfolio-stroke-${chartId}`;
  const opening = data[0]?.value ?? 0;
  const change = value == null ? 0 : value - opening;
  const { low, high } = data.reduce(({ low, high }, { value }) => ({
    low: Math.min(low, value),
    high: Math.max(high, value),
  }), { low: opening, high: opening });
  const flat = high === low;
  const useDetailedTicks = !flat && compactDollars.format(high) === compactDollars.format(low);
  const zeroOffset = flat ? 0.5 : (high - opening) / (high - low);
  const changeClass = change > 0 ? 'og-up' : change < 0 ? 'og-down' : '';
  const showChange = data.length > 1;

  return (
    <>
      <div className="og-panel-heading">
        <div className="og-portfolio-readout">
          <h2 id={headingId}><span className="og-sr-only">Portfolio value </span>{readout}</h2>
          <p>{detail}</p>
          <span className="og-sr-only" role="status">{point ? `${readout}, ${detail}` : ''}</span>
        </div>
        {actions}
      </div>
      {data.length === 0 ? <p className="og-empty og-empty--chart">{emptyMessage}</p> : (
        <div className="og-chart" data-change={showChange} role="group" aria-label={label}>
          {showChange && (
            <p className="og-chart-change">
              <strong className={changeClass}>
                {signedDollars.format(change)}{opening > 0 && ` (${formatSignedPercent.format(change / opening)})`}
              </strong>
              <span>from range start</span>
            </p>
          )}
          <div className="og-chart-plot" ref={plot} onBlur={() => setSelection(null)}
            onKeyDown={event => { if (event.key === 'Escape') setSelection(null); }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={120}>
              <AreaChart data={data} margin={{ top: 12, right: 4, bottom: 0, left: 0 }} accessibilityLayer
                onMouseEnter={selectPoint} onMouseMove={selectPoint} onMouseDown={selectPoint} onClick={selectPoint}
                onMouseLeave={() => setSelection(null)}>
                <defs>
                  <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset={0} stopColor="var(--og-positive)" stopOpacity={0.25} />
                    <stop offset={zeroOffset} stopColor="var(--og-positive)" stopOpacity={0.04} />
                    <stop offset={zeroOffset} stopColor="var(--og-negative)" stopOpacity={0.04} />
                    <stop offset={1} stopColor="var(--og-negative)" stopOpacity={0.23} />
                  </linearGradient>
                  <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset={0} stopColor="var(--og-positive)" />
                    <stop offset={zeroOffset} stopColor="var(--og-positive)" />
                    <stop offset={zeroOffset} stopColor="var(--og-negative)" />
                    <stop offset={1} stopColor="var(--og-negative)" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--og-line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} minTickGap={26}
                  tick={{ fill: 'var(--og-muted)', fontSize: 11 }} />
                <YAxis orientation="right" width={useDetailedTicks ? 79 : 54} domain={['auto', 'auto']} tickCount={4}
                  tickLine={false} axisLine={false} tick={{ fill: 'var(--og-muted)', fontSize: 11 }}
                  tickFormatter={tick => (useDetailedTicks ? axisDollars : compactDollars).format(tick)} />
                {!flat && <ReferenceLine y={opening} stroke="var(--og-muted)" strokeOpacity={0.45} strokeDasharray="3 4" />}
                <Tooltip content={() => null} isAnimationActive={false}
                  cursor={{ stroke: 'var(--og-muted)', strokeDasharray: '3 4' }} />
                <Area dataKey="value" type="monotone" stroke={flat ? 'var(--og-muted)' : `url(#${strokeId})`} strokeWidth={2.5}
                  baseValue={opening} fill={flat ? 'none' : `url(#${fillId})`} isAnimationActive={false}
                  dot={data.length === 1 ? { r: 3, fill: 'var(--og-muted)', stroke: 'none' } : false}
                  activeDot={point => (
                    <circle cx={point.cx} cy={point.cy} r={4} stroke="var(--og-surface)"
                      fill={point.payload.value > opening ? 'var(--og-positive)' : point.payload.value < opening ? 'var(--og-negative)' : 'var(--og-muted)'} />
                  )} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </>
  );
}
