
import { createContext, useContext, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api.js';

const TOKEN_KEY = 'caresynapse-token';
const USER_KEY = 'caresynapse-user';

const SessionContext = createContext(null);

function readStoredUser() {
  try {
    const stored = sessionStorage.getItem(USER_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => {
    if (!sessionStorage.getItem(TOKEN_KEY)) return null;
    return readStoredUser();
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function createSession(path, payload, expectedRole) {
    setLoading(true);
    setError('');

    try {
      const result = await apiFetch(path, {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (!result?.token || !result?.user) {
        throw new Error('The account response did not include authentication details.');
      }

      if (expectedRole && result.user.role !== expectedRole) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        setToken(null);
        setUser(null);
        throw new Error(`This account is for ${result.user.role}. Select that role and try again.`);
      }

      sessionStorage.setItem(TOKEN_KEY, result.token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(result.user));
      setToken(result.token);
      setUser(result.user);
      return result.user;
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to access this account.');
      throw requestError;
    } finally {
      setLoading(false);
    }
  }

  function login(email, password, expectedRole) {
    return createSession('/auth/login', {
      email: email.trim().toLowerCase(),
      password
    }, expectedRole);
  }

  function register({ name, email, password, role }) {
    return createSession('/auth/register', {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role
    }, role);
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setError('');
  }

  function clearError() {
    setError('');
  }

  const value = useMemo(() => ({
    token,
    user,
    loading,
    error,
    isAuthenticated: Boolean(token && user),
    login,
    register,
    logout,
    clearError
  }), [token, user, loading, error]);

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within SessionProvider.');
  }
  return context;
}
