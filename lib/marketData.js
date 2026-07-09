// ============================================================
// TradeX Market Data — Real NSE prices via Yahoo Finance API
// Falls back to base prices if API unavailable
// ============================================================

// ✅ Updated with REAL NSE prices (July 2026)
const BASE_STOCKS = {
  RELIANCE:   { symbol: 'RELIANCE',   name: 'Reliance Industries',              basePrice: 1304,   change: 3.00,    changePct: 0.23,  open: 1312,   high: 1312,   low: 1302,    prevClose: 1301,   volume: '78.4L',  marketCap: '₹17.6T', pe: 28.4,  week52High: 1611.8,  week52Low: 1253.2,  sector: 'Energy',        exchange: 'NSE' },
  TCS:        { symbol: 'TCS',        name: 'Tata Consultancy Services',         basePrice: 2093.5, change: -4.40,   changePct: -0.21, open: 2100,   high: 2116.6, low: 2085,    prevClose: 2097.9, volume: '40.3L',  marketCap: '₹7.6T',  pe: 32.1,  week52High: 3427,    week52Low: 1976.8,  sector: 'IT',            exchange: 'NSE' },
  INFY:       { symbol: 'INFY',       name: 'Infosys',                           basePrice: 1620,   change: 12.50,   changePct: 0.78,  open: 1610,   high: 1628,   low: 1605,    prevClose: 1607.5, volume: '55.2L',  marketCap: '₹6.7T',  pe: 25.8,  week52High: 1975,    week52Low: 1358,    sector: 'IT',            exchange: 'NSE' },
  HDFCBANK:   { symbol: 'HDFCBANK',   name: 'HDFC Bank',                         basePrice: 1850,   change: 18.40,   changePct: 1.00,  open: 1835,   high: 1858,   low: 1830,    prevClose: 1831.6, volume: '90.1L',  marketCap: '₹14.1T', pe: 18.9,  week52High: 1880,    week52Low: 1363.5,  sector: 'Banking',       exchange: 'NSE' },
  ICICIBANK:  { symbol: 'ICICIBANK',  name: 'ICICI Bank',                        basePrice: 1411.4, change: 23.80,   changePct: 1.72,  open: 1414,   high: 1420,   low: 1405.9,  prevClose: 1387.6, volume: '1.3Cr',  marketCap: '₹9.9T',  pe: 17.2,  week52High: 1500,    week52Low: 1187.6,  sector: 'Banking',       exchange: 'NSE' },
  WIPRO:      { symbol: 'WIPRO',      name: 'Wipro',                             basePrice: 176.08, change: 0.60,    changePct: 0.34,  open: 176.2,  high: 178.14, low: 174.59,  prevClose: 175.48, volume: '3.0Cr',  marketCap: '₹1.8T',  pe: 22.4,  week52High: 273.1,   week52Low: 169,     sector: 'IT',            exchange: 'NSE' },
  SBIN:       { symbol: 'SBIN',       name: 'State Bank of India',               basePrice: 1040,   change: 3.90,    changePct: 0.38,  open: 1055,   high: 1057,   low: 1034.5,  prevClose: 1036.1, volume: '1.0Cr',  marketCap: '₹9.3T',  pe: 10.5,  week52High: 1234.7,  week52Low: 786.55,  sector: 'Banking',       exchange: 'NSE' },
  TATASTEEL:  { symbol: 'TATASTEEL',  name: 'Tata Steel',                        basePrice: 160,    change: -2.50,   changePct: -1.54, open: 162.5,  high: 163,    low: 159,     prevClose: 162.5,  volume: '2.1Cr',  marketCap: '₹2.0T',  pe: 8.2,   week52High: 185,     week52Low: 120,     sector: 'Metals',        exchange: 'NSE' },
  ZOMATO:     { symbol: 'ZOMATO',     name: 'Zomato',                            basePrice: 247,    change: 4.20,    changePct: 1.73,  open: 244,    high: 249.5,  low: 243.5,   prevClose: 242.8,  volume: '2.5Cr',  marketCap: '₹2.2T',  pe: 145.2, week52High: 320,     week52Low: 182,     sector: 'Consumer',      exchange: 'NSE' },
  BAJFINANCE: { symbol: 'BAJFINANCE', name: 'Bajaj Finance',                     basePrice: 9500,   change: -120,    changePct: -1.25, open: 9620,   high: 9650,   low: 9480,    prevClose: 9620,   volume: '12.5L',  marketCap: '₹5.9T',  pe: 35.8,  week52High: 9900,    week52Low: 6250,    sector: 'Finance',       exchange: 'NSE' },
  ONGC:       { symbol: 'ONGC',       name: 'ONGC',                              basePrice: 237.84, change: 3.79,    changePct: 1.62,  open: 237.2,  high: 239.7,  low: 236.33,  prevClose: 234.05, volume: '1.1Cr',  marketCap: '₹2.9T',  pe: 7.2,   week52High: 307.5,   week52Low: 227.65,  sector: 'Energy',        exchange: 'NSE' },
  COALINDIA:  { symbol: 'COALINDIA',  name: 'Coal India',                        basePrice: 438.7,  change: -6.15,   changePct: -1.38, open: 441.95, high: 445.45, low: 437.8,   prevClose: 444.85, volume: '42.8L',  marketCap: '₹2.7T',  pe: 6.8,   week52High: 491.25,  week52Low: 368.65,  sector: 'Mining',        exchange: 'NSE' },
  HINDALCO:   { symbol: 'HINDALCO',   name: 'Hindalco Industries',               basePrice: 953.2,  change: -10.60,  changePct: -1.10, open: 965,    high: 978.9,  low: 951.05,  prevClose: 963.8,  volume: '33.5L',  marketCap: '₹2.1T',  pe: 14.3,  week52High: 1176,    week52Low: 657.5,   sector: 'Metals',        exchange: 'NSE' },
  NTPC:       { symbol: 'NTPC',       name: 'NTPC',                              basePrice: 356.45, change: 0.35,    changePct: 0.10,  open: 358.25, high: 360.15, low: 355.45,  prevClose: 356.1,  volume: '65.9L',  marketCap: '₹3.4T',  pe: 15.4,  week52High: 414.4,   week52Low: 315.55,  sector: 'Power',         exchange: 'NSE' },
  ADANIPORTS: { symbol: 'ADANIPORTS', name: 'Adani Ports',                       basePrice: 1380,   change: 22.50,   changePct: 1.66,  open: 1360,   high: 1385,   low: 1355,    prevClose: 1357.5, volume: '45.2L',  marketCap: '₹2.9T',  pe: 22.1,  week52High: 1608,    week52Low: 1010,    sector: 'Infrastructure',exchange: 'NSE' },
  PAYTM:      { symbol: 'PAYTM',      name: 'One 97 Communications (Paytm)',     basePrice: 890,    change: -18.50,  changePct: -2.04, open: 908,    high: 912,    low: 885,     prevClose: 908.5,  volume: '1.8Cr',  marketCap: '₹0.6T',  pe: null,  week52High: 998,     week52Low: 310,     sector: 'Fintech',       exchange: 'NSE' },
  NYKAA:      { symbol: 'NYKAA',      name: 'FSN E-Commerce (Nykaa)',            basePrice: 172,    change: 5.80,    changePct: 3.49,  open: 167,    high: 174,    low: 166,     prevClose: 166.2,  volume: '85.4L',  marketCap: '₹0.5T',  pe: 285.0, week52High: 230,     week52Low: 122,     sector: 'E-Commerce',    exchange: 'NSE' },
  POWERGRID:  { symbol: 'POWERGRID',  name: 'Power Grid Corp',                   basePrice: 295,    change: -3.20,   changePct: -1.07, open: 298,    high: 299.5,  low: 293,     prevClose: 298.2,  volume: '1.2Cr',  marketCap: '₹2.7T',  pe: 18.2,  week52High: 366,     week52Low: 222,     sector: 'Power',         exchange: 'NSE' },
};

