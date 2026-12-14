import React from 'react';
import { formatMoney } from './PortfolioChart';

export default function TransactionLog({ transactions, status }) {
  return (
    <section className="og-panel og-activity-panel" aria-labelledby="activity-title">
      <div className="og-panel-heading"><h2 id="activity-title">Recent activity</h2></div>
      {transactions.length ? (
        <div className="og-table-wrap">
          <table className="og-table" aria-label="Paper trades">
            <thead><tr><th scope="col">Date</th><th scope="col">Side</th><th scope="col">Symbol</th><th scope="col">Shares</th><th scope="col">Price</th></tr></thead>
            <tbody>
              {transactions.map((trade, index) => (
                <tr key={`${trade.timestamp}-${index}`}>
                  <td>{new Date(trade.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                  <td className={trade.transaction_type === 'buy' ? 'og-up' : 'og-down'}>{trade.transaction_type === 'buy' ? 'Buy' : 'Sell'}</td>
                  <td>{trade.symbol}</td>
                  <td>{trade.quantity}</td>
                  <td>{formatMoney(trade.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="og-empty">{status || 'Your paper trades will appear here.'}</p>}
    </section>
  );
}
