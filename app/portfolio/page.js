'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';
import { getStockData } from '../../lib/marketData';
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts';

export default function PortfolioPage() {
  const { user, userData, loading } = useAuth();
  const router = useRouter();
  const [holdings, setHoldings] = useState([]);
  const [totalInvested, setTotalInvested] = useState(0);
  const [totalCurrent, setTotalCurrent] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading]);

  useEffect(() => {
    if (!userData?.portfolio) return;
    const data = Object.values(userData.portfolio).map(h => {
      const stock = getStockData(h.symbol);
      const currentValue = stock.price * h.qty;
      const invested = h.avgPrice * h.qty;
      const pnl = currentValue - invested;
      const pnlPct = ((pnl / invested) * 100);
      const dayChange = stock.change * h.qty;
      const dayChangePct = stock.changePct;
      return { ...h, stock, currentValue, invested, pnl, pnlPct, dayChange, dayChangePct };
    });
    setHoldings(data);
    setTotalInvested(data.reduce((a, h) => a + h.invested, 0));
    setTotalCurrent(data.reduce((a, h) => a + h.currentValue, 0));
  }, [userData]);

  if (loading || !user) return null;

  const totalPnl = totalCurrent - totalInvested;
  const totalPnlPct = totalInvested > 0 ? ((totalPnl / totalInvested) * 100) : 0;
  const isPnlPositive = totalPnl >= 0;
  const balance = userData?.virtualBalance || 0;

  const perfData = holdings.map((h, i) => ({ name: h.symbol, value: h.currentValue }));

  return (
    <AppLayout>
      <div className="page">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 24 }}>Portfolio & Holdings</h1>

        {/* Summary Cards */}
        <div className="grid-4" style={{ marginBottom: 24 }}>
          <div className="stat-box">
            <div className="stat-label">Virtual Balance</div>
            <div className="stat-value" style={{ color: 'var(--profit)', fontSize: 20 }}>
              ₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Total Invested</div>
            <div className="stat-value" style={{ fontSize: 20 }}>
              ₹{totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Current Value</div>
            <div className="stat-value" style={{ fontSize: 20, color: isPnlPositive ? 'var(--profit)' : 'var(--loss)' }}>
              ₹{totalCurrent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
          </div>
          <div className="stat-box" style={{ borderLeft: `3px solid ${isPnlPositive ? 'var(--profit)' : 'var(--loss)'}` }}>
            <div className="stat-label">Total P&L</div>
            <div className="stat-value" style={{ color: isPnlPositive ? 'var(--profit)' : 'var(--loss)', fontSize: 20 }}>
              {isPnlPositive ? '+' : ''}₹{totalPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div className="stat-sub" style={{ color: isPnlPositive ? 'var(--profit)' : 'var(--loss)' }}>
              {isPnlPositive ? '▲' : '▼'} {Math.abs(totalPnlPct).toFixed(2)}%
            </div>
          </div>
        </div>

        {holdings.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>💼</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No Holdings Yet</div>
            <div style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>Start trading to see your portfolio here</div>
            <button className="btn btn-primary" onClick={() => router.push('/home')}>🏠 Go to Market</button>
          </div>
        ) : (
          <>
            {/* Holdings Table */}
            <div className="section-title">📋 Holdings</div>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <table className="stock-table" style={{ tableLayout: 'fixed' }}>
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>Stock</th>
                    <th style={{ width: '12%' }}>Qty</th>
                    <th style={{ width: '15%' }}>Avg Price</th>
                    <th style={{ width: '15%' }}>LTP</th>
                    <th style={{ width: '15%' }}>Invested</th>
                    <th style={{ width: '15%' }}>Current</th>
                    <th style={{ width: '18%' }}>P&L</th>
                    <th style={{ width: '10%' }}>Day</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map(h => (
                    <tr key={h.symbol} onClick={() => router.push(`/stock/${h.symbol}`)}>
                      <td>
                        <div className="stock-symbol">{h.symbol}</div>
                        <div className="stock-name-small">{h.name}</div>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{h.qty}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>₹{h.avgPrice.toFixed(2)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: h.stock.changePct >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                        ₹{h.stock.price.toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>₹{h.invested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>₹{h.currentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                      <td>
                        <div style={{ color: h.pnl >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                          {h.pnl >= 0 ? '+' : ''}₹{h.pnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                        <span className={`badge ${h.pnl >= 0 ? 'badge-profit' : 'badge-loss'}`} style={{ fontSize: 11 }}>
                          {h.pnl >= 0 ? '▲' : '▼'} {Math.abs(h.pnlPct).toFixed(2)}%
                        </span>
                      </td>
                      <td>
                        <span style={{ color: h.dayChange >= 0 ? 'var(--profit)' : 'var(--loss)', fontSize: 12, fontWeight: 600 }}>
                          {h.dayChange >= 0 ? '▲' : '▼'} {Math.abs(h.dayChangePct).toFixed(2)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