// ============================================================
// Global Real-Price Cache — updated by useRealPrices hook
// ============================================================
export const realPriceCache = {};

export function updateRealPriceCache(quotes) {
  Object.assign(realPriceCache, quotes);
}

// ============================================================
// Live price with small tick simulation
// ============================================================
const tickCache = {};

function getLivePrice(symbol, basePrice) {
  // Use real API price if available
  if (realPriceCache[symbol]?.price > 0) {
    const rp = realPriceCache[symbol];
    // Small ±0.05% tick on top of real price
    const tick = (Math.random() - 0.499) * rp.price * 0.0005;
    tickCache[symbol] = parseFloat((rp.price + tick).toFixed(2));
    return tickCache[symbol];
  }
  // Fallback: tick simulation on base price
  if (!tickCache[symbol]) {
    tickCache[symbol] = parseFloat((basePrice * (1 + (Math.random() - 0.499) * 0.01)).toFixed(2));
  }
  return tickCache[symbol];
}

export function tickPrices() {
  Object.keys(tickCache).forEach(sym => {
    const base = realPriceCache[sym]?.price || BASE_STOCKS[sym]?.basePrice || tickCache[sym];
    const tick = (Math.random() - 0.499) * base * 0.0008;
    tickCache[sym] = parseFloat((tickCache[sym] + tick).toFixed(2));
  });
}

