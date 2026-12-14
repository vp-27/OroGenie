export const formatSignedPercent = new Intl.NumberFormat('en-US', {
  style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 2,
});

export function movementTone(change) {
  return change > 0 ? 'up' : change < 0 ? 'down' : 'neutral';
}

export function rangeChange(history) {
  return history.length > 1 ? history[history.length - 1].value - history[0].value : 0;
}

export function quoteDayChange(quote) {
  if (!quote?.previousClose) return null;
  const change = (quote.price - quote.previousClose) / quote.previousClose;
  return Number.isFinite(change) ? change : null;
}
