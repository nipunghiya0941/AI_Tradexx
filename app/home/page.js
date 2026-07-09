'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';
import { useRealPrices, useRealIndices, ALL_STOCK_SYMBOLS } from '../../lib/useRealPrices';
import { getStockData, MOCK_INDICES } from '../../lib/marketData';

// Pure SVG Sparkline — no external lib
function Sparkline({ data, color }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 80, h = 32;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.8"
        strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function makeSparkline(price, change, len = 8) {
  const pts = [];
  let v = price - change * 1.2;
  for (let i = 0; i < len - 1; i++) {
    v = v + (Math.random() - 0.45) * Math.abs(change) * 0.4;
    pts.push(parseFloat(v.toFixed(2)));
  }
  pts.push(price);
  return pts;
}

function IndexCard({ name, value, change, changePct }) {
  const isUp = (change ?? changePct ?? 0) >= 0;
  return (
    <div className="index-card" style={{ borderTop: `2px solid ${isUp ? 'var(--profit)' : 'var(--loss)'}` }}>
      <div className="index-name">{name}</div>
      {value > 0 ? (
        <>
          <div className="index-value" style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
            {value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="index-change" style={{ color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
            {isUp ? '▲' : '▼'} {Math.abs(change ?? 0).toFixed(2)} ({Math.abs(changePct ?? 0).toFixed(2)}%)
          </div>
        </>
      ) : (
        <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>Loading...</div>
      )}
    </div>
  );
}

const INDEX_META = [
  { key: 'SENSEX', name: 'BSE Sensex', fallback: MOCK_INDICES[0] },
  { key: 'NIFTY50', name: 'Nifty 50', fallback: MOCK_INDICES[1] },
  { key: 'BSE500', name: 'BSE 500', fallback: MOCK_INDICES[2] },
  { key: 'DOWJONES', name: 'Dow Jones', fallback: MOCK_INDICES[3] },
  { key: 'NASDAQ', name: 'NASDAQ', fallback: MOCK_INDICES[4] },
  { key: 'SP500', name: 'S&P 500', fallback: MOCK_INDICES[5] },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [recentStocks, setRecentStocks] = useState([]);

  // Real prices hook — refreshes every 30 seconds
  const { prices, loading: pricesLoading, error: pricesError, lastUpdated } = useRealPrices(ALL_STOCK_SYMBOLS, 30000);
  const { indices, loading: indicesLoading } = useRealIndices(30000);

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading]);

  useEffect(() => {
    const saved = localStorage.getItem('recentSearches');
    if (saved) setRecentStocks(JSON.parse(saved));
  }, []);

  if (loading || !user) return null;

  // Merge real prices with mock fallback
  function getStock(sym) {
    const real = prices[sym];
    const mock = getStockData(sym);
    if (real && real.price > 0) {
      return { ...mock, ...real, symbol: sym };
    }
    return mock;
  }

  const allStocks = ALL_STOCK_SYMBOLS.map(sym => getStock(sym));
  const gainers = [...allStocks].sort((a, b) => b.changePct - a.changePct).slice(0, 6);
  const losers = [...allStocks].sort((a, b) => a.changePct - b.changePct).slice(0, 6);
  const trendingSyms = ['ZOMATO', 'PAYTM', 'NYKAA', 'ADANIPORTS', 'BAJFINANCE', 'SBIN'];
  const trending = trendingSyms.map(s => getStock(s));

  const isRealData = !pricesError && Object.keys(prices).length > 0;

  return (
    <AppLayout>
      <div className="page">
        {/* Header */}
        <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>📊 Market Overview</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
              {isRealData
                ? `✅ Real NSE prices • Last updated: ${lastUpdated?.toLocaleTimeString('en-IN')}`
                : pricesLoading
                  ? '⏳ Fetching real prices...'
                  : '⚠️ Showing simulated prices (market may be closed)'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 14px',
              background: isRealData ? 'var(--profit-subtle)' : 'rgba(245,158,11,0.1)',
              borderRadius: 'var(--radius-full)',
              border: `1px solid ${isRealData ? 'rgba(0,212,160,0.3)' : 'rgba(245,158,11,0.3)'}`,
            }}>
              <div style={{
                width: 7, height: 7, borderRadius: '50%',
                background: isRealData ? 'var(--profit)' : 'var(--warning)',
                animation: isRealData ? 'pulse-glow 2s infinite' : 'none',
              }} />
              <span style={{ fontSize: 12, color: isRealData ? 'var(--profit)' : 'var(--warning)', fontWeight: 600 }}>
                {isRealData ? 'LIVE NSE' : pricesLoading ? 'LOADING...' : 'SIMULATED'}
              </span>
            </div>
          </div>
        </div>

        {/* Recent Searches */}
        {recentStocks.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              🕐 Recent Searches
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {recentStocks.map(sym => {
                const s = getStock(sym);
                return (
                  <button key={sym} className="recent-stock-chip" onClick={() => router.push(`/stock/${sym}`)}>
                    {sym}
                    <span style={{ color: s.changePct >= 0 ? 'var(--profit)' : 'var(--loss)', fontSize: 11 }}>
                      {s.changePct >= 0 ? '▲' : '▼'}{Math.abs(s.changePct).toFixed(2)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Market Indices */}
        <div className="section-title">🌍 Market Indices</div>
        <div className="indices-strip" style={{ marginBottom: 28 }}>
          {INDEX_META.map(({ key, name, fallback }) => {
            const real = indices[key];
            const val = real?.price > 0 ? real.price : fallback.value;
            const chg = real?.price > 0 ? real.change : fallback.change;
            const pct = real?.price > 0 ? real.changePct : fallback.changePct;
            return <IndexCard key={key} name={name} value={val} change={chg} changePct={pct} />;
          })}
        </div>

        {/* Top Gainers & Losers */}
        <div className="grid-2" style={{ marginBottom: 28 }}>
          {/* Gainers */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">🟢 Top Gainers</span>
              <span className="badge badge-profit">{isRealData ? 'NSE Live' : 'Today'}</span>
            </div>
            <table className="stock-table">
              <thead>
                <tr><th>Stock</th><th>Price</th><th>Change</th><th>Chart</th></tr>
              </thead>
              <tbody>
                {gainers.map(stock => (
                  <tr key={stock.symbol} onClick={() => router.push(`/stock/${stock.symbol}`)}>
                    <td>
                      <div className="stock-symbol">{stock.symbol}</div>
                      <div className="stock-name-small">{stock.name}</div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      ₹{stock.price?.toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className="badge badge-profit">▲ {Math.abs(stock.changePct).toFixed(2)}%</span>
                      <div style={{ fontSize: 11, color: 'var(--profit)', marginTop: 2 }}>
                        +₹{Math.abs(stock.change).toFixed(2)}
                      </div>
                    </td>
                    <td><Sparkline data={makeSparkline(stock.price, stock.change)} color="var(--profit)" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Losers */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">🔴 Top Losers</span>
              <span className="badge badge-loss">{isRealData ? 'NSE Live' : 'Today'}</span>
            </div>
            <table className="stock-table">
              <thead>
                <tr><th>Stock</th><th>Price</th><th>Change</th><th>Chart</th></tr>
              </thead>
              <tbody>
                {losers.map(stock => (
                  <tr key={stock.symbol} onClick={() => router.push(`/stock/${stock.symbol}`)}>
                    <td>
                      <div className="stock-symbol">{stock.symbol}</div>
                      <div className="stock-name-small">{stock.name}</div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      ₹{stock.price?.toLocaleString('en-IN')}
                    </td>
                    <td>
                      <span className="badge badge-loss">▼ {Math.abs(stock.changePct).toFixed(2)}%</span>
                      <div style={{ fontSize: 11, color: 'var(--loss)', marginTop: 2 }}>
                        -₹{Math.abs(stock.change).toFixed(2)}
                      </div>
                    </td>
                    <td><Sparkline data={makeSparkline(stock.price, stock.change)} color="var(--loss)" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Trending Stocks */}
        <div className="section-title">🔥 Trending & Most Active</div>
        <div className="grid-auto" style={{ marginBottom: 28 }}>
          {trending.map(stock => {
            const isUp = stock.changePct >= 0;
            return (
              <div
                key={stock.symbol}
                className="card"
                style={{ cursor: 'pointer', borderTop: `2px solid ${isUp ? 'var(--profit)' : 'var(--loss)'}`, transition: 'transform 0.2s' }}
                onClick={() => router.push(`/stock/${stock.symbol}`)}
                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{stock.symbol}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{stock.name}</div>
                  </div>
                  <span className="tag tag-trending">🔥</span>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 900, marginBottom: 6 }}>
                  ₹{stock.price?.toLocaleString('en-IN')}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge ${isUp ? 'badge-profit' : 'badge-loss'}`}>
                    {isUp ? '▲' : '▼'} {Math.abs(stock.changePct).toFixed(2)}%
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{stock.volume}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
