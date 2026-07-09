'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';

const MOCK_NEWS = [
  { id: 1, title: 'Reliance Industries Q4 Results: Net Profit Jumps 12% YoY', desc: 'Reliance Industries reported strong quarterly results with consolidated net profit rising 12% year-on-year driven by Jio and retail segments.', time: '2h ago', tag: 'RELIANCE', source: 'Economic Times' },
  { id: 2, title: 'Nifty 50 Hits New All-Time High Amid Global Rally', desc: 'Indian benchmark indices surged to record highs as global markets rallied on hopes of US Federal Reserve rate cuts in 2024.', time: '3h ago', tag: 'NIFTY50', source: 'Mint' },
  { id: 3, title: 'TCS Wins $250 Million Deal with European Bank', desc: 'Tata Consultancy Services secured a multi-year IT transformation deal with a major European financial institution.', time: '5h ago', tag: 'TCS', source: 'NDTV Profit' },
  { id: 4, title: 'RBI Keeps Repo Rate Unchanged at 6.5%', desc: 'The Reserve Bank of India\'s Monetary Policy Committee voted unanimously to keep the benchmark interest rate unchanged at 6.5%.', time: '6h ago', tag: 'BANKING', source: 'Business Standard' },
  { id: 5, title: 'Zomato Reports First-Ever Quarterly Profit', desc: 'Food delivery giant Zomato posted its first quarterly net profit of ₹35 crore, a major milestone for the company.', time: '8h ago', tag: 'ZOMATO', source: 'Reuters' },
  { id: 6, title: 'Infosys Raises FY25 Revenue Growth Guidance', desc: 'Infosys raised its full-year revenue growth guidance to 3-4% in constant currency terms, citing strong deal wins.', time: '10h ago', tag: 'INFY', source: 'Bloomberg' },
  { id: 7, title: 'Tata Steel Eyes Expansion in Green Steel Production', desc: 'Tata Steel announced plans to invest ₹15,000 crore in green steel production facilities over the next 5 years.', time: '12h ago', tag: 'TATASTEEL', source: 'Financial Express' },
  { id: 8, title: 'HDFC Bank Launches AI-Powered Personal Finance Tool', desc: 'HDFC Bank unveiled an AI-driven personal finance management tool for its mobile banking application.', time: '1d ago', tag: 'HDFCBANK', source: 'Tech Circle' },
];

export default function NewsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);
  if (loading || !user) return null;
  return (
    <AppLayout>
      <div className="page">
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 24 }}>📰 Market News</h1>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {MOCK_NEWS.map(news => (
            <div key={news.id} className="news-card">
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span className="tag tag-trending">{news.tag}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{news.source} • {news.time}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6, lineHeight: 1.4 }}>{news.title}</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{news.desc}</div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => router.push(`/stock/${news.tag}`)}>
                View Stock →
              </button>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