// ============================================================
// Core Data Functions
// ============================================================
function generateOHLCV(currentPrice, days = 120) {
  const data = [];
  let price = currentPrice * 0.82;
  const now = new Date();
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    const change = (Math.random() - 0.47) * price * 0.02;
    const open = price;
    const close = price + change;
    const high = Math.max(open, close) + Math.random() * price * 0.007;
    const low  = Math.min(open, close) - Math.random() * price * 0.007;
    data.push({
      time:   date.toISOString().split('T')[0],
      open:   parseFloat(open.toFixed(2)),
      high:   parseFloat(high.toFixed(2)),
      low:    parseFloat(low.toFixed(2)),
      close:  parseFloat(close.toFixed(2)),
      volume: Math.floor(Math.random() * 8000000) + 500000,
    });
    price = close;
  }
  return data;
}

export function getStockData(symbol) {
  const base = BASE_STOCKS[symbol];
  const real = realPriceCache[symbol];

  if (!base) {
    const bp = 500;
    const lp = getLivePrice(symbol, bp);
    return { symbol, name: symbol, price: lp, basePrice: bp, change: 0, changePct: 0, open: lp, high: lp, low: lp, prevClose: lp, volume: '—', marketCap: '—', pe: null, week52High: lp * 1.3, week52Low: lp * 0.7, sector: 'General', exchange: 'NSE', ohlcv: generateOHLCV(lp) };
  }

  // Prefer real API price, then tick cache, then base
  let price, change, changePct, open, high, low, prevClose;
  if (real && real.price > 0) {
    price      = getLivePrice(symbol, real.price);
    change     = parseFloat((price - real.prevClose).toFixed(2));
    changePct  = parseFloat(((change / real.prevClose) * 100).toFixed(2));
    open       = real.open;
    high       = real.high;
    low        = real.low;
    prevClose  = real.prevClose;
  } else {
    price      = getLivePrice(symbol, base.basePrice);
    change     = base.change;
    changePct  = base.changePct;
    open       = base.open;
    high       = base.high;
    low        = base.low;
    prevClose  = base.prevClose;
  }

  return {
    ...base,
    price, change, changePct, open, high, low, prevClose,
    week52High: real?.week52High || base.week52High,
    week52Low:  real?.week52Low  || base.week52Low,
    volume:     real?.volume     || base.volume,
    marketCap:  real?.marketCap  || base.marketCap,
    name:       real?.name       || base.name,
    ohlcv:      generateOHLCV(price),
  };
}

export function searchStocks(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  return Object.values(BASE_STOCKS)
    .filter(s => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.sector.toLowerCase().includes(q))
    .map(s => getStockData(s.symbol))
    .slice(0, 10);
}

export function getAllStocks() {
  return Object.keys(BASE_STOCKS).map(sym => getStockData(sym));
}

