import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import axios from '../api/axios';
import { formatSignedPercent, movementTone } from '../utils/marketMovement';

const validSymbol = /^[A-Z0-9][A-Z0-9.-]{0,14}$/;

export async function fetchStockQuote(symbol, signal) {
  const { data } = await axios.post('/get-stock-price', { ticker: symbol }, { signal });
  const price = Number(data.price);
  if (!Number.isFinite(price) || price <= 0) throw new Error('Missing quote');
  const previousClose = Number(data.previous_close);
  return { price, previousClose: Number.isFinite(previousClose) && previousClose > 0 ? previousClose : null };
}

export function QuoteDayChange({ change }) {
  if (change == null) return null;
  return (
    <div title="Compared with the prior regular-session close">
      <dt>Day change</dt>
      <dd className={`og-${movementTone(change)}`}>{formatSignedPercent.format(change)}</dd>
    </div>
  );
}

export function useStockSearch(onQuote) {
  const [tickers, setTickers] = useState([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState(false);
  const lastRequest = useRef(null);
  const field = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    axios.get('/fetch-tickers', { signal: controller.signal }).then(({ data }) => {
      setTickers(Object.values(data).map(item => ({ symbol: item.ticker, name: item.title })));
    }).catch(() => {
      // Ticker lookups still work when the suggestion list is unavailable.
    });
    return () => {
      controller.abort();
      lastRequest.current?.abort();
    };
  }, []);

  const normalized = query.trim().toUpperCase();
  const suggestions = open && normalized.length > 1 ? tickers.filter(item =>
    item.symbol.includes(normalized) || item.name.toUpperCase().includes(normalized),
  ).slice(0, 6) : [];

  const lookup = async (symbol) => {
    setOpen(false);
    lastRequest.current?.abort();
    if (!validSymbol.test(symbol)) {
      setStatus('Enter a ticker or pick a company from the suggestions.');
      setPending(false);
      return;
    }

    const controller = new AbortController();
    lastRequest.current = controller;
    setQuery(symbol);
    setStatus('');
    setPending(true);

    try {
      const quote = await fetchStockQuote(symbol, controller.signal);
      const name = tickers.find(item => item.symbol === symbol)?.name;
      onQuote({ symbol, name, ...quote });
    } catch {
      if (!controller.signal.aborted) setStatus(`Market quote unavailable for ${symbol}. Check the ticker or try again.`);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  };

  return {
    query, status, pending, suggestions, field, lookup,
    change(value) { setQuery(value); setOpen(true); setStatus(''); },
    clear() {
      lastRequest.current?.abort();
      setQuery('');
      setOpen(false);
      setStatus('');
      setPending(false);
    },
    close() { setOpen(false); },
    submit(event) {
      event.preventDefault();
      const match = tickers.find(item => item.symbol === normalized || item.name.toUpperCase() === normalized)
        || (suggestions.length === 1 ? suggestions[0] : null);
      lookup(match?.symbol || normalized);
    },
  };
}

export function StockSearch({ search }) {
  return (
    <form className="og-stock-search" role="search" aria-label="Look up a stock" onSubmit={search.submit}
      onKeyDown={event => { if (event.key === 'Escape') search.close(); }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) search.close(); }}>
      <input ref={search.field} aria-label="Company name or ticker" type="search" placeholder="Search stocks"
        value={search.query} onChange={event => search.change(event.target.value)} />
      <button className="og-control" aria-label="Search for stock" type="submit"><Search size={18} aria-hidden="true" /></button>
      {search.suggestions.length > 0 && (
        <ul className="og-suggestions" aria-label="Matching stocks">
          {search.suggestions.map(item => (
            <li key={item.symbol}><button type="button" onClick={() => search.lookup(item.symbol)}><strong>{item.symbol}</strong> {item.name}</button></li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function PaperOrder({ demo = false, order, onChange, onSubmit, disabled }) {
  return (
    <form className="og-dock-order" aria-label={demo ? 'Demo paper order' : 'Paper order'} onSubmit={onSubmit}>
      <select aria-label="Order type" value={order.type} onChange={event => onChange({ ...order, type: event.target.value })} disabled={disabled}>
        <option value="market">Market</option>
        <option value="limit">Limit</option>
      </select>
      <input aria-label="Shares" placeholder="Shares" type="number" min="1" step="1" value={order.shares} required
        disabled={disabled} onChange={event => onChange({ ...order, shares: event.target.value })} />
      {order.type === 'limit' && (
        <input aria-label="Limit price" placeholder="Limit price" type="number" min="0.01" step="any" value={order.limit} required
          disabled={disabled} onChange={event => onChange({ ...order, limit: event.target.value })} />
      )}
      <div className="og-dock-order-actions">
        <button type="submit" className="og-button og-button--gold" aria-label="Paper buy" value="buy" disabled={disabled}>{demo ? 'Paper buy' : 'Buy'}</button>
        <button type="submit" className="og-control" aria-label="Paper sell" value="sell" disabled={disabled}>{demo ? 'Paper sell' : 'Sell'}</button>
      </div>
    </form>
  );
}

export default function SmartBar({ search, quote, movement, feedback, error, children }) {
  const bar = useRef(null);
  const spacer = useRef(null);

  useEffect(() => {
    const dock = bar.current;
    const space = spacer.current;
    const observer = new ResizeObserver(() => {
      space.style.height = `${dock.offsetHeight}px`;
    });
    observer.observe(dock);
    return () => observer.disconnect();
  }, []);

  const message = search.pending ? `Finding ${search.query}…` : search.status || feedback;
  return (
    <>
      <div className="og-smart-spacer" ref={spacer} aria-hidden="true" />
      <section className="og-smart-bar" ref={bar} data-performance={movementTone(movement)} aria-label="Trading smart bar">
        <div className="og-frame">
          <div className="og-smart-grid">
            <div className="og-smart-quote">{quote}</div>
            <StockSearch search={search} />
            {children}
          </div>
          <p role="status" className={`og-smart-message ${search.status || error ? 'og-down' : 'og-up'}`}>{message}</p>
        </div>
      </section>
    </>
  );
}
