import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getAccessToken, setTokens, clearTokens } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [mfaMethods, setMfaMethods] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }, []);

  const hydrate = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setMfaVerified(false);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/api/v1/auth/resource/getLoggedInUserDetail');
      if (res.data?.success && res.data?.user) {
        setUser(res.data.user);
        setMfaVerified(Boolean(res.data.mfaVerified));
        setMfaMethods(res.data.mfaMethods || null);
        setSessionId(res.data.sessionId || null);
        return res.data;
      }
      clearTokens();
      setUser(null);
      return null;
    } catch {
      clearTokens();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const applyAuthResult = useCallback((data) => {
    if (data?.accessToken) {
      setTokens(data.accessToken, data.refreshToken);
    }
    if (data?.user) setUser(data.user);
    setMfaVerified(Boolean(data?.mfaVerified));
    if (data?.mfaMethods) setMfaMethods(data.mfaMethods);
    if (data?.sessionId) setSessionId(data.sessionId);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/v1/auth/resource/logout');
    } catch {
      // ignore network failure on logout
    }
    clearTokens();
    setUser(null);
    setMfaVerified(false);
    setMfaMethods(null);
    setSessionId(null);
  }, []);

  const value = {
    user,
    setUser,
    mfaVerified,
    mfaMethods,
    sessionId,
    loading,
    isAuthenticated: Boolean(user),
    hydrate,
    applyAuthResult,
    logout,
    toast,
    showToast,
    dismissToast: () => setToast(null),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {toast && (
        <div className={`xp-toast xp-toast--${toast.type}`} role="status">
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Close">
            ×
          </button>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
