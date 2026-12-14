import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import PortfolioChart, { ChartViewToggle, formatMoney, withCurrentPortfolioValue } from './PortfolioChart';
import PortfolioSummary from './PortfolioSummary';
import MarketMovers from './MarketMovers';
import SmartBar, { fetchStockQuote, PaperOrder, QuoteDayChange, useStockSearch } from './SmartBar';
import TradingViewWidget from './TradingViewWidget';
import TransactionLog from './TransactionLog';
import WorkspaceGreeting from './WorkspaceGreeting';
import { demoHistory, demoStocks, initialBook, tradeDemo } from '../utils/demoPortfolio';
import { movementTone, quoteDayChange, rangeChange } from '../utils/marketMovement';
import '../styles/dashboard.css';

const samples = Object.fromEntries(demoStocks.map(stock => [stock.symbol, stock]));
const weekHistory = demoHistory.slice(-7);

function toCents({ price, previousClose }) {
  return { price: Math.round(price * 100), previousClose: previousClose == null ? null : previousClose * 100 };
}

export default function Demo({ darkMode }) {
  const [book, setBook] = useState(initialBook);
  const [range, setRange] = useState('1M');
  const [chart, setChart] = useState('portfolio');
  const [markets, setMarkets] = useState({});
  const [symbol, setSymbol] = useState(demoStocks[0].symbol);
  const [order, setOrder] = useState({ type: 'market', shares: '1', limit: '' });
  const quotes = { ...samples, ...markets };
  const stock = quotes[symbol];
  const marketSymbol = stock.market ? stock.symbol : '';
  const positions = Object.keys(book.positions).filter(ticker => book.positions[ticker] > 0).map(ticker => quotes[ticker]);
  const holdingsValue = positions.reduce((total, item) => total + item.price * book.positions[item.symbol], 0);
  const portfolioValue = (book.cash + holdingsValue) / 100;
  const history = range === '1W' ? weekHistory : demoHistory;
  const chartHistory = useMemo(() => withCurrentPortfolioValue(history, portfolioValue), [history, portfolioValue]);
  const portfolioMove = rangeChange(chartHistory);
  const stockMove = quoteDayChange(stock);
  const movement = chart === 'stock' ? stockMove : portfolioMove;

  const search = useStockSearch((quote) => {
    const sample = samples[quote.symbol];
    setMarkets(previous => ({ ...previous, [quote.symbol]: {
      ...quote, ...toCents(quote), name: quote.name || sample?.name || quote.symbol, market: true,
    } }));
    setSymbol(quote.symbol);
    setChart('stock');
    setBook(previous => ({ ...previous, feedback: '', hasError: false }));
  });

  useEffect(() => {
    if (!marketSymbol) return undefined;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const quote = await fetchStockQuote(marketSymbol, controller.signal);
        if (controller.signal.aborted) return;
        setMarkets(previous => ({ ...previous, [marketSymbol]: { ...previous[marketSymbol], ...toCents(quote) } }));
      } catch {
        // Keep the last available quote if a background refresh fails.
      }
    }, 60000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [marketSymbol]);

  const selectPosition = (ticker) => {
    search.clear();
    setSymbol(ticker);
    setChart('stock');
    setBook(previous => ({ ...previous, feedback: '', hasError: false }));
  };

  const handleTrade = (event) => {
    event.preventDefault();
    const side = event.nativeEvent.submitter?.value || 'buy';
    const timestamp = new Date().toISOString();
    setBook(previous => tradeDemo(previous, stock, side, order, timestamp));
  };

  return (
    <div className={`og-workspace og-workspace--demo ${darkMode ? 'og-workspace--dark' : ''}`}>
      <main className="og-frame og-workspace-main">
        <WorkspaceGreeting prompt="Find a stock in the smart bar." />

        <div className="og-workspace-content">
          <div className="og-workspace-grid og-workspace-tray" data-performance={movementTone(movement)}>
            <section className="og-panel og-portfolio-panel" aria-labelledby="demo-chart-title">
              {chart === 'stock' ? (
                <>
                  <div className="og-panel-heading">
                    <div>
                      <h2 id="demo-chart-title">{stock.symbol} · {stock.name}</h2>
                      <p>Market chart</p>
                    </div>
                    <ChartViewToggle view={chart} onChange={setChart} />
                  </div>
                  <div className="og-stock-chart"><TradingViewWidget symbol={stock.symbol} darkMode={darkMode} chartType="simple" /></div>
                </>
              ) : (
                <PortfolioChart data={chartHistory} headingId="demo-chart-title" currentValue={portfolioValue}
                  description="Sample history · January 2025"
                  label={range === '1W' ? 'Sample portfolio performance over one week' : 'Sample portfolio performance over one month'}
                  actions={(
                    <div className="og-chart-actions">
                      <div className="og-segment" role="group" aria-label="Chart time range">
                        {['1W', '1M'].map(period => (
                          <button type="button" key={period} aria-label={period === '1W' ? '1 week' : '1 month'}
                            aria-pressed={range === period} onClick={() => setRange(period)}>{period}</button>
                        ))}
                      </div>
                      <ChartViewToggle view={chart} onChange={setChart} />
                    </div>
                  )} />
              )}
            </section>

            <section className="og-panel og-quote-panel" data-performance={movementTone(stockMove)} aria-labelledby="demo-quote-title">
              <div className="og-panel-heading">
                <h2 id="demo-quote-title">Stock information</h2>
              </div>
              <div className="og-quote-details">
                <p>{stock.name} <span className="og-quote-source">{stock.market ? 'Market quote' : 'Sample price'}</span></p>
                <strong>{formatMoney(stock.price / 100)}</strong>
                <dl className="og-quote-data">
                  <div><dt>Symbol</dt><dd>{stock.symbol}</dd></div>
                  <div><dt>Shares held</dt><dd>{book.positions[stock.symbol] || 0}</dd></div>
                  <QuoteDayChange change={stockMove} />
                </dl>
                <label className="og-sample-stocks">Try a sample stock
                  <select aria-label="Sample stock" value={samples[stock.symbol] ? stock.symbol : ''}
                    onChange={event => selectPosition(event.target.value)}>
                    <option value="" disabled>Choose a stock</option>
                    {demoStocks.map(item => <option value={item.symbol} key={item.symbol}>{item.symbol} · {item.name}</option>)}
                  </select>
                </label>
              </div>
            </section>

            <section className="og-panel og-holdings-panel" data-performance={movementTone(portfolioMove)} aria-labelledby="demo-holdings-title">
              <div className="og-panel-heading"><h2 id="demo-holdings-title">Holdings</h2></div>
              <PortfolioSummary value={portfolioValue} cash={book.cash / 100}
                investedLabel="Holdings value" investedValue={holdingsValue / 100} />
              {positions.length ? (
                <div className="og-table-wrap">
                  <table className="og-table" aria-label="Demo holdings">
                    <thead><tr><th scope="col">Stock</th><th scope="col">Shares</th><th scope="col">Price</th><th scope="col">Value</th></tr></thead>
                    <tbody>
                      {positions.map(item => (
                        <tr key={item.symbol}>
                          <td><button className="og-symbol" onClick={() => selectPosition(item.symbol)}>{item.symbol}<span>{item.name}</span></button></td>
                          <td>{book.positions[item.symbol]}</td>
                          <td>{formatMoney(item.price / 100)}</td>
                          <td>{formatMoney(item.price * book.positions[item.symbol] / 100)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="og-empty">Your practice holdings will appear here after your first buy.</p>}
            </section>
            <TransactionLog transactions={book.transactions.slice(0, 6)} />
          </div>

          <MarketMovers onSelect={ticker => { search.lookup(ticker); search.field.current?.focus(); }} />

          <div className="og-demo-footer">
            <p>Start your own paper portfolio and keep a record of your trades.</p>
            <Link to="/register" className="og-text-link">Create an account <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
      </main>
      <SmartBar search={search} movement={movement} quote={<><strong>{stock.symbol}</strong><span>{formatMoney(stock.price / 100)}</span><small>{stock.market ? 'Market quote' : 'Sample price'}</small></>}
        feedback={book.feedback} error={book.hasError}>
        <PaperOrder demo order={order} onChange={setOrder} onSubmit={handleTrade} disabled={search.pending} />
      </SmartBar>
    </div>
  );
}
