import { NextResponse } from 'next/server';

const SYMBOL_MAP = {
  RELIANCE: 'RELIANCE.NS', TCS: 'TCS.NS', INFY: 'INFY.NS',
  HDFCBANK: 'HDFCBANK.NS', ICICIBANK: 'ICICIBANK.NS', WIPRO: 'WIPRO.NS',
  SBIN: 'SBIN.NS', TATASTEEL: 'TATASTEEL.NS', ZOMATO: 'ZOMATO.NS',
  BAJFINANCE: 'BAJFINANCE.NS', ONGC: 'ONGC.NS', COALINDIA: 'COALINDIA.NS',
  HINDALCO: 'HINDALCO.NS', NTPC: 'NTPC.NS', ADANIPORTS: 'ADANIPORTS.NS',
  PAYTM: 'PAYTM.NS', NYKAA: 'NYKAA.NS', POWERGRID: 'POWERGRID.NS',
  SENSEX: '^BSESN', NIFTY50: '^NSEI',
  DOWJONES: '^DJI', NASDAQ: '^IXIC', SP500: '^GSPC',
};

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0',
  'Accept': 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

// Uses Yahoo Finance v8 chart endpoint — works without auth/crumb
async function fetchStockQuote(yahooSymbol) {
  const url = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=1d&range=5d`;
  const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${yahooSymbol}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error('No result');
  const meta = result.meta;
  const quotes = result.indicators?.quote?.[0];
  const timestamps = result.timestamp || [];

  // Get today's OHLC from last bar
  const last = timestamps.length - 1;
  const open = quotes?.open?.[last] || meta.regularMarketPrice;
  const high = meta.regularMarketDayHigh || quotes?.high?.[last] || meta.regularMarketPrice;
  const low = meta.regularMarketDayLow || quotes?.low?.[last] || meta.regularMarketPrice;
  const price = meta.regularMarketPrice;
  const prevClose = meta.chartPreviousClose || meta.regularMarketPrice;
  const change = price - prevClose;
  const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;

  return {
    price: parseFloat(price.toFixed(2)),
    change: parseFloat(change.toFixed(2)),
    changePct: parseFloat(changePct.toFixed(2)),
    open: parseFloat((open || price).toFixed(2)),
    high: parseFloat((high || price).toFixed(2)),
    low: parseFloat((low || price).toFixed(2)),
    prevClose: parseFloat(prevClose.toFixed(2)),
    week52High: parseFloat((meta.fiftyTwoWeekHigh || price).toFixed(2)),
    week52Low: parseFloat((meta.fiftyTwoWeekLow || price).toFixed(2)),
    volume: formatVolume(meta.regularMarketVolume || 0),
    name: meta.longName || meta.shortName || '',
    exchange: meta.fullExchangeName || 'NSE',
    currency: meta.currency || 'INR',
    source: 'yahoo_live',
  };
}

async function fetchHistory(yahooSymbol, range) {
  const intervalMap = { '5d': '15m', '1mo': '1d', '3mo': '1d', '6mo': '1d', '1y': '1d' };
  const interval = intervalMap[range] || '1d';
  const url = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=${interval}&range=${range}`;
  const res = await fetch(url, { headers: HEADERS, cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error('No chart data');

  const timestamps = result.timestamp || [];
  const quotes = result.indicators?.quote?.[0] || {};

  const ohlcv = timestamps
    .map((ts, i) => ({
      time: new Date(ts * 1000).toISOString().split('T')[0],
      open: parseFloat((quotes.open?.[i] || 0).toFixed(2)),
      high: parseFloat((quotes.high?.[i] || 0).toFixed(2)),
      low: parseFloat((quotes.low?.[i] || 0).toFixed(2)),
      close: parseFloat((quotes.close?.[i] || 0).toFixed(2)),
      volume: quotes.volume?.[i] || 0,
    }))
    .filter(d => d.close > 0 && d.open > 0);

  return ohlcv;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const symbols = searchParams.get('symbols')?.split(',').map(s => s.trim()).filter(Boolean) || [];
  const type = searchParams.get('type') || 'quote';

  if (symbols.length === 0) {
    return NextResponse.json({ error: 'No symbols provided' }, { status: 400 });
  }

  try {
    if (type === 'history') {
      const symbol = symbols[0];
      const yahooSymbol = SYMBOL_MAP[symbol] || symbol + '.NS';
      const range = searchParams.get('range') || '3mo';
      const ohlcv = await fetchHistory(yahooSymbol, range);
      return NextResponse.json({ symbol, ohlcv, success: true, source: 'yahoo_live' });
    }

    // Quote mode — fetch all in parallel
    const result = {};
    await Promise.allSettled(
      symbols.map(async (sym) => {
        const yahooSym = SYMBOL_MAP[sym] || sym + '.NS';
        try {
          const quote = await fetchStockQuote(yahooSym);
          result[sym] = { symbol: sym, ...quote };
        } catch (e) {
          console.warn(`⚠️ Failed ${sym}:`, e.message);
        }
      })
    );

    return NextResponse.json({
      quotes: result,
      success: true,
      fetchedAt: new Date().toISOString(),
      count: Object.keys(result).length,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message, success: false }, { status: 500 });
  }
}

function formatVolume(vol) {
  if (vol >= 1e7) return (vol / 1e7).toFixed(1) + 'Cr';
  if (vol >= 1e5) return (vol / 1e5).toFixed(1) + 'L';
  if (vol >= 1000) return (vol / 1000).toFixed(1) + 'K';
  return vol.toString();
}

function formatMarketCap(mc) {
  if (mc >= 1e12) return '₹' + (mc / 1e12).toFixed(1) + 'T';
  if (mc >= 1e9) return '₹' + (mc / 1e9).toFixed(1) + 'B';
  return '₹' + (mc / 1e6).toFixed(0) + 'M';
}
