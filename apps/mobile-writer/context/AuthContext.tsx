import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { apiRequest, isApiConfigured, setAuthToken, type WriterUser } from '../lib/api';

type AuthContextValue = {
  user: WriterUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  activateWriter: () => Promise<void>;
  updateUser: (nextUser: WriterUser) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<WriterUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const expiredSubscription = DeviceEventEmitter.addListener('aqili-writer-auth-expired', () => {
      setUser(null);
    });

    async function restoreSession() {
      if (!isApiConfigured()) {
        setReady(true);
        return;
      }
      try {
        const result = await apiRequest<{ user: WriterUser }>('/auth/me');
        setUser(result.user);
      } catch {
        setUser(null);
      } finally {
        setReady(true);
      }
    }

    void restoreSession();
    return () => expiredSubscription.remove();
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const result = await apiRequest<{ token: string; user: WriterUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!result.user.roles.includes('writer')) {
      throw new Error('This account does not have Writer access.');
    }
    await setAuthToken(result.token);
    setUser(result.user);
  }

  async function register(name: string, email: string, password: string): Promise<void> {
    const result = await apiRequest<{ token: string; user: WriterUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, activateWriter: true }),
    });
    if (!result.user.roles.includes('writer')) throw new Error('Writer account could not be activated.');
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

  async function activateWriter(): Promise<void> {
    const result = await apiRequest<{ user: WriterUser }>('/auth/activate-writer', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setUser(result.user);
  }

  function updateUser(nextUser: WriterUser): void {
    setUser(nextUser);
  }

  return (
    <AuthContext.Provider value={{ user, ready, login, register, activateWriter, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useWriterAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useWriterAuth must be used within AuthProvider.');
  return context;
}