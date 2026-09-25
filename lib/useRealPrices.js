'use client';
import { useState, useEffect, useCallback } from 'react';
import { updateRealPriceCache } from './marketData';

export const ALL_STOCK_SYMBOLS = [
  // Banking
  'HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK', 'BANDHANBNK',
  // IT
  'TCS', 'INFY', 'WIPRO', 'LTIM', 'HCLTECH', 'TECHM',
  // Energy
  'RELIANCE', 'ONGC', 'COALINDIA', 'NTPC', 'POWERGRID', 'ADANIGREEN',
  // Metals
  'TATASTEEL', 'HINDALCO', 'JSWSTEEL',
  // Consumer & FMCG
  'NESTLEIND', 'ASIANPAINT', 'TITAN', 'MARUTI', 'DMART',
  // Pharma
  'SUNPHARMA', 'DRREDDY', 'CIPLA',
  // New Age
  'ZOMATO', 'PAYTM', 'NYKAA', 'IRCTC',
  // Finance
  'BAJFINANCE', 'ADANIPORTS', 'BHARTIARTL', 'ULTRACEMCO',
];

export const INDEX_SYMBOLS = ['SENSEX', 'NIFTY50', 'DOWJONES', 'NASDAQ', 'SP500'];

const CACHE_KEY = 'tradex_price_cache';
const CACHE_TTL = 60000; // 60 seconds

function loadCachedPrices() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const { prices, ts } = JSON.parse(raw);
    if (Date.now() - ts < CACHE_TTL) return prices;
    return {};
  } catch { return {}; }
}

function saveCachedPrices(prices) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ prices, ts: Date.now() }));
  } catch {}
}

async function fetchQuotes(symbols) {
  const res = await fetch(`/api/stocks?symbols=${symbols.join(',')}&type=quote`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'API error');
  return data.quotes || {};
}

export function useRealPrices(symbols = ALL_STOCK_SYMBOLS, refreshInterval = 30000) {
  const [prices, setPrices] = useState(() => loadCachedPrices());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const doFetch = useCallback(async () => {
    try {
      const quotes = await fetchQuotes(symbols);
      if (Object.keys(quotes).length > 0) {
        // Update local state, localStorage cache, and global module cache
        setPrices(prev => {
          const merged = { ...prev, ...quotes };
          saveCachedPrices(merged);
          updateRealPriceCache(merged); // sync to getStockData()
          return merged;
        });
        setLastUpdated(new Date());
        setError(null);
      }
    } catch (err) {
      console.warn('Price fetch failed:', err.message);
      setError(err.message);
      // Still try to use cached prices
      const cached = loadCachedPrices();
      if (Object.keys(cached).length > 0) {
        updateRealPriceCache(cached);
        setPrices(cached);
      }
    } finally {
      setLoading(false);
    }
  }, [symbols.join(',')]);

  useEffect(() => {
    // On mount: load from localStorage immediately, then fetch fresh
    const cached = loadCachedPrices();
    if (Object.keys(cached).length > 0) {
      updateRealPriceCache(cached);
      setPrices(cached);
      setLoading(false);
    }
    doFetch();
    const interval = setInterval(doFetch, refreshInterval);
    return () => clearInterval(interval);
  }, [doFetch, refreshInterval]);

  return { prices, loading, error, refetch: doFetch, lastUpdated };
}

export function useRealIndices(refreshInterval = 30000) {
  const [indices, setIndices] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function doFetch() {
      try {
        const quotes = await fetchQuotes(INDEX_SYMBOLS);
        setIndices(quotes);
      } catch (e) {
        console.warn('Index fetch failed:', e.message);
      } finally {
        setLoading(false);
      }
    }
    doFetch();
    const interval = setInterval(doFetch, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  return { indices, loading };
}

export function useStockHistory(symbol, range = '3mo') {
  const [ohlcv, setOhlcv] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!symbol) return;
    setLoading(true);
    setOhlcv([]);

    async function doFetch() {
      try {
        const res = await fetch(`/api/stocks?symbols=${symbol}&type=history&range=${range}`, { cache: 'no-store' });
        const data = await res.json();
        if (data.ohlcv?.length > 0) {
          setOhlcv(data.ohlcv);
          setError(null);
        } else {
          throw new Error('Empty OHLCV');
        }
      } catch (e) {
        console.warn('History fetch failed:', e.message);
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    doFetch();
  }, [symbol, range]);

  return { ohlcv, loading, error };
}

// Standalone fetch for bot/other non-hook uses
export async function fetchRealPrice(symbol) {
  try {
    const quotes = await fetchQuotes([symbol]);
    if (quotes[symbol]) {
      updateRealPriceCache(quotes);
      saveCachedPrices(quotes);
      return quotes[symbol];
    }
  } catch (e) {
    console.warn('fetchRealPrice failed:', e.message);
  }
  return null;
}
