'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';
import { getAllStocks, tickPrices } from '../../lib/marketData';

export default function MarketsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stocks, setStocks] = useState([]);
  const [filter, setFilter] = useState('All');
  const [tick, setTick] = useState(0);

  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);

  useEffect(() => {
    setStocks(getAllStocks());
  }, [tick]);

  // Live price tick every 4 seconds
  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 4000);
    return () => clearInterval(interval);
  }, []);

  if (loading || !user) return null;

  const sectors = ['All', ...new Set(stocks.map(s => s.sector))];
  const filtered = filter === 'All' ? stocks : stocks.filter(s => s.sector === filter);

  return (
    <AppLayout>
      <div className="page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>📊 Markets</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
              {stocks.length} stocks • Prices update every 4s
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: 'var(--profit-subtle)', borderRadius: 'var(--radius-full)', border: '1px solid rgba(0,212,160,0.3)' }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--profit)' }} />
            <span style={{ fontSize: 12, color: 'var(--profit)', fontWeight: 600 }}>LIVE</span>
          </div>
        </div>

        {/* Sector Filter */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
          {sectors.map(sec => (
            <button
              key={sec}
              onClick={() => setFilter(sec)}
              style={{
                padding: '6px 14px',
                borderRadius: 'var(--radius-full)',
                border: `1px solid ${filter === sec ? 'var(--accent)' : 'var(--border)'}`,
                background: filter === sec ? 'var(--accent-subtle)' : 'transparent',
                color: filter === sec ? 'var(--accent-hover)' : 'var(--text-secondary)',
                fontSize: 13, fontWeight: 600, cursor: 'pointer',
                fontFamily: 'var(--font-sans)', transition: 'all 0.2s',
              }}
            >
              {sec}
            </button>
          ))}
        </div>

        {/* Stock Table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="stock-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Stock</th>
                <th>Sector</th>
                <th>Price</th>
                <th>Change</th>
                <th>% Change</th>
                <th>Volume</th>
                <th>P/E</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((stock, i) => (
                <tr key={stock.symbol} onClick={() => router.push(`/stock/${stock.symbol}`)}>
                  <td style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 13 }}>{i + 1}</td>
                  <td>
                    <div className="stock-symbol">{stock.symbol}</div>
                    <div className="stock-name-small">{stock.name}</div>
                  </td>
                  <td>
                    <span className="tag tag-trending" style={{ fontSize: 11 }}>{stock.sector}</span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    ₹{stock.price.toLocaleString('en-IN')}
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', color: stock.change >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                    {stock.change >= 0 ? '+' : ''}₹{stock.change.toFixed(2)}
                  </td>
                  <td>
                    <span className={`badge ${stock.changePct >= 0 ? 'badge-profit' : 'badge-loss'}`}>
                      {stock.changePct >= 0 ? '▲' : '▼'} {Math.abs(stock.changePct).toFixed(2)}%
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{stock.volume}</td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    {stock.pe ? stock.pe : '—'}
                  </td>
                  <td onClick={e => { e.stopPropagation(); router.push(`/stock/${stock.symbol}`); }}>
                    <button className="btn btn-primary btn-sm">Trade →</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
