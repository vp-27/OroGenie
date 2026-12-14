import React from 'react';
import { formatMoney } from './PortfolioChart';

export default function PortfolioSummary({ value, cash, investedLabel, investedValue }) {
  return (
    <dl className="og-summary" aria-label="Portfolio balances">
      <div><dt>Portfolio value</dt><dd>{value == null ? '—' : formatMoney(value)}</dd></div>
      <div><dt>Buying power</dt><dd>{cash == null ? '—' : formatMoney(cash)}</dd></div>
      <div><dt>{investedLabel}</dt><dd>{investedValue == null ? '—' : formatMoney(investedValue)}</dd></div>
    </dl>
  );
}
