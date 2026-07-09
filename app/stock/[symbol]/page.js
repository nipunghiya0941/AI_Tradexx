'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AppLayout from '../../../components/AppLayout';
import { useAuth } from '../../../lib/authContext';
import { getStockData, getAISignal, calculateEMA } from '../../../lib/marketData';
import { useRealPrices, useStockHistory } from '../../../lib/useRealPrices';

const SIGNAL_CLASS = {
  'STRONG BUY': 'signal-strong-buy',
  'BUY': 'signal-buy',
  'NEUTRAL': 'signal-neutral',
  'SELL': 'signal-sell',
  'STRONG SELL': 'signal-strong-sell',
};

export default function StockPage() {
  const { symbol } = useParams();
  const sym = symbol?.toUpperCase();
  const { user, userData, updateUserData } = useAuth();
  const router = useRouter();
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const [stock, setStock] = useState(null);
  const [aiSignal, setAiSignal] = useState(null);
  const [orderType, setOrderType] = useState('BUY');
  const [orderMode, setOrderMode] = useState('MARKET');
  const [qty, setQty] = useState(1);
  const [limitPrice, setLimitPrice] = useState('');
  const [orderMsg, setOrderMsg] = useState('');
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [activeTab, setActiveTab] = useState('3M');
  const [chartReady, setChartReady] = useState(false);

  // Real price (refreshes every 15s) and real chart history from Yahoo Finance
  const tabRangeMap = { '1W': '5d', '1M': '1mo', '3M': '3mo', '6M': '6mo', '1Y': '1y' };
  const { prices } = useRealPrices(sym ? [sym] : [], 15000);
  const { ohlcv: realOhlcv, loading: histLoading } = useStockHistory(sym, tabRangeMap[activeTab] || '3mo');

  useEffect(() => {
    if (!user) { router.push('/'); return; }
    const mockData = getStockData(sym);
    const realPrice = prices[sym];
    if (realPrice && realPrice.price > 0) {
      setStock({ ...mockData, ...realPrice, symbol: sym });
    } else {
      setStock(mockData);
    }
    if (userData?.watchlist) {
      setInWatchlist(userData.watchlist.includes(sym));
    }
  }, [sym, user, userData?.watchlist, prices]);

  useEffect(() => {
    if (!stock) return;
    const ohlcvToUse = realOhlcv?.length > 0 ? realOhlcv : stock.ohlcv;
    const signal = getAISignal(ohlcvToUse);
    setAiSignal(signal);
  }, [stock, realOhlcv]);

  // Load chart only on client side — uses real Yahoo Finance OHLCV when available
  useEffect(() => {
    if (!stock || !chartRef.current) return;

    let chart = null;
    let ro = null;

    async function initChart() {
      // lightweight-charts v5 API
      const lc = await import('lightweight-charts');
      const { createChart, CandlestickSeries, LineSeries } = lc;

      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }

      chart = createChart(chartRef.current, {
        layout: { background: { color: '#111318' }, textColor: '#8892a4' },
        grid: { vertLines: { color: '#1e2535' }, horzLines: { color: '#1e2535' } },
        crosshair: { mode: 1 },
        rightPriceScale: { borderColor: '#1e2535' },
        timeScale: { borderColor: '#1e2535', timeVisible: true },
        width: chartRef.current.clientWidth,
        height: 340,
      });

      chartInstanceRef.current = chart;

      // Use real Yahoo Finance data if available, fallback to mock
      const ohlcvData = realOhlcv?.length > 0 ? realOhlcv : stock.ohlcv;
      const sliced = ohlcvData.slice(-120);

      // v5: use chart.addSeries(CandlestickSeries, options)
      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#00d4a0', downColor: '#ff4d6d',
        borderUpColor: '#00d4a0', borderDownColor: '#ff4d6d',
        wickUpColor: '#00d4a0', wickDownColor: '#ff4d6d',
      });
      candleSeries.setData(sliced);

      const closes = sliced.map(d => d.close);
      const ema20Data = closes.map((_, i) => ({
        time: sliced[i].time,
        value: calculateEMA(closes.slice(0, i + 1), Math.min(20, i + 1)),
      }));

      // v5: use chart.addSeries(LineSeries, options)
      const ema20Series = chart.addSeries(LineSeries, {
        color: '#6366f1', lineWidth: 1.5, priceLineVisible: false,
      });
      ema20Series.setData(ema20Data);

      chart.timeScale().fitContent();

      ro = new ResizeObserver(() => {
        if (chartRef.current && chart) {
          chart.applyOptions({ width: chartRef.current.clientWidth });
        }
      });
      ro.observe(chartRef.current);
      setChartReady(true);
    }

    initChart();

    return () => {
      if (ro) ro.disconnect();
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [stock, activeTab, realOhlcv]);


  async function handleOrder() {
    if (!user || !userData) return;
    const price = orderMode === 'LIMIT' ? parseFloat(limitPrice) : stock.price;
    if (!price || isNaN(price)) {
      setOrderMsg('❌ Please enter a valid price');
      setOrderSuccess(false);
      return;
    }
    const totalCost = price * qty;

    if (orderType === 'BUY') {
      if (totalCost > userData.virtualBalance) {
        setOrderMsg('❌ Insufficient virtual balance!');
        setOrderSuccess(false);
        return;
      }
      const newBalance = userData.virtualBalance - totalCost;
      const portfolio = { ...(userData.portfolio || {}) };
      if (portfolio[stock.symbol]) {
        const existing = portfolio[stock.symbol];
        const totalQty = existing.qty + qty;
        const avgPrice = (existing.avgPrice * existing.qty + price * qty) / totalQty;
        portfolio[stock.symbol] = { ...existing, qty: totalQty, avgPrice };
      } else {
        portfolio[stock.symbol] = {
          symbol: stock.symbol, name: stock.name, qty, avgPrice: price,
          buyDate: new Date().toISOString(),
        };
      }
      const newOrder = {
        id: Date.now(), type: 'BUY', symbol: stock.symbol, qty, price,
        total: totalCost, mode: orderMode, status: 'EXECUTED',
        date: new Date().toISOString(),
      };
      const inboxMsg = {
        id: Date.now(), title: `✅ Buy Order Executed — ${stock.symbol}`,
        body: `Bought ${qty} shares of ${stock.name} at ₹${price.toFixed(2)}. Total: ₹${totalCost.toFixed(2)}`,
        date: new Date().toISOString(), read: false,
      };
      await updateUserData(user.uid, {
        virtualBalance: newBalance,
        portfolio,
        orders: [...(userData.orders || []), newOrder],
        inbox: [...(userData.inbox || []), inboxMsg],
      });
      setOrderMsg(`✅ Bought ${qty} shares of ${stock.symbol} at ₹${price.toFixed(2)}`);
      setOrderSuccess(true);
    } else {
      const holding = userData.portfolio?.[stock.symbol];
      if (!holding || holding.qty < qty) {
        setOrderMsg('❌ Not enough shares to sell!');
        setOrderSuccess(false);
        return;
      }
      const proceeds = price * qty;
      const newBalance = userData.virtualBalance + proceeds;
      const portfolio = { ...(userData.portfolio || {}) };
      if (holding.qty === qty) {
        delete portfolio[stock.symbol];
      } else {
        portfolio[stock.symbol] = { ...holding, qty: holding.qty - qty };
      }
      const pnl = (price - holding.avgPrice) * qty;
      const newOrder = {
        id: Date.now(), type: 'SELL', symbol: stock.symbol, qty, price,
        total: proceeds, mode: orderMode, status: 'EXECUTED',
        date: new Date().toISOString(),
      };
      const inboxMsg = {
        id: Date.now(), title: `🔴 Sell Order Executed — ${stock.symbol}`,
        body: `Sold ${qty} shares of ${stock.name} at ₹${price.toFixed(2)}. P&L: ${pnl >= 0 ? '+' : ''}₹${pnl.toFixed(2)}`,
        date: new Date().toISOString(), read: false,
      };
      await updateUserData(user.uid, {
        virtualBalance: newBalance,
        portfolio,
        orders: [...(userData.orders || []), newOrder],
        inbox: [...(userData.inbox || []), inboxMsg],
      });
      setOrderMsg(`✅ Sold ${qty} shares of ${stock.symbol} at ₹${price.toFixed(2)}`);
      setOrderSuccess(true);
    }
  }

  async function toggleWatchlist() {
    if (!user) return;
    const sym = stock.symbol;
    const list = userData?.watchlist || [];
    const updated = list.includes(sym) ? list.filter(s => s !== sym) : [...list, sym];
    await updateUserData(user.uid, { watchlist: updated });
    setInWatchlist(!inWatchlist);
  }

  if (!user) return null;

  if (!stock) return (
    <AppLayout>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 36 }}>📊</div>
        <div style={{ color: 'var(--text-secondary)' }}>Loading stock data...</div>
      </div>
    </AppLayout>
  );

  const holding = userData?.portfolio?.[stock.symbol];
  const isUp = stock.change >= 0;

  return (
    <AppLayout>
      <div className="page">
        {/* Back */}
        <button className="btn btn-outline btn-sm" style={{ marginBottom: 16 }} onClick={() => router.back()}>
          ← Back
        </button>

        {/* Stock Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 28, fontWeight: 900 }}>{stock.symbol}</h1>
              <span style={{ padding: '4px 10px', background: 'var(--accent-subtle)', color: 'var(--accent-hover)', borderRadius: 'var(--radius-full)', fontSize: 12, fontWeight: 600 }}>
                {stock.exchange}
              </span>
              {aiSignal && (
                <span className={`signal-badge ${SIGNAL_CLASS[aiSignal.signal]}`}>
                  🤖 {aiSignal.signal}
                </span>
              )}
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>{stock.name} • {stock.sector}</div>
          </div>
          <button className="btn btn-outline" onClick={toggleWatchlist}>
            {inWatchlist ? '⭐ In Watchlist' : '☆ Add to Watchlist'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24 }}>
          {/* Left: Chart + Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            {/* Price */}
            <div className="card" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 36, fontWeight: 900, fontFamily: 'var(--font-mono)', color: isUp ? 'var(--profit)' : 'var(--loss)' }}>
                  ₹{stock.price.toLocaleString('en-IN')}
                </span>
                <span className={`badge ${isUp ? 'badge-profit' : 'badge-loss'}`} style={{ fontSize: 14 }}>
                  {isUp ? '▲' : '▼'} ₹{Math.abs(stock.change).toFixed(2)} ({Math.abs(stock.changePct).toFixed(2)}%)
                </span>
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>
                Prev Close: ₹{stock.prevClose.toLocaleString('en-IN')} | Vol: {stock.volume}
              </div>
            </div>

            {/* Chart */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>📈 Price Chart (Candlestick + EMA20)</span>
                <div className="tabs">
                  {['1W', '1M', '3M', '6M', '1Y'].map(t => (
                    <button key={t} className={`tab ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>{t}</button>
                  ))}
                </div>
              </div>
              <div ref={chartRef} style={{ width: '100%', height: 340 }} />
            </div>

            {/* AI Signal */}
            {aiSignal && (
              <div className="card">
                <div className="card-header" style={{ marginBottom: 12 }}>
                  <span className="card-title">🤖 AI Signal Analysis</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', fontSize: 13 }}>
                    Confidence: {aiSignal.confidence}%
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                  {[
                    { label: 'RSI', value: aiSignal.rsi?.toFixed(1), color: aiSignal.rsi < 30 ? 'var(--profit)' : aiSignal.rsi > 70 ? 'var(--loss)' : 'var(--text-secondary)' },
                    { label: 'EMA20', value: '₹' + aiSignal.ema20?.toFixed(0), color: stock.price > aiSignal.ema20 ? 'var(--profit)' : 'var(--loss)' },
                    { label: 'MACD', value: aiSignal.histogram > 0 ? 'Bullish' : 'Bearish', color: aiSignal.histogram > 0 ? 'var(--profit)' : 'var(--loss)' },
                  ].map(item => (
                    <div key={item.label} style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', padding: '8px 14px', flex: 1, textAlign: 'center', minWidth: 80 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{item.label}</div>
                      <div style={{ fontWeight: 700, color: item.color, fontSize: 14 }}>{item.value}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {aiSignal.reasons?.map((r, i) => (
                    <div key={i} style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 8 }}>
                      <span>•</span><span>{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stock Info */}
            <div className="card">
              <div className="card-title" style={{ marginBottom: 14 }}>📋 Stock Details</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
                {[
                  { label: 'Open', value: '₹' + stock.open.toLocaleString('en-IN') },
                  { label: 'Day High', value: '₹' + stock.high.toLocaleString('en-IN') },
                  { label: 'Day Low', value: '₹' + stock.low.toLocaleString('en-IN') },
                  { label: 'Prev Close', value: '₹' + stock.prevClose.toLocaleString('en-IN') },
                  { label: 'Market Cap', value: stock.marketCap },
                  { label: 'P/E Ratio', value: stock.pe },
                  { label: '52W High', value: '₹' + stock.week52High.toLocaleString('en-IN') },
                  { label: '52W Low', value: '₹' + stock.week52Low.toLocaleString('en-IN') },
                ].map(item => (
                  <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{item.label}</span>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Buy/Sell Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Holding Info */}
            {holding && (
              <div className="card" style={{ borderLeft: '3px solid var(--profit)' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--profit)', marginBottom: 10 }}>📦 Your Position</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[
                    { label: 'Qty', value: holding.qty },
                    { label: 'Avg Price', value: '₹' + holding.avgPrice.toFixed(2) },
                    { label: 'Invested', value: '₹' + (holding.qty * holding.avgPrice).toFixed(0) },
                    { label: 'P&L', value: `${(stock.price - holding.avgPrice) * holding.qty >= 0 ? '+' : ''}₹${((stock.price - holding.avgPrice) * holding.qty).toFixed(0)}`, color: (stock.price - holding.avgPrice) >= 0 ? 'var(--profit)' : 'var(--loss)' },
                  ].map(item => (
                    <div key={item.label} style={{ background: 'var(--bg-secondary)', padding: '8px 10px', borderRadius: 'var(--radius-md)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>{item.label}</div>
                      <div style={{ fontWeight: 700, color: item.color || 'var(--text-primary)', fontSize: 14 }}>{item.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Order Panel */}
            <div className="card" style={{ position: 'sticky', top: 88 }}>
              <div className="card-title" style={{ marginBottom: 16 }}>Place Order</div>

              {/* Buy/Sell */}
              <div className="order-tabs" style={{ marginBottom: 14 }}>
                <button className={`order-tab ${orderType === 'BUY' ? 'active-buy' : ''}`} onClick={() => setOrderType('BUY')}>🟢 BUY</button>
                <button className={`order-tab ${orderType === 'SELL' ? 'active-sell' : ''}`} onClick={() => setOrderType('SELL')}>🔴 SELL</button>
              </div>

              {/* Order Mode */}
              <div className="tabs" style={{ marginBottom: 14 }}>
                {['MARKET', 'LIMIT', 'REMINDER'].map(m => (
                  <button key={m} className={`tab ${orderMode === m ? 'active' : ''}`} onClick={() => setOrderMode(m)} style={{ fontSize: 11 }}>
                    {m}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {orderMode === 'MARKET' && (
                  <div className="input-group">
                    <label className="input-label">Market Price</label>
                    <input className="input" value={'₹' + stock.price.toLocaleString('en-IN')} readOnly style={{ color: 'var(--text-muted)' }} />
                  </div>
                )}
                {(orderMode === 'LIMIT' || orderMode === 'REMINDER') && (
                  <div className="input-group">
                    <label className="input-label">{orderMode === 'LIMIT' ? 'Limit Price (₹)' : 'Alert Price (₹)'}</label>
                    <input className="input" type="number" placeholder={stock.price.toFixed(2)} value={limitPrice} onChange={e => setLimitPrice(e.target.value)} />
                    {orderMode === 'REMINDER' && (
                      <div style={{ fontSize: 12, color: 'var(--info)', marginTop: 4 }}>
                        📱 Notification will appear in your Inbox when price hits this level
                      </div>
                    )}
                  </div>
                )}

                {orderMode !== 'REMINDER' && (
                  <div className="input-group">
                    <label className="input-label">Quantity</label>
                    <input className="input" type="number" min="1" value={qty} onChange={e => setQty(Math.max(1, parseInt(e.target.value) || 1))} />
                  </div>
                )}

                {orderMode !== 'REMINDER' && (
                  <div style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Total</span>
                      <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        ₹{((orderMode === 'LIMIT' ? parseFloat(limitPrice) || stock.price : stock.price) * qty).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Balance</span>
                      <span style={{ fontWeight: 700, color: 'var(--profit)', fontFamily: 'var(--font-mono)' }}>
                        ₹{(userData?.virtualBalance || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>
                )}

                {orderMsg && (
                  <div style={{
                    background: orderSuccess ? 'var(--profit-subtle)' : 'var(--loss-subtle)',
                    border: `1px solid ${orderSuccess ? 'var(--profit)' : 'var(--loss)'}`,
                    borderRadius: 'var(--radius-md)', padding: '10px 14px',
                    fontSize: 13, color: orderSuccess ? 'var(--profit)' : 'var(--loss)',
                  }}>
                    {orderMsg}
                  </div>
                )}

                {orderMode !== 'REMINDER' ? (
                  <button
                    className={`btn btn-lg ${orderType === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
                    style={{ width: '100%' }}
                    onClick={handleOrder}
                  >
                    {orderType === 'BUY' ? '🟢 Buy Now' : '🔴 Sell Now'}
                  </button>
                ) : (
                  <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => {
                    setOrderMsg('🔔 Price alert set for ₹' + limitPrice);
                    setOrderSuccess(true);
                  }}>
                    🔔 Set Price Alert
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
