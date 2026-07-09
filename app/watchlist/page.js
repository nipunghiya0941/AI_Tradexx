'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';
import { getStockData } from '../../lib/marketData';

export default function WatchlistPage() {
  const { user, userData, updateUserData, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);
  if (loading || !user) return null;
  const watchlist = (userData?.watchlist || []).map(sym => ({ sym, stock: getStockData(sym) }));
  async function removeFromWatchlist(sym) {
    await updateUserData(user.uid, { watchlist: (userData.watchlist || []).filter(s => s !== sym) });
  }
  return (
    <AppLayout>
      <div className="page">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 24 }}>⭐ Watchlist</h1>
        {watchlist.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⭐</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Watchlist is Empty</div>
            <div style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>Go to a stock page and add it to your watchlist</div>
            <button className="btn btn-primary" onClick={() => router.push('/home')}>🏠 Browse Markets</button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table className="stock-table">
              <thead><tr><th>Stock</th><th>Price</th><th>Change</th><th>Volume</th><th>Actions</th></tr></thead>
              <tbody>
                {watchlist.map(({ sym, stock }) => (
                  <tr key={sym}>
                    <td onClick={() => router.push(`/stock/${sym}`)} style={{ cursor: 'pointer' }}>
                      <div className="stock-symbol">{sym}</div>
                      <div className="stock-name-small">{stock.name}</div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>₹{stock.price.toLocaleString('en-IN')}</td>
                    <td>
                      <span className={`badge ${stock.changePct >= 0 ? 'badge-profit' : 'badge-loss'}`}>
                        {stock.changePct >= 0 ? '▲' : '▼'} {Math.abs(stock.changePct).toFixed(2)}%
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{stock.volume}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-buy btn-sm" onClick={() => router.push(`/stock/${sym}`)}>Trade</button>
                        <button className="btn btn-outline btn-sm" onClick={() => removeFromWatchlist(sym)}>✕</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
