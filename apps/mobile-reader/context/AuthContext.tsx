import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { ApiError, apiRequest, isApiConfigured, setAuthToken, type ReaderUser } from '../lib/api';

type ReaderAuthValue = {
  user: ReaderUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  updateUser: (user: ReaderUser) => void;
  logout: () => Promise<void>;
};

const ReaderAuthContext = createContext<ReaderAuthValue | null>(null);

export function ReaderAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ReaderUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const expiredSubscription = DeviceEventEmitter.addListener('aqili-reader-auth-expired', () => setUser(null));
    async function restoreSession() {
      if (!isApiConfigured()) {
        setReady(true);
        return;
      }
      try {
        const result = await apiRequest<{ user: ReaderUser }>('/auth/me');
        setUser(result.user);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setUser(null);
        }
      } finally {
        setReady(true);
      }
    }
    void restoreSession();
    return () => expiredSubscription.remove();
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const result = await apiRequest<{ token: string; user: ReaderUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const allowed = result.user.roles.some((r) =>
      ['reader', 'writer', 'admin', 'super_admin', 'finance_admin', 'content_moderator'].includes(r)
    );
    if (!allowed) throw new Error('This account does not have Reader access.');
    await setAuthToken(result.token);
    setUser(result.user);
  }

  async function register(name: string, email: string, password: string): Promise<void> {
    const result = await apiRequest<{ token: string; user: ReaderUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, activateWriter: false }),
    });
    if (!result.user.roles.includes('reader')) throw new Error('Reader account could not be created.');
    await setAuthToken(result.token);
    setUser(result.user);
  }

  async function logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      await setAuthToken(null);
      setUser(null);
    }
  }

  return <ReaderAuthContext.Provider value={{ user, ready, login, register, updateUser: setUser, logout }}>{children}</ReaderAuthContext.Provider>;
}

export function useReaderAuth(): ReaderAuthValue {
  const context = useContext(ReaderAuthContext);
  if (!context) throw new Error('useReaderAuth must be used within ReaderAuthProvider.');
  return context;
}