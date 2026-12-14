import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChartCandlestick, ChartSpline } from 'lucide-react';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { io } from 'socket.io-client';
import axios from '../api/axios';
import AccountSettings from './AccountSettings';
import PortfolioChart, { ChartViewToggle, formatMoney, withCurrentPortfolioValue } from './PortfolioChart';
import PortfolioSummary from './PortfolioSummary';
import MarketMovers from './MarketMovers';
import SmartBar, { PaperOrder, QuoteDayChange, useStockSearch } from './SmartBar';
import TradingViewWidget from './TradingViewWidget';
import TransactionLog from './TransactionLog';
import WorkspaceGreeting from './WorkspaceGreeting';
import { movementTone, quoteDayChange, rangeChange } from '../utils/marketMovement';
import '../styles/dashboard.css';

const pythonExtensions = [python()];
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const snapshotLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function formatPrice(value) {
  return value == null ? '—' : formatMoney(value);
}

function chartPoints(history) {
  return history.map(item => {
    const date = new Date(item.timestamp);
    return { label: dateLabel.format(date), detail: `${snapshotLabel.format(date)} · Trade-time estimate`, value: Number(item.value) };
  });
}

export default function Dashboard({ darkMode, appearance, onAppearanceChange }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const [account, setAccount] = useState(null);
  const [portfolio, setPortfolio] = useState(null);
  const [portfolioStatus, setPortfolioStatus] = useState('Loading holdings…');
  const [history, setHistory] = useState([]);
  const [historyStatus, setHistoryStatus] = useState('Loading portfolio history…');
  const [transactions, setTransactions] = useState([]);
  const [activityStatus, setActivityStatus] = useState('Loading activity…');
  const [stock, setStock] = useState(null);
  const [chart, setChart] = useState('portfolio');
  const [chartType, setChartType] = useState('simple');
  const [order, setOrder] = useState({ type: 'market', shares: '', limit: '' });
  const [orderFeedback, setOrderFeedback] = useState('');
  const [orderError, setOrderError] = useState(false);
  const [isTrading, setIsTrading] = useState(false);
  const tradePending = useRef(false);
  const [isResetting, setIsResetting] = useState(false);
  const resetPending = useRef(false);
  const [tradeVersion, setTradeVersion] = useState(0);
  const [aiInput, setAiInput] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [code, setCode] = useState('');

  useEffect(() => {
    const request = new AbortController();
    const config = { headers: { Authorization: `Bearer ${token}` }, signal: request.signal };
    axios.get('/user-data', config).then(response => setAccount(response.data)).catch(error => {
      if ([401, 422].includes(error.response?.status)) {
        localStorage.removeItem('token');
        navigate('/login', { replace: true });
      } else if (!request.signal.aborted) {
        setAccount({});
      }
    });
    axios.get('/user-portfolio', config).then(response => {
      setPortfolio(current => current ?? response.data);
      setPortfolioStatus('Search for a stock and place a paper buy to add a holding.');
    }).catch(() => {
      if (!request.signal.aborted) setPortfolioStatus('Holdings are temporarily unavailable.');
    });
    return () => request.abort();
  }, [token, navigate]);

  useEffect(() => {
    const request = new AbortController();
    const config = { headers: { Authorization: `Bearer ${token}` }, signal: request.signal };
    axios.get('/portfolio-value-history', config).then(({ data }) => {
      if (request.signal.aborted || resetPending.current) return;
      setHistory(chartPoints(data.portfolio_history));
      setHistoryStatus('Your performance chart will appear as portfolio history is recorded.');
    }).catch(() => {
      if (!request.signal.aborted && !resetPending.current) setHistoryStatus('Portfolio history is temporarily unavailable.');
    });
    axios.get('/user-transactions', config).then(({ data }) => {
      if (request.signal.aborted || resetPending.current) return;
      setTransactions(data.transactions);
      setActivityStatus('');
    }).catch(() => {
      if (!request.signal.aborted && !resetPending.current) setActivityStatus('Recent activity is temporarily unavailable.');
    });
    return () => request.abort();
  }, [token, tradeVersion]);

  useEffect(() => {
    const socket = io(axios.defaults.baseURL);
    socket.on('stock_update', ({ ticker, price }) => {
      setStock(current => current?.symbol === ticker ? { ...current, price } : current);
    });
    return () => socket.disconnect();
  }, []);

  const search = useStockSearch((quote) => {
    setStock(quote);
    setChart('stock');
    setOrderFeedback('');
  });

  const lookUpFromRow = (symbol) => {
    search.lookup(symbol);
    search.field.current?.focus();
  };

  const handleTrade = async (event) => {
    event.preventDefault();
    if (!stock || tradePending.current || resetPending.current) return;
    const side = event.nativeEvent.submitter?.value || 'buy';
    const config = { headers: { Authorization: `Bearer ${token}` } };
    tradePending.current = true;
    setIsTrading(true);
    setOrderFeedback('');
    setOrderError(false);

    try {
      const { data } = await axios.post('/execute-trade', {
        symbol: stock.symbol,
        shares: Number(order.shares),
        tradeType: side,
        orderType: order.type,
        limitPrice: order.type === 'limit' ? Number(order.limit) : null,
      }, config);
      if (!data.success) throw new Error(data.message);
      setPortfolio(data);
      setOrder(current => ({ ...current, shares: '', limit: '' }));
      setOrderFeedback(`${side === 'buy' ? 'Bought' : 'Sold'} ${order.shares} ${stock.symbol} ${Number(order.shares) === 1 ? 'share' : 'shares'}.`);
      setTradeVersion(version => version + 1);
    } catch (error) {
      setOrderError(true);
      setOrderFeedback(error.response?.data?.message || 'We couldn’t confirm the order. Check recent activity before trying again.');
      setTradeVersion(version => version + 1);
    } finally {
      tradePending.current = false;
      setIsTrading(false);
    }
  };

  const resetPortfolio = async () => {
    if (tradePending.current || resetPending.current) throw new Error('Another portfolio action is pending');
    resetPending.current = true;
    setIsResetting(true);
    try {
      const { data } = await axios.post('/reset-paper-portfolio', null, { headers: { Authorization: `Bearer ${token}` } });
      setPortfolio(data);
      setHistory(chartPoints(data.portfolio_history));
      setTransactions([]);
      setPortfolioStatus('Search for a stock and place a paper buy to add a holding.');
      setActivityStatus('');
      setStock(null);
      setChart('portfolio');
      setOrder({ type: 'market', shares: '', limit: '' });
      search.clear();
      setOrderError(false);
      setOrderFeedback('Paper portfolio reset.');
    } finally {
      resetPending.current = false;
      setIsResetting(false);
      setTradeVersion(version => version + 1);
    }
  };

  const handleAiSubmit = async (event) => {
    event.preventDefault();
    if (!aiInput.trim()) return;
    setIsAiLoading(true);
    setAiResponse('');
    try {
      const { data } = await axios.post('/ai-assistant', {
        input: `${aiInput}. Maximum 5 sentences. If asked to introduce yourself, introduce yourself as OroGenie AI.`,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setAiResponse(data.response);
    } catch {
      setAiResponse('The assistant is temporarily unavailable. Try again later.');
    } finally {
      setIsAiLoading(false);
    }
  };

  const positions = portfolio?.portfolio || [];
  const selectedHolding = positions.find(item => item.symbol === stock?.symbol);
  const canTrade = Boolean(stock) && !search.pending && !isTrading && !isResetting;
  const showFirstTradePrompt = portfolio && !stock && positions.length === 0 && activityStatus === '' && transactions.length === 0;
  const portfolioValue = portfolio?.portfolio_value ?? account?.portfolio_value;
  const chartHistory = useMemo(() => withCurrentPortfolioValue(history, portfolioValue), [history, portfolioValue]);
  const portfolioMove = rangeChange(chartHistory);
  const stockMove = quoteDayChange(stock);
  const movement = chart === 'stock' ? stockMove : portfolioMove;

  return (
    <div className={`og-workspace ${darkMode ? 'og-workspace--dark' : ''}`}>
      <AccountSettings appearance={appearance} onAppearanceChange={onAppearanceChange} onReset={resetPortfolio}
        onLogOut={() => { localStorage.removeItem('token'); navigate('/login'); }} resetting={isResetting} trading={isTrading} />

      <main className="og-frame og-workspace-main">
        <WorkspaceGreeting name={account?.first_name || undefined} pending={!account}
          prompt={showFirstTradePrompt ? 'Find a stock in the smart bar.' : undefined} />

        <div className="og-workspace-content">
          <div className="og-workspace-grid og-workspace-tray" data-performance={movementTone(movement)}>
            <section className="og-panel og-portfolio-panel" aria-labelledby="account-chart-title">
              {chart === 'stock' && stock ? (
                <>
                  <div className="og-panel-heading">
                    <div>
                      <h2 id="account-chart-title">{stock.symbol}</h2>
                      <p>{formatMoney(stock.price)}</p>
                    </div>
                    <div className="og-chart-actions">
                      <ChartViewToggle view={chart} onChange={setChart} />
                      <button className="og-control" type="button"
                        aria-label={chartType === 'simple' ? 'Switch to candlestick chart' : 'Switch to line chart'}
                        onClick={() => setChartType(type => type === 'simple' ? 'advanced' : 'simple')}>
                        {chartType === 'simple' ? <ChartCandlestick size={17} aria-hidden="true" /> : <ChartSpline size={17} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <div className="og-stock-chart"><TradingViewWidget symbol={stock.symbol} darkMode={darkMode} chartType={chartType} /></div>
                </>
              ) : (
                <PortfolioChart data={chartHistory} label="Historical paper portfolio value" headingId="account-chart-title"
                  currentValue={portfolioValue} description="Current paper portfolio value" emptyMessage={historyStatus}
                  currentEstimated={positions.some(item => item.quote_is_estimated)}
                  actions={stock && <div className="og-chart-actions"><ChartViewToggle view={chart} onChange={setChart} /></div>} />
              )}
            </section>

            <section className="og-panel og-quote-panel" data-performance={movementTone(stockMove)} aria-labelledby="account-quote-title">
              <div className="og-panel-heading"><h2 id="account-quote-title">Stock information</h2></div>
              {stock ? (
                <div className="og-quote-details">
                  <p>{stock.name || stock.symbol}</p>
                  <strong>{formatMoney(stock.price)}</strong>
                  <dl className="og-quote-data">
                    <div><dt>Symbol</dt><dd>{stock.symbol}</dd></div>
                    <div><dt>Shares held</dt><dd>{selectedHolding?.quantity || 0}</dd></div>
                    <QuoteDayChange change={stockMove} />
                  </dl>
                </div>
              ) : <p className="og-empty">Search for a stock in the smart bar to see its latest quote here.</p>}
            </section>

            <section className="og-panel og-holdings-panel" data-performance={movementTone(portfolioMove)} aria-labelledby="account-holdings-title">
              <div className="og-panel-heading"><h2 id="account-holdings-title">Holdings</h2></div>
              <PortfolioSummary value={portfolioValue} cash={portfolio?.uninvested_cash}
                investedLabel="Holdings value" investedValue={portfolio?.holdings_value} />
              {positions.length ? (
                <div className="og-table-wrap">
                  <table className="og-table" aria-label="Paper holdings">
                    <thead><tr><th scope="col">Stock</th><th scope="col">Shares</th><th scope="col">Price</th><th scope="col">Value</th><th scope="col">Gain / loss</th></tr></thead>
                    <tbody>
                      {positions.map(item => {
                        const gain = (item.current_price - item.purchase_price) * item.quantity;
                        return (
                          <tr key={item.symbol}>
                            <td><button className="og-symbol" onClick={() => lookUpFromRow(item.symbol)}>{item.symbol}</button></td>
                            <td>{item.quantity}</td>
                            <td title={item.quote_is_estimated ? 'Quote unavailable. Using average purchase price.' : undefined}>
                              {item.quote_is_estimated && '≈'}{formatPrice(item.current_price)}
                            </td>
                            <td>{item.quote_is_estimated && '≈'}{formatMoney(item.current_price * item.quantity)}</td>
                            <td className={gain > 0 ? 'og-up' : gain < 0 ? 'og-down' : undefined}>
                              {item.quote_is_estimated ? '—' : `${gain > 0 ? '+' : ''}${formatMoney(gain)}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <p className="og-empty">{portfolioStatus}</p>}
            </section>
            <TransactionLog transactions={transactions} status={activityStatus} />
          </div>

          <MarketMovers onSelect={lookUpFromRow} />

          <div className="og-workspace-grid og-market-grid">
            <section className="og-panel" aria-labelledby="assistant-title">
              <div className="og-panel-heading"><h2 id="assistant-title">OroGenie AI</h2></div>
              <form className="og-assistant-form" onSubmit={handleAiSubmit}>
                <input aria-label="Question for OroGenie AI" placeholder="Ask OroGenie" value={aiInput}
                  onChange={event => setAiInput(event.target.value)} required disabled={isAiLoading} />
                <button className="og-button og-button--gold" type="submit" disabled={isAiLoading}>Ask</button>
              </form>
              {(aiResponse || isAiLoading) && <p className="og-empty" role="status">{isAiLoading ? 'Getting a response…' : aiResponse}</p>}
            </section>
            <details className="og-panel og-code">
              <summary>Algorithmic trading <span>Coming soon</span></summary>
              <CodeMirror value={code} height="150px" extensions={pythonExtensions} theme={darkMode ? oneDark : 'light'}
                onChange={setCode} placeholder="Write your Python code here…" />
            </details>
          </div>
        </div>
      </main>

      <SmartBar search={search} movement={movement} quote={stock ? <><strong>{stock.symbol}</strong><span>{formatPrice(stock.price)}</span></> : <strong>Paper trading</strong>}
        feedback={isTrading ? 'Submitting paper order…' : orderFeedback} error={orderError}>
        <PaperOrder order={order} onChange={setOrder} onSubmit={handleTrade} disabled={!canTrade} />
      </SmartBar>
    </div>
  );
}
