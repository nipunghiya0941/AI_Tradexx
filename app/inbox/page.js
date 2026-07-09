'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '../../components/AppLayout';
import { useAuth } from '../../lib/authContext';

export default function InboxPage() {
  const { user, userData, updateUserData, loading } = useAuth();
  const router = useRouter();
  useEffect(() => { if (!loading && !user) router.push('/'); }, [user, loading]);
  if (loading || !user) return null;
  const inbox = [...(userData?.inbox || [])].reverse();
  async function markRead(id) {
    const updated = (userData.inbox || []).map(m => m.id === id ? { ...m, read: true } : m);
    await updateUserData(user.uid, { inbox: updated });
  }
  return (
    <AppLayout>
      <div className="page">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>📬 Inbox</h1>
          <span style={{ background: 'var(--accent-subtle)', color: 'var(--accent-hover)', padding: '4px 12px', borderRadius: 'var(--radius-full)', fontSize: 13, fontWeight: 600 }}>
            {inbox.filter(m => !m.read).length} unread
          </span>
        </div>
        {inbox.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📬</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No Messages</div>
            <div style={{ color: 'var(--text-secondary)' }}>Trade confirmations and alerts will appear here</div>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            {inbox.map(msg => (
              <div key={msg.id} className={`inbox-item ${!msg.read ? 'unread' : ''}`} onClick={() => markRead(msg.id)}>
                <div style={{ fontSize: 24 }}>{msg.title.startsWith('✅') ? '✅' : msg.title.startsWith('🔴') ? '🔴' : msg.title.startsWith('🤖') ? '🤖' : '📩'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: msg.read ? 400 : 700, fontSize: 14, marginBottom: 4 }}>
                    {msg.title.replace(/^[^\s]+\s/, '')}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{msg.body}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(msg.date).toLocaleString('en-IN')}
                  </div>
                </div>
                {!msg.read && <div className="notif-dot" style={{ position: 'static' }} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
