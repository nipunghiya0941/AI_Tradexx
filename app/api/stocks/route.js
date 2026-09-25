import { NextResponse } from 'next/server';

const SYMBOL_MAP = {
  HDFCBANK: 'HDFCBANK.NS', ICICIBANK: 'ICICIBANK.NS', SBIN: 'SBIN.NS',
  KOTAKBANK: 'KOTAKBANK.NS', AXISBANK: 'AXISBANK.NS', BANDHANBNK: 'BANDHANBNK.NS',
  TCS: 'TCS.NS', INFY: 'INFY.NS', WIPRO: 'WIPRO.NS', LTIM: 'LTIM.NS',
  HCLTECH: 'HCLTECH.NS', TECHM: 'TECHM.NS',
  RELIANCE: 'RELIANCE.NS', ONGC: 'ONGC.NS', COALINDIA: 'COALINDIA.NS',
  NTPC: 'NTPC.NS', POWERGRID: 'POWERGRID.NS', ADANIGREEN: 'ADANIGREEN.NS',
  TATASTEEL: 'TATASTEEL.NS', HINDALCO: 'HINDALCO.NS', JSWSTEEL: 'JSWSTEEL.NS',
  NESTLEIND: 'NESTLEIND.NS', ASIANPAINT: 'ASIANPAINT.NS', TITAN: 'TITAN.NS',
  MARUTI: 'MARUTI.NS', DMART: 'DMART.NS',
  SUNPHARMA: 'SUNPHARMA.NS', DRREDDY: 'DRREDDY.NS', CIPLA: 'CIPLA.NS',
  ZOMATO: 'ZOMATO.NS', PAYTM: 'PAYTM.NS', NYKAA: 'NYKAA.NS', IRCTC: 'IRCTC.NS',
  BAJFINANCE: 'BAJFINANCE.NS', ADANIPORTS: 'ADANIPORTS.NS',
  BHARTIARTL: 'BHARTIARTL.NS', ULTRACEMCO: 'ULTRACEMCO.NS',
  SENSEX: '^BSESN', NIFTY50: '^NSEI',
  DOWJONES: '^DJI', NASDAQ: '^IXIC', SP500: '^GSPC',
};

const BASE_PRICES = {
  RELIANCE: 2850, TCS: 4200, INFY: 1750, HDFCBANK: 1680,
  ICICIBANK: 1250, WIPRO: 560, SBIN: 820, TATASTEEL: 165,
  ZOMATO: 275, BAJFINANCE: 7200, ONGC: 290, COALINDIA: 455,
  HINDALCO: 720, NTPC: 385, ADANIPORTS: 1300, PAYTM: 950,
  NYKAA: 185, POWERGRID: 340, BHARTIARTL: 1680, SUNPHARMA: 1780,
  MARUTI: 12800, ULTRACEMCO: 11800, ASIANPAINT: 2750,
  NESTLEIND: 2450, TITAN: 3600, LTIM: 5900, KOTAKBANK: 1950,
  AXISBANK: 1180, DMART: 4900, IRCTC: 870, HCLTECH: 1900,
  TECHM: 1700, JSWSTEEL: 980, DRREDDY: 7200, CIPLA: 1650,
  BANDHANBNK: 180, ADANIGREEN: 1900,
  SENSEX: 82000, NIFTY50: 25000,
  DOWJONES: 42000, NASDAQ: 18500, SP500: 5750,
};

function simulatePrice(symbol) {
  const base = BASE_PRICES[symbol] || 1000;
  const fluctuation = (Math.sin(Date.now() / 10000 + symbol.charCodeAt(0)) * 0.015);
  const price = parseFloat((base * (1 + fluctuation)).toFixed(2));
  const prevClose = base;
  const change = parseFloat((price - prevClose).toFixed(2));
  const changePct = parseFloat(((change / prevClose) * 100).toFixed(2));
  return {
    price, change, changePct,
    open: parseFloat((base * 1.002).toFixed(2)),
    high: parseFloat((Math.max(price, base) * 1.006).toFixed(2)),
    low: parseFloat((Math.min(price, base) * 0.994).toFixed(2)),
    prevClose,
    volume: Math.floor(500000 + Math.random() * 5000000),
    isSimulated: true,
  };
}

async function fetchFromYahoo(yahooSymbol) {
  const endpoints = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=1d&range=5d`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=1d&range=5d`,
  ];
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Accept': 'application/json',
    'Referer': 'https://finance.yahoo.com/',
    'Origin': 'https://finance.yahoo.com',
  };
  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, { headers, cache: 'no-store', signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) continue;
      const data = await res.json();
      const result = data?.chart?.result?.[0];
      if (!result) continue;
      const meta = result.meta;
      const quotes = result.indicators?.quote?.[0];
      const timestamps = result.timestamp || [];
      const last = timestamps.length - 1;
      const price = meta.regularMarketPrice;
      if (!price) continue;
      const prevClose = meta.chartPreviousClose || meta.previousClose || price;
      const change = price - prevClose;
      const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
      return {
        price: parseFloat(price.toFixed(2)),
        change: parseFloat(change.toFixed(2)),
        changePct: parseFloat(changePct.toFixed(2)),
        open: parseFloat((quotes?.open?.[last] || price).toFixed(2)),
        high: parseFloat((meta.regularMarketDayHigh || price).toFixed(2)),
        low: parseFloat((meta.regularMarketDayLow || price).toFixed(2)),
        prevClose: parseFloat(prevClose.toFixed(2)),
        volume: meta.regularMarketVolume || 0,
        isSimulated: false,
      };
    } catch { continue; }
  }
  return null;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const symbolsParam = searchParams.get('symbols') || '';
  const symbols = symbolsParam.split(',').map(s => s.trim()).filter(Boolean);
  if (symbols.length === 0) {
    return NextResponse.json({ success: false, error: 'No symbols' }, { status: 400 });
  }
  const quotes = {};
  await Promise.all(
    symbols.map(async (symbol) => {
      const yahooSymbol = SYMBOL_MAP[symbol];
      if (!yahooSymbol) { quotes[symbol] = simulatePrice(symbol); return; }
      const result = await fetchFromYahoo(yahooSymbol);
      quotes[symbol] = result || simulatePrice(symbol);
    })
  );
  return NextResponse.json({ success: true, quotes }, {
    headers: { 'Cache-Control': 'no-store' }
  });
}