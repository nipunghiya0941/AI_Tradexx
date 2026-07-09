'use client';
import { useRouter, usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../lib/authContext';
import { searchStocks, tickPrices } from '../lib/marketData';

const NAV_ITEMS = [
  { icon: '🏠', label: 'Home', path: '/home' },
  { icon: '📊', label: 'Markets', path: '/markets' },
  { icon: '💼', label: 'Portfolio', path: '/portfolio' },
  { icon: '⭐', label: 'Watchlist', path: '/watchlist' },
  { icon: '📋', label: 'Orders', path: '/orders' },
  { icon: '🤖', label: 'AI Bot', path: '/bot' },
  { icon: '📰', label: 'News', path: '/news' },
  { icon: '🏆', label: 'Leaderboard', path: '/leaderboard' },
  { icon: '📬', label: 'Inbox', path: '/inbox' },
];

export default function AppLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, userData, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const searchRef = useRef(null);

  // Tick prices every 5 seconds to simulate live data
  useEffect(() => {
    const interval = setInterval(() => {
      tickPrices();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('recentSearches');
    if (saved) setRecentSearches(JSON.parse(saved));
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      const results = searchStocks(searchQuery);
      setSearchResults(results);
      setShowDropdown(true);
    } else {
      setSearchResults([]);
      setShowDropdown(searchQuery === '' && recentSearches.length > 0);
    }
  }, [searchQuery]);

  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function handleSelectStock(symbol) {
    const updated = [symbol, ...recentSearches.filter(s => s !== symbol)].slice(0, 8);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
    setSearchQuery('');
    setShowDropdown(false);
    router.push(`/stock/${symbol}`);
  }

  async function confirmLogout() {
    setShowLogoutModal(false);
    await logout();
    router.push('/');
  }

  const balance = userData?.virtualBalance ?? 1000000;
  const unreadCount = (userData?.inbox || []).filter(m => !m.read).length;

  return (
    <div className="app-layout">
      {/* ---- Logout Confirmation Modal ---- */}
      {showLogoutModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div className="card animate-fadeInUp" style={{ width: 360, textAlign: 'center', padding: 32 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🚪</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Logout se TradeX?</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
              Kya aap sach mein logout karna chahte ho?<br />
              Aapka data safe rahega. 🔒
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => setShowLogoutModal(false)}
              >
                ❌ Cancel
              </button>
              <button
                className="btn btn-sell"
                style={{ flex: 1 }}
                onClick={confirmLogout}
              >
                ✅ Haan, Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- Sidebar ---- */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">📈</div>
          <span className="sidebar-logo-text">TradeX</span>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.path}
              className={`sidebar-nav-item ${pathname === item.path ? 'active' : ''}`}
              onClick={() => router.push(item.path)}
            >
              <span className="sidebar-nav-icon">{item.icon}</span>
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.path === '/inbox' && unreadCount > 0 && (
                <span style={{
                  background: 'var(--accent)', color: 'white',
                  borderRadius: '50%', width: 18, height: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700,
                }}>
                  {unreadCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div style={{ padding: '0 12px', marginBottom: 8 }}>
          <div className="sidebar-balance">
            <div className="sidebar-balance-label">💰 Virtual Balance</div>
            <div className="sidebar-balance-value">
              ₹{balance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Starting: ₹10,00,000
            </div>
          </div>
        </div>

        <button
          className="sidebar-nav-item"
          style={{ margin: '0 12px', color: 'var(--loss)' }}
          onClick={() => setShowLogoutModal(true)}
        >
          <span>🚪</span> Logout
        </button>
      </aside>

      {/* ---- Header ---- */}
      <header className="header">
        <div className="search-container" ref={searchRef}>
          <span className="search-icon">🔍</span>
          <input
            className="search-input"
            type="text"
            placeholder="Search stocks... (RELIANCE, TCS, INFY, HDFC...)"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onFocus={() => setShowDropdown(true)}
          />
          {showDropdown && (
            <div className="search-dropdown">
              {searchQuery === '' && recentSearches.length > 0 && (
                <>
                  <div style={{ padding: '10px 16px 4px', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    🕐 Recent Searches
                  </div>
                  {recentSearches.map(sym => (
                    <div key={sym} className="search-item" onClick={() => handleSelectStock(sym)}>
                      <div className="search-item-left">
                        <span className="search-item-symbol">{sym}</span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Recent</span>
                    </div>
                  ))}
                  <div className="divider" style={{ margin: '4px 0' }} />
                </>
              )}
              {searchResults.map(stock => (
                <div key={stock.symbol} className="search-item" onClick={() => handleSelectStock(stock.symbol)}>
                  <div className="search-item-left">
                    <span className="search-item-symbol">{stock.symbol}</span>
                    <span className="search-item-name">{stock.name}</span>
                  </div>
                  <div className="search-item-right">
                    <div className={`search-item-price ${stock.changePct >= 0 ? 'profit' : 'loss'}`}>
                      ₹{stock.price.toLocaleString('en-IN')}
                    </div>
                    <div className={`badge ${stock.changePct >= 0 ? 'badge-profit' : 'badge-loss'}`} style={{ fontSize: 11 }}>
                      {stock.changePct >= 0 ? '▲' : '▼'} {Math.abs(stock.changePct).toFixed(2)}%
                    </div>
                  </div>
                </div>
              ))}
              {searchQuery.trim() && searchResults.length === 0 && (
                <div style={{ padding: 20, color: 'var(--text-muted)', fontSize: 14, textAlign: 'center' }}>
                  No results for "{searchQuery}"
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-outline btn-sm" style={{ position: 'relative' }} onClick={() => router.push('/inbox')}>
            📬 {unreadCount > 0 && <span className="notif-dot" />}
          </button>
          <div className="avatar">{userData?.name ? userData.name[0].toUpperCase() : 'T'}</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{userData?.name || 'Trader'}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Virtual Trader</span>
          </div>
        </div>
      </header>

      {/* ---- Main Content ---- */}
      <main className="main-content page">
        {children}
      </main>
    </div>
  );
}