// ============================================================
// Indices (mock, updated separately)
// ============================================================
export const MOCK_INDICES = [
  { symbol: 'SENSEX',   name: 'BSE Sensex', value: 83606,  change: 312.45, changePct: 0.37 },
  { symbol: 'NIFTY50',  name: 'Nifty 50',  value: 25520,  change: 95.30,  changePct: 0.37 },
  { symbol: 'BSE500',   name: 'BSE 500',   value: 36145,  change: -45.20, changePct: -0.12 },
  { symbol: 'DOWJONES', name: 'Dow Jones', value: 44765,  change: -123.45,changePct: -0.28 },
  { symbol: 'NASDAQ',   name: 'NASDAQ',    value: 20234,  change: 145.67, changePct: 0.72 },
  { symbol: 'SP500',    name: 'S&P 500',   value: 6124,   change: 12.34,  changePct: 0.20 },
];

export const MOCK_TRENDING = ['ZOMATO', 'PAYTM', 'NYKAA', 'ADANIPORTS', 'BAJFINANCE', 'SBIN'];

// ============================================================
// Technical Indicators
// ============================================================
export function calculateRSI(closes, period = 14) {
  if (closes.length < period + 1) return 50;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff; else losses -= diff;
  }
  const rs = (gains / period) / ((losses / period) || 0.001);
  return parseFloat((100 - 100 / (1 + rs)).toFixed(1));
}

export function calculateEMA(closes, period) {
  if (!closes?.length) return 0;
  if (closes.length < period) return closes[closes.length - 1];
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) ema = closes[i] * k + ema * (1 - k);
  return parseFloat(ema.toFixed(2));
}

export function calculateMACD(closes) {
  if (closes.length < 26) return { macd: 0, signal: 0, histogram: 0 };
  const ema12 = calculateEMA(closes, 12);
  const ema26 = calculateEMA(closes, 26);
  const macd  = ema12 - ema26;
  const macdVals = closes.slice(-9).map((_, i) => calculateEMA(closes.slice(0, closes.length - 8 + i), 12) - calculateEMA(closes.slice(0, closes.length - 8 + i), 26));
  const signal  = macdVals.reduce((a, b) => a + b, 0) / macdVals.length;
  return { macd, signal, histogram: macd - signal };
}

export function getAISignal(ohlcv) {
  if (!ohlcv || ohlcv.length < 20) return { signal: 'NEUTRAL', confidence: 50, reasons: [], rsi: 50, ema20: 0, ema50: 0, histogram: 0 };
  const closes = ohlcv.map(d => d.close);
  const rsi    = calculateRSI(closes);
  const ema20  = calculateEMA(closes, Math.min(20, closes.length));
  const ema50  = calculateEMA(closes, Math.min(50, closes.length));
  const { macd, signal, histogram } = calculateMACD(closes);
  const cur    = closes[closes.length - 1];

  let score = 0;
  const reasons = [];

  if (rsi < 30)      { score += 2; reasons.push(`RSI ${rsi} — Oversold 🟢 (Bullish)`); }
  else if (rsi > 70) { score -= 2; reasons.push(`RSI ${rsi} — Overbought 🔴 (Bearish)`); }
  else                {             reasons.push(`RSI ${rsi} — Neutral zone`); }

  if (cur > ema20)   { score += 1; reasons.push(`Price above EMA20 🟢`); }
  else               { score -= 1; reasons.push(`Price below EMA20 🔴`); }

  if (ema20 > ema50) { score += 1; reasons.push(`EMA20 > EMA50 — Uptrend 🟢`); }
  else               { score -= 1; reasons.push(`EMA20 < EMA50 — Downtrend 🔴`); }

  if (histogram > 0) { score += 1; reasons.push(`MACD Histogram positive 🟢`); }
  else               { score -= 1; reasons.push(`MACD Histogram negative 🔴`); }

  let signalLabel, confidence;
  if (score >= 4)       { signalLabel = 'STRONG BUY';  confidence = 90; }
  else if (score >= 2)  { signalLabel = 'BUY';         confidence = 72; }
  else if (score <= -4) { signalLabel = 'STRONG SELL'; confidence = 88; }
  else if (score <= -2) { signalLabel = 'SELL';        confidence = 68; }
  else                  { signalLabel = 'NEUTRAL';     confidence = 50; }

  return { signal: signalLabel, confidence, reasons, rsi, ema20, ema50, macd, signal_line: signal, histogram };
}
