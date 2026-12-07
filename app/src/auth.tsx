import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { api, setToken, setUnauthorizedHandler } from './api';

type User = { email: string };
type Session = { token: string; user: User };

const SESSION_KEY = 'session';

const AuthContext = createContext<{
  user: User | null;
  restoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(true);

  const clear = async () => {
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync(SESSION_KEY);
  };

  // On launch: restore the saved session right away (works offline), then confirm it with the server.
  // If the server says it's no longer valid (401), the handler logs out.
  useEffect(() => {
    setUnauthorizedHandler(clear);
    (async () => {
      const saved = await SecureStore.getItemAsync(SESSION_KEY).catch(() => null);
      if (saved) {
        const session: Session = JSON.parse(saved);
        setToken(session.token);
        setUser(session.user);
        api('/auth/me').catch(() => {}); // a 401 logs out; a network error keeps the session
      }
      setRestoring(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const session = await api<Session>('/auth/login', { method: 'POST', body: { email, password } });
    setToken(session.token);
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    setUser(session.user);
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {}); // log out locally even if offline
    await clear();
  };

  return <AuthContext.Provider value={{ user, restoring, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
