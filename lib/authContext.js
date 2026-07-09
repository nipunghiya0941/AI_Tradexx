'use client';
import { createContext, useContext, useEffect, useState } from 'react';

// ✅ 100% localStorage-based auth — No Firebase, No API key needed!
const AuthContext = createContext({});

const STORAGE_KEY = 'tradex_users';
const SESSION_KEY = 'tradex_session';

function getUsers() {
  if (typeof window === 'undefined') return {};
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

function getSession() {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

function saveSession(uid) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(uid));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function generateUid() {
  return 'user_' + Math.random().toString(36).substr(2, 9) + Date.now();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userData, setUserDataState] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore session from localStorage
    const uid = getSession();
    if (uid) {
      const users = getUsers();
      if (users[uid]) {
        setUser({ uid });
        setUserDataState(users[uid]);
      }
    }
    setLoading(false);
  }, []);

  async function register(name, email, password) {
    const users = getUsers();
    // Check if email already exists
    const existing = Object.values(users).find(u => u.email === email);
    if (existing) throw new Error('Email already registered. Please login.');

    const uid = generateUid();
    const newUser = {
      uid,
      name,
      email,
      password, // stored locally only
      virtualBalance: 1000000, // ₹10,00,000
      portfolio: {},
      watchlist: [],
      orders: [],
      inbox: [{
        id: Date.now(),
        title: '🎉 Welcome to TradeX!',
        body: `Hi ${name}! Your account is ready. You have ₹10,00,000 virtual balance to start trading. Go explore the markets!`,
        date: new Date().toISOString(),
        read: false,
      }],
      totalInvested: 0,
      joinedAt: new Date().toISOString(),
    };
    users[uid] = newUser;
    saveUsers(users);
    saveSession(uid);
    setUser({ uid });
    setUserDataState(newUser);
    return { user: { uid } };
  }

  async function login(email, password) {
    const users = getUsers();
    const found = Object.values(users).find(u => u.email === email && u.password === password);
    if (!found) throw new Error('Invalid email or password.');
    saveSession(found.uid);
    setUser({ uid: found.uid });
    setUserDataState(found);
    return { user: { uid: found.uid } };
  }

  async function logout() {
    clearSession();
    setUser(null);
    setUserDataState(null);
  }

  async function updateUserData(uid, data) {
    const users = getUsers();
    if (!users[uid]) return;
    const updated = { ...users[uid], ...data };
    users[uid] = updated;
    saveUsers(users);
    setUserDataState(updated);
  }

  async function fetchUserData(uid) {
    const users = getUsers();
    if (users[uid]) setUserDataState(users[uid]);
  }

  return (
    <AuthContext.Provider value={{ user, userData, loading, register, login, logout, updateUserData, fetchUserData }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
