import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:8000');
const TOKEN_KEY = 'focustube_session_token';

async function authRequest(path, body, token, method = body ? 'POST' : 'GET') {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail || 'Authentication request failed.');
  return payload;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      setIsLoading(false);
      return;
    }
    authRequest('/auth/me', null, token)
      .then(setUser)
      .catch(() => sessionStorage.removeItem(TOKEN_KEY))
      .finally(() => setIsLoading(false));
  }, []);

  const saveSession = useCallback((session) => {
    sessionStorage.setItem(TOKEN_KEY, session.access_token);
    setUser(session.user);
    return session.user;
  }, []);

  const signIn = useCallback(async (credentials) => {
    const session = await authRequest('/auth/signin', credentials);
    return saveSession(session);
  }, [saveSession]);

  const signUp = useCallback(async (details) => {
    const session = await authRequest('/auth/signup', details);
    return saveSession(session);
  }, [saveSession]);

  const updateProfile = useCallback(async (details) => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    const updatedUser = await authRequest('/auth/profile', details, token, 'PATCH');
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    signIn,
    signUp,
    updateProfile,
    signOut,
  }), [user, isLoading, signIn, signUp, updateProfile, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
