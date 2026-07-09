'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';

const MOCK_LEADERBOARD = [
  { rank: 1, name: 'Arjun Sharma', pnlPct: 34.5, pnl: 345000, balance: 1345000 },
  { rank: 2, name: 'Priya Patel', pnlPct: 28.2, pnl: 282000, balance: 1282000 },
  { rank: 3, name: 'Rahul Verma', pnlPct: 21.7, pnl: 217000, balance: 1217000 },
  { rank: 4, name: 'Sneha Gupta', pnlPct: 18.3, pnl: 183000, balance: 1183000 },
  { rank: 5, name: 'Karan Mehta', pnlPct: 15.9, pnl: 159000, balance: 1159000 },
  { rank: 6, name: 'Ananya Singh', pnlPct: 12.4, pnl: 124000, balance: 1124000 },
  { rank: 7, name: 'Vikram Joshi', pnlPct: 9.8, pnl: 98000, balance: 1098000 },
  { rank: 8, name: 'Divya Nair', pnlPct: 7.2, pnl: 72000, balance: 1072000 },
  { rank: 9, name: 'Rohan Kumar', pnlPct: 4.5, pnl: 45000, balance: 1045000 },
  { rank: 10, name: 'Meera Reddy', pnlPct: 2.1, pnl: 21000, balance: 1021000 },
];

export default function LeaderboardPage() {
  const { user, userData, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);
  if (loading || !user) return null;

  const rankClasses = ['rank-1', 'rank-2', 'rank-3'];

  return (
    <AppLayout>
      <div className="page">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8 }}>🏆 Leaderboard</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>Top virtual traders ranked by portfolio returns</p>

        {/* Top 3 Podium */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginBottom: 32, alignItems: 'flex-end' }}>
          {[MOCK_LEADERBOARD[1], MOCK_LEADERBOARD[0], MOCK_LEADERBOARD[2]].map((trader, i) => {
            const heights = [120, 150, 100];
            const medals = ['🥈', '🥇', '🥉'];
            return (
              <div key={trader.rank} style={{ textAlign: 'center', width: 140 }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>{medals[i]}</div>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{trader.name}</div>
                <div style={{ color: 'var(--profit)', fontWeight: 700, fontSize: 16, marginBottom: 8 }}>+{trader.pnlPct}%</div>
                <div style={{
                  height: heights[i], background: i === 1 ? 'var(--gradient-accent)' : 'var(--gradient-dark)',
                  borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
                  border: '1px solid var(--border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24, fontWeight: 900,
                }}>
                  #{trader.rank}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full Table */}
        <div className="card" style={{ padding: 0 }}>
          <table className="stock-table">
            <thead><tr><th>Rank</th><th>Trader</th><th>Balance</th><th>P&L</th><th>Return %</th></tr></thead>
            <tbody>
              {MOCK_LEADERBOARD.map(trader => (
                <tr key={trader.rank}>
                  <td>
                    <span className={`leaderboard-rank ${rankClasses[trader.rank - 1] || ''}`}>
                      {trader.rank <= 3 ? ['🥇','🥈','🥉'][trader.rank-1] : `#${trader.rank}`}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{trader.name[0]}</div>
                      <span style={{ fontWeight: 600 }}>
                        {trader.name}{userData?.name === trader.name ? ' (You)' : ''}
                      </span>
                    </div>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)' }}>₹{trader.balance.toLocaleString('en-IN')}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--profit)', fontWeight: 600 }}>
                    +₹{trader.pnl.toLocaleString('en-IN')}
                  </td>
                  <td>
                    <span className="badge badge-profit">▲ {trader.pnlPct}%</span>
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
