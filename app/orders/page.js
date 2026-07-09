'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';

export default function OrdersPage() {
  const { user, userData, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);
  if (loading || !user) return null;
  const orders = [...(userData?.orders || [])].reverse();
  return (
    <AppLayout>
      <div className="page">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 24 }}>📋 Order History</h1>
        {orders.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No Orders Yet</div>
            <button className="btn btn-primary" onClick={() => router.push('/home')}>Start Trading</button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table className="stock-table">
              <thead>
                <tr><th>Time</th><th>Type</th><th>Stock</th><th>Qty</th><th>Price</th><th>Total</th><th>Status</th></tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order.id}>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                      {new Date(order.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <span className={`badge ${order.type.includes('BUY') ? 'badge-profit' : 'badge-loss'}`}>
                        {order.type.includes('BOT') ? '🤖 ' : ''}{order.type.includes('BUY') ? 'BUY' : 'SELL'}
                      </span>
                    </td>
                    <td><div className="stock-symbol">{order.symbol}</div></td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{order.qty}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>₹{order.price?.toFixed(2)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>₹{order.total?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
                    <td>
                      <span style={{ padding: '2px 8px', background: 'var(--profit-subtle)', color: 'var(--profit)', borderRadius: 'var(--radius-full)', fontSize: 12, fontWeight: 600 }}>
                        {order.mode === 'BOT' ? '🤖 Auto' : '✅ Executed'}
                      </span>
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
