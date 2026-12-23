import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try { const { user } = await api('/api/auth/me'); setUser(user); return user; }
    catch { setUser(null); return null; }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const login = async (email, password) => {
    const { user } = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    setUser(user);
    return user;
  };
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }); setUser(null); };

  return <Ctx.Provider value={{ user, setUser, loading, refresh, login, logout }}>{children}</Ctx.Provider>;
}
