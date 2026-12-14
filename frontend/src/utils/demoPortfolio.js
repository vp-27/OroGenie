export const demoStocks = [
  { symbol: 'AAPL', name: 'Apple', price: 18942 },
  { symbol: 'NVDA', name: 'NVIDIA', price: 12465 },
  { symbol: 'MSFT', name: 'Microsoft', price: 41218 },
  { symbol: 'AMZN', name: 'Amazon', price: 18355 },
];

export const initialBook = {
  cash: 1842500,
  positions: { AAPL: 120, NVDA: 400, MSFT: 90 },
  transactions: [
    { timestamp: '2025-01-28T17:00:00Z', transaction_type: 'buy', symbol: 'NVDA', quantity: 40, price: 119.30 },
    { timestamp: '2025-01-24T17:00:00Z', transaction_type: 'buy', symbol: 'AAPL', quantity: 20, price: 185.12 },
    { timestamp: '2025-01-20T17:00:00Z', transaction_type: 'sell', symbol: 'MSFT', quantity: 10, price: 409.27 },
  ],
  feedback: '',
  hasError: false,
};

const demoTotal = initialBook.cash + demoStocks.reduce(
  (total, stock) => total + stock.price * (initialBook.positions[stock.symbol] || 0), 0,
);

const monthlyValues = [
  121030, 121470, 120840, 121250, 121960, 121730, 122790, 122490, 122530, 121980,
  122400, 123170, 122870, 123050, 124370, 124990, 124310, 124550, 124090, 125560,
  125810, 125230, 125630, 126510, 125970, 126300, 127740, 127130, 127620, demoTotal / 100,
];

export const demoHistory = monthlyValues.map((value, index) => ({
  label: `Jan ${index + 2}`,
  value,
}));

export function tradeDemo(book, stock, side, order, timestamp) {
  const shares = Number(order.shares);
  const limit = Number(order.limit);
  const price = stock.price / 100;
  const total = stock.price * shares;
  const owned = book.positions[stock.symbol] || 0;
  const buying = side === 'buy';
  let error = '';

  if (!Number.isSafeInteger(shares) || shares < 1) {
    error = 'Enter a positive whole number of shares.';
  } else if (order.type === 'limit' && (!Number.isFinite(limit) || limit <= 0)) {
    error = 'Enter a valid limit price.';
  } else if (order.type === 'limit' && (buying ? price > limit : price < limit)) {
    error = buying ? 'Order didn’t fill. The price is above your buy limit.' : 'Order didn’t fill. The price is below your sell limit.';
  } else if (buying && total > book.cash) {
    error = 'You don’t have enough buying power for this order.';
  } else if (!buying && shares > owned) {
    error = `You have ${owned} ${stock.symbol} shares available to sell.`;
  }

  if (error) return { ...book, feedback: error, hasError: true };

  return {
    cash: book.cash + (buying ? -total : total),
    positions: { ...book.positions, [stock.symbol]: owned + (buying ? shares : -shares) },
    transactions: [{
      timestamp,
      transaction_type: side,
      symbol: stock.symbol,
      quantity: shares,
      price,
    }, ...book.transactions],
    feedback: `${buying ? 'Bought' : 'Sold'} ${shares} ${stock.symbol} ${shares === 1 ? 'share' : 'shares'}.`,
    hasError: false,
  };
}
