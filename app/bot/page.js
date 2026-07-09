'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';
import { getStockData, getAISignal, updateRealPriceCache } from '../../lib/marketData';

const BOT_STOCKS = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'WIPRO', 'ZOMATO', 'ADANIPORTS', 'BAJFINANCE'];

const STRATEGIES = {
  Conservative: { rsiLow: 25, rsiHigh: 75, minConf: 80, targetPct: 3, stopLossPct: 1.5, label: 'Low risk', emoji: '🛡️' },
  Moderate:     { rsiLow: 30, rsiHigh: 70, minConf: 70, targetPct: 5, stopLossPct: 2.5, label: 'Balanced',  emoji: '⚖️' },
  Aggressive:   { rsiLow: 35, rsiHigh: 65, minConf: 60, targetPct: 8, stopLossPct: 4.0, label: 'High risk', emoji: '⚡' },
};

// Estimate sell time based on strategy (hours)
function estimateSellTime(strategy, signal) {
  const base = { Conservative: 8, Moderate: 4, Aggressive: 2 };
  const hrs = base[strategy] || 4;
  const sellAt = new Date(Date.now() + hrs * 60 * 60 * 1000);
  return sellAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function BotPage() {
  const { user, userData, updateUserData, loading } = useAuth();
  const router = useRouter();
  const [botActive, setBotActive] = useState(false);
  const [strategy, setStrategy] = useState('Moderate');
  const [logs, setLogs] = useState([]);
  const [scanning, setScanning] = useState(false);
  const intervalRef = useRef(null);
  const userDataRef = useRef(userData);

  // Keep ref up to date to avoid stale closures in interval
  useEffect(() => { userDataRef.current = userData; }, [userData]);

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading]);

  useEffect(() => {
    if (botActive) {
      intervalRef.current = setInterval(runBot, 8000);
      addLog(`🤖 Bot started — Strategy: ${strategy}`, 'info');
    } else {
      clearInterval(intervalRef.current);
      if (logs.length > 0) addLog('⏹️ Bot stopped.', 'info');
    }
    return () => clearInterval(intervalRef.current);
  }, [botActive, strategy]);

  function addLog(msg, type = 'info') {
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs(prev => [{ msg, type, time: now }, ...prev].slice(0, 60));
  }

  async function runBot() {
    const currentData = userDataRef.current;
    if (!currentData) return;
    setScanning(true);
    const strat = STRATEGIES[strategy];
    const symbol = BOT_STOCKS[Math.floor(Math.random() * BOT_STOCKS.length)];

    // ✅ Fetch real NSE price before deciding
    try {
      const res = await fetch(`/api/stocks?symbols=${symbol}&type=quote`);
      const data = await res.json();
      if (data.success && data.quotes) updateRealPriceCache(data.quotes);
    } catch (e) { /* use cached/mock if fetch fails */ }

    const stock = getStockData(symbol);
    const signal = getAISignal(stock.ohlcv);

    const targetPrice = parseFloat((stock.price * (1 + strat.targetPct / 100)).toFixed(2));
    const stopLoss   = parseFloat((stock.price * (1 - strat.stopLossPct / 100)).toFixed(2));
    const sellTime   = estimateSellTime(strategy, signal);

    setTimeout(() => setScanning(false), 1000);

    if (signal.confidence < strat.minConf) {
      addLog(`📊 ${symbol}: Confidence ${signal.confidence}% — too low, skipping`, 'skip');
      return;
    }

    const qty = Math.max(1, Math.floor((currentData.virtualBalance * 0.02) / stock.price));

    if ((signal.signal === 'STRONG BUY' || signal.signal === 'BUY') && signal.rsi < strat.rsiHigh) {
      const cost = stock.price * qty;
      const expectedProfit = parseFloat(((targetPrice - stock.price) * qty).toFixed(2));

      if (cost > currentData.virtualBalance) {
        addLog(`💰 ${symbol}: Insufficient balance — skipping`, 'skip');
        return;
      }

      const portfolio = { ...(currentData.portfolio || {}) };
      const existing = portfolio[symbol];
      if (existing) {
        const totalQty = existing.qty + qty;
        portfolio[symbol] = {
          ...existing, qty: totalQty,
          avgPrice: (existing.avgPrice * existing.qty + stock.price * qty) / totalQty,
          targetPrice, stopLoss, sellTime,
          expectedProfitPct: strat.targetPct,
        };
      } else {
        portfolio[symbol] = {
          symbol, name: stock.name, qty,
          avgPrice: stock.price,
          buyDate: new Date().toISOString(),
          targetPrice, stopLoss, sellTime,
          expectedProfitPct: strat.targetPct,
          botManaged: true,
        };
      }

      const order = {
        id: Date.now(), type: 'BOT_BUY', symbol, qty,
        price: stock.price, total: cost, mode: 'BOT',
        targetPrice, stopLoss, expectedProfit,
        status: 'EXECUTED', date: new Date().toISOString(),
      };

      const inboxMsg = {
        id: Date.now(),
        title: `🤖 Bot Bought ${symbol}`,
        body: `Bought ${qty} shares @ ₹${stock.price.toFixed(2)} | 🎯 Target: ₹${targetPrice} (+${strat.targetPct}%) | 🛑 Stop Loss: ₹${stopLoss} | ⏰ Sell by ~${sellTime} | Expected Profit: +₹${expectedProfit}`,
        date: new Date().toISOString(), read: false,
      };

      await updateUserData(user.uid, {
        virtualBalance: currentData.virtualBalance - cost,
        portfolio,
        orders: [...(currentData.orders || []), order],
        inbox: [...(currentData.inbox || []), inboxMsg],
      });

      addLog(`🟢 BOT BUY ${qty}x ${symbol} @ ₹${stock.price.toFixed(2)} | 🎯 Target: ₹${targetPrice} | 📈 Exp. Profit: +₹${expectedProfit}`, 'buy');

    } else if ((signal.signal === 'STRONG SELL' || signal.signal === 'SELL') && signal.rsi > strat.rsiLow) {
      const holding = currentData.portfolio?.[symbol];
      if (!holding || holding.qty === 0) {
        addLog(`📊 ${symbol}: No holdings to sell`, 'skip');
        return;
      }
      const sellQty = Math.min(qty, holding.qty);
      const proceeds = stock.price * sellQty;
      const pnl = (stock.price - holding.avgPrice) * sellQty;
      const pnlPct = ((stock.price - holding.avgPrice) / holding.avgPrice * 100).toFixed(2);

      const portfolio = { ...(currentData.portfolio || {}) };
      if (holding.qty <= sellQty) delete portfolio[symbol];
      else portfolio[symbol] = { ...holding, qty: holding.qty - sellQty };

      const order = {
        id: Date.now(), type: 'BOT_SELL', symbol, qty: sellQty,
        price: stock.price, total: proceeds, mode: 'BOT',
        pnl, status: 'EXECUTED', date: new Date().toISOString(),
      };
      const inboxMsg = {
        id: Date.now(),
        title: `🤖 Bot Sold ${symbol}`,
        body: `Sold ${sellQty} shares @ ₹${stock.price.toFixed(2)} | P&L: ${pnl >= 0 ? '+' : ''}₹${pnl.toFixed(2)} (${pnlPct}%) | Signal: ${signal.signal}`,
        date: new Date().toISOString(), read: false,
      };

      await updateUserData(user.uid, {
        virtualBalance: currentData.virtualBalance + proceeds,
        portfolio,
        orders: [...(currentData.orders || []), order],
        inbox: [...(currentData.inbox || []), inboxMsg],
      });

      addLog(`🔴 BOT SELL ${sellQty}x ${symbol} @ ₹${stock.price.toFixed(2)} | P&L: ${pnl >= 0 ? '+' : ''}₹${pnl.toFixed(2)} (${pnlPct}%)`, 'sell');

    } else {
      addLog(`⏸️ ${symbol}: ${signal.signal} — RSI ${signal.rsi?.toFixed(1)}, Conf ${signal.confidence}% — Holding`, 'skip');
    }
  }

  async function manualSell(symbol) {
    const currentData = userDataRef.current;
    if (!currentData) return;
    const holding = currentData.portfolio?.[symbol];
    if (!holding) return;
    const stock = getStockData(symbol);
    const proceeds = stock.price * holding.qty;
    const pnl = (stock.price - holding.avgPrice) * holding.qty;
    const pnlPct = ((stock.price - holding.avgPrice) / holding.avgPrice * 100).toFixed(2);

    const portfolio = { ...(currentData.portfolio || {}) };
    delete portfolio[symbol];

    const order = {
      id: Date.now(), type: 'MANUAL_SELL', symbol, qty: holding.qty,
      price: stock.price, total: proceeds, mode: 'MANUAL',
      pnl, status: 'EXECUTED', date: new Date().toISOString(),
    };
    const inboxMsg = {
      id: Date.now(),
      title: `✅ Manual Sell — ${symbol}`,
      body: `Sold ${holding.qty} shares @ ₹${stock.price.toFixed(2)} | P&L: ${pnl >= 0 ? '+' : ''}₹${pnl.toFixed(2)} (${pnlPct}%)`,
      date: new Date().toISOString(), read: false,
    };
    await updateUserData(user.uid, {
      virtualBalance: currentData.virtualBalance + proceeds,
      portfolio,
      orders: [...(currentData.orders || []), order],
      inbox: [...(currentData.inbox || []), inboxMsg],
    });
    addLog(`✅ MANUAL SELL ${holding.qty}x ${symbol} @ ₹${stock.price.toFixed(2)} | P&L: ${pnl >= 0 ? '+' : ''}₹${pnl.toFixed(2)}`, 'sell');
  }

  if (loading || !user) return null;

  const strat = STRATEGIES[strategy];
  const botHoldings = Object.values(userData?.portfolio || {}).filter(h => h.botManaged);
  const totalBotPnL = botHoldings.reduce((acc, h) => {
    const stock = getStockData(h.symbol);
    return acc + (stock.price - h.avgPrice) * h.qty;
  }, 0);

  return (
    <AppLayout>
      <div className="page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800 }}>🤖 AI Trading Bot</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
              Auto buy/sell using RSI, MACD & EMA signals — Virtual money only
            </p>
          </div>
          <button
            className="btn btn-outline"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
            onClick={() => { addLog('🔄 Manual scan triggered...', 'info'); runBot(); }}
          >
            {scanning ? '⏳ Scanning...' : '🔄 Refresh / Scan Now'}
          </button>
        </div>

        {/* Stats Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Bot Status', value: botActive ? '🟢 Running' : '🔴 Stopped', color: botActive ? 'var(--profit)' : 'var(--loss)' },
            { label: 'Strategy', value: `${strat.emoji} ${strategy}`, color: 'var(--accent-hover)' },
            { label: 'Bot Holdings', value: botHoldings.length + ' stocks', color: 'var(--text-primary)' },
            { label: 'Bot P&L', value: `${totalBotPnL >= 0 ? '+' : ''}₹${totalBotPnL.toFixed(0)}`, color: totalBotPnL >= 0 ? 'var(--profit)' : 'var(--loss)' },
          ].map(stat => (
            <div key={stat.label} className="card" style={{ padding: '14px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>{stat.label}</div>
              <div style={{ fontWeight: 700, fontSize: 16, color: stat.color }}>{stat.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 24 }}>
          {/* Left: Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Bot Toggle */}
            <div className="card" style={{ borderLeft: `3px solid ${botActive ? 'var(--profit)' : 'var(--border)'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>Bot Status</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <div className={`bot-status-dot ${botActive ? '' : 'inactive'}`} />
                    <span style={{ fontSize: 13, color: botActive ? 'var(--profit)' : 'var(--text-muted)' }}>
                      {botActive ? `Running — scanning every 8s` : 'Stopped'}
                    </span>
                  </div>
                </div>
                <label className="toggle-switch">
                  <input type="checkbox" checked={botActive} onChange={e => setBotActive(e.target.checked)} />
                  <span className="toggle-slider" />
                </label>
              </div>
              <div style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
                {botActive
                  ? `✅ Auto buy & sell is ON. Bot will buy when RSI < ${strat.rsiLow} and sell when RSI > ${strat.rsiHigh}`
                  : '⚡ Toggle ON to start auto trading with virtual money'}
              </div>
            </div>

            {/* Strategy */}
            <div className="card">
              <div className="card-title" style={{ marginBottom: 14 }}>Trading Strategy</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {Object.entries(STRATEGIES).map(([s, cfg]) => (
                  <button key={s} onClick={() => setStrategy(s)} style={{
                    padding: '14px 16px', textAlign: 'left', cursor: 'pointer',
                    background: strategy === s ? 'var(--accent-subtle)' : 'var(--bg-secondary)',
                    border: `1px solid ${strategy === s ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-md)', transition: 'all 0.2s', fontFamily: 'var(--font-sans)',
                  }}>
                    <div style={{ fontWeight: 700, color: strategy === s ? 'var(--accent-hover)' : 'var(--text-primary)', fontSize: 14, marginBottom: 6 }}>
                      {cfg.emoji} {s}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                      {[
                        { label: 'Buy RSI', value: `< ${cfg.rsiLow}` },
                        { label: 'Sell RSI', value: `> ${cfg.rsiHigh}` },
                        { label: '🎯 Target', value: `+${cfg.targetPct}%` },
                        { label: '🛑 Stop Loss', value: `-${cfg.stopLossPct}%` },
                      ].map(item => (
                        <div key={item.label} style={{ fontSize: 12 }}>
                          <span style={{ color: 'var(--text-muted)' }}>{item.label}: </span>
                          <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* How it works */}
            <div className="card">
              <div className="card-title" style={{ marginBottom: 14 }}>ℹ️ Auto vs Manual Sell</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ background: 'var(--profit-subtle)', border: '1px solid rgba(0,212,160,0.3)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: 13 }}>
                  <strong style={{ color: 'var(--profit)' }}>🤖 Auto Sell (Bot ON):</strong>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                    Bot automatically sells when RSI crosses {strat.rsiHigh} or target hit
                  </div>
                </div>
                <div style={{ background: 'var(--accent-subtle)', border: '1px solid rgba(99,102,241,0.3)', borderRadius: 'var(--radius-md)', padding: '10px 14px', fontSize: 13 }}>
                  <strong style={{ color: 'var(--accent-hover)' }}>✋ Manual Sell:</strong>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                    Click "Sell Now" on any bot position below to manually exit anytime
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right side — positions + log */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Bot Active Positions */}
            {botHoldings.length > 0 && (
              <div className="card">
                <div className="card-header" style={{ marginBottom: 16 }}>
                  <span className="card-title">📦 Bot Active Positions</span>
                  <span className="badge badge-profit">{botHoldings.length} open</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {botHoldings.map(h => {
                    const stock = getStockData(h.symbol);
                    const pnl = (stock.price - h.avgPrice) * h.qty;
                    const pnlPct = ((stock.price - h.avgPrice) / h.avgPrice * 100).toFixed(2);
                    const isProfit = pnl >= 0;
                    const targetHit = stock.price >= (h.targetPrice || Infinity);
                    const stopHit = stock.price <= (h.stopLoss || 0);

                    return (
                      <div key={h.symbol} style={{
                        background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)',
                        padding: 16, border: `1px solid ${targetHit ? 'var(--profit)' : stopHit ? 'var(--loss)' : 'var(--border)'}`,
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: 16 }}>{h.symbol}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{h.name} • {h.qty} shares</div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            {targetHit && <span className="badge badge-profit">🎯 Target Hit!</span>}
                            {stopHit && <span className="badge badge-loss">🛑 Stop Loss!</span>}
                            <button className="btn btn-sell btn-sm" onClick={() => manualSell(h.symbol)}>
                              ✋ Sell Now
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                          {[
                            { label: '💰 Buy Price', value: `₹${h.avgPrice?.toFixed(2)}`, color: 'var(--text-primary)' },
                            { label: '📊 Current', value: `₹${stock.price?.toLocaleString('en-IN')}`, color: isProfit ? 'var(--profit)' : 'var(--loss)' },
                            { label: '🎯 Target Price', value: `₹${h.targetPrice?.toFixed(2)}`, color: 'var(--profit)' },
                            { label: '🛑 Stop Loss', value: `₹${h.stopLoss?.toFixed(2)}`, color: 'var(--loss)' },
                          ].map(item => (
                            <div key={item.label} style={{ textAlign: 'center', background: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', padding: '8px' }}>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{item.label}</div>
                              <div style={{ fontWeight: 700, fontSize: 13, color: item.color }}>{item.value}</div>
                            </div>
                          ))}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 10 }}>
                          <div style={{ textAlign: 'center', background: isProfit ? 'var(--profit-subtle)' : 'var(--loss-subtle)', borderRadius: 'var(--radius-md)', padding: '8px', border: `1px solid ${isProfit ? 'rgba(0,212,160,0.3)' : 'rgba(255,77,109,0.3)'}` }}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>📈 Current P&L</div>
                            <div style={{ fontWeight: 800, fontSize: 14, color: isProfit ? 'var(--profit)' : 'var(--loss)' }}>
                              {isProfit ? '+' : ''}₹{pnl.toFixed(0)} ({pnlPct}%)
                            </div>
                          </div>
                          <div style={{ textAlign: 'center', background: 'var(--profit-subtle)', borderRadius: 'var(--radius-md)', padding: '8px' }}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>🎯 Expected Profit</div>
                            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--profit)' }}>
                              +₹{((h.targetPrice - h.avgPrice) * h.qty).toFixed(0)} (+{h.expectedProfitPct}%)
                            </div>
                          </div>
                          <div style={{ textAlign: 'center', background: 'var(--bg-primary)', borderRadius: 'var(--radius-md)', padding: '8px' }}>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>⏰ Est. Sell Time</div>
                            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--accent-hover)' }}>{h.sellTime || '—'}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Activity Log */}
            <div className="card" style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div className="card-title">📋 Bot Activity Log</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => { addLog('🔄 Manual scan triggered...', 'info'); runBot(); }}>
                    🔄 Scan
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => setLogs([])}>Clear</button>
                </div>
              </div>

              {logs.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 40, color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🤖</div>
                  <div style={{ fontSize: 14, textAlign: 'center' }}>
                    Toggle bot ON ya "Scan Now" click karo to see activity
                  </div>
                </div>
              ) : (
                <div style={{ overflowY: 'auto', maxHeight: 420 }}>
                  {logs.map((log, i) => (
                    <div key={i} className="bot-log-item" style={{
                      borderLeft: `3px solid ${log.type === 'buy' ? 'var(--profit)' : log.type === 'sell' ? 'var(--loss)' : 'var(--border)'}`,
                      paddingLeft: 12, marginBottom: 6,
                    }}>
                      <span className="bot-log-time">{log.time}</span>
                      <span style={{ color: log.type === 'buy' ? 'var(--profit)' : log.type === 'sell' ? 'var(--loss)' : 'var(--text-secondary)', fontSize: 13 }}>
                        {log.msg}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
