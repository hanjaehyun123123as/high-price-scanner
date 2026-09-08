export const toNumber = value => Number(String(value ?? '').replace(/[^0-9.-]/g, '')) || 0;

export function tradingDate(value) {
  const match = String(value ?? '').match(/^(\d{4})[-./]?(\d{2})[-./]?(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
}

export function reconcileDailyQuote(stock, prices) {
  const rows = (Array.isArray(prices) ? prices : [])
    .map((price, index) => ({ ...price, _date: tradingDate(price.localTradedAt), _index: index }))
    .filter(price => price._date && toNumber(price.closePrice) > 0)
    .sort((a, b) => b._date.localeCompare(a._date) || a._index - b._index);

  const latest = rows[0];
  const latestDate = latest?._date || tradingDate(stock.tradedAt);
  const previous = rows.find(price => price._date < latestDate) || rows[1];
  const listPrice = toNumber(stock.price);
  const price = toNumber(latest?.closePrice) || listPrice;
  const previousClose = toNumber(previous?.closePrice);
  const change = previousClose ? price - previousClose : toNumber(stock.change);
  const changeRate = previousClose ? (change / previousClose) * 100 : toNumber(stock.changeRate);
  const marketCap = stock.marketCap && listPrice && price !== listPrice
    ? Math.round(stock.marketCap * price / listPrice)
    : stock.marketCap;

  return {
    ...stock,
    price,
    change,
    changeRate,
    marketCap,
    tradedAt: latest?.localTradedAt || stock.tradedAt || null,
    todayVolume: toNumber(latest?.accumulatedTradingVolume) || stock.volume,
    volume: toNumber(previous?.accumulatedTradingVolume),
    volumeDate: previous?.localTradedAt || null,
    daily: rows.slice(0, 30).map(row => ({
      date: row.localTradedAt,
      open: toNumber(row.openPrice),
      high: toNumber(row.highPrice),
      low: toNumber(row.lowPrice),
      close: toNumber(row.closePrice),
      volume: toNumber(row.accumulatedTradingVolume)
    }))
  };
}

export function dominantMarketDate(stocks) {
  const counts = new Map();
  for (const stock of stocks) {
    const date = tradingDate(stock.tradedAt);
    if (date) counts.set(date, (counts.get(date) || 0) + 1);
  }
  const [marketDate = '', marketDateStockCount = 0] = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] || [];
  return { marketDate, marketDateStockCount };
}
