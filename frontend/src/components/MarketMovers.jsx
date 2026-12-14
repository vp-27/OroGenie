import React, { useEffect, useState } from 'react';
import axios from '../api/axios';
import { formatMoney } from './PortfolioChart';
import { formatSignedPercent, movementTone } from '../utils/marketMovement';

const rankings = [
  { path: '/top-gainers', title: 'Top gainers' },
  { path: '/top-losers', title: 'Top losers' },
];
const formatLowPrice = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 4,
});

function parseNumber(value) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
}

export default function MarketMovers({ onSelect }) {
  const [markets, setMarkets] = useState({});

  useEffect(() => {
    const controller = new AbortController();

    for (const { path } of rankings) {
      axios.get(path, { signal: controller.signal }).then(({ data }) => {
        const stocks = data.data
          .filter(item => item.ticker?.disSymbol && item.values)
          .map(({ ticker, values }) => ({
            symbol: ticker.disSymbol,
            price: parseNumber(values.price),
            change: parseNumber(values.changeRatio),
          }));
        setMarkets(previous => ({ ...previous, [path]: { stocks } }));
      }).catch(() => {
        if (!controller.signal.aborted) {
          setMarkets(previous => ({ ...previous, [path]: { stocks: [], unavailable: true } }));
        }
      });
    }

    return () => controller.abort();
  }, []);

  return (
    <div className="og-movers">
      {rankings.map(({ path, title }) => {
        const data = markets[path];
        return (
          <section className="og-panel" aria-label={title} key={path}>
            <div className="og-panel-heading"><h2>{title}</h2></div>
            {data?.stocks.length ? (
              <ul className="og-movers-strip" tabIndex={0} aria-label={`${title} list`}>
                {data.stocks.map((stock, index) => {
                  const tone = movementTone(stock.change);
                  return (
                    <li key={`${stock.symbol}-${index}`}>
                      <button type="button" className="og-mover-tile" data-performance={tone} onClick={() => onSelect(stock.symbol)}>
                        <strong>{stock.symbol}</strong>
                        <span>{stock.price == null ? '—' : stock.price < 1 ? formatLowPrice.format(stock.price) : formatMoney(stock.price)}</span>
                        <span className={`og-${tone}`}>{stock.change == null ? '—' : formatSignedPercent.format(stock.change)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="og-empty">
                {!data ? 'Loading market movers…' : data.unavailable ? 'Market movers are temporarily unavailable.' : 'No market movers are available right now.'}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
