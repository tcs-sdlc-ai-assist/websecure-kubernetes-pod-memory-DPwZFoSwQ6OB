import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { MOCK_USERS, LOCAL_STORAGE_KEYS } from '../utils/constants.js';

const STORAGE_KEY = 'websecure_simulated_session';

/**
 * @typedef {Object} AuthSession
 * @property {string} username - The logged-in username
 * @property {string} role - The user's role
 * @property {string} avatar - The user's avatar URL
 * @property {string} userId - The user's ID
 * @property {string} loginTime - ISO timestamp of when the user logged in
 * @property {string} expiresAt - ISO timestamp of when the session expires
 */

/**
 * @typedef {Object} AuthContextValue
 * @property {AuthSession|null} session - The current session, or null if not logged in
 * @property {boolean} isLoggedIn - Whether the user is currently logged in
 * @property {function} login - Function to log in with username and password
 * @property {function} logout - Function to log out and clear session
 * @property {string|null} error - The most recent login error message, or null
 */

const SESSION_DURATION_MS = 60 * 60 * 1000; // 1 hour

/** @type {React.Context<AuthContextValue|null>} */
const AuthContext = createContext(null);

/**
 * Reads the session from localStorage and validates it.
 * @returns {AuthSession|null} The stored session if valid, or null
 */
function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const session = JSON.parse(raw);

    if (
      !session ||
      typeof session.username !== 'string' ||
      typeof session.expiresAt !== 'string'
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    const now = new Date();
    const expiresAt = new Date(session.expiresAt);

    if (isNaN(expiresAt.getTime()) || now >= expiresAt) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return session;
  } catch {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage unavailable
    }
    return null;
  }
}

/**
 * Persists a session to localStorage.
 * @param {AuthSession} session - The session to persist
 */
function writeStoredSession(session) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // localStorage unavailable; session will be in-memory only
  }
}

/**
 * Clears the stored session from localStorage.
 */
function clearStoredSession() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage unavailable
  }
}

/**
 * SimulatedLoginProvider component.
 * Provides authentication context for the application with simulated login/logout.
 * Persists session to localStorage and restores it on mount.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function SimulatedLoginProvider({ children }) {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [initialized, setInitialized] = useState(false);

  // Restore session from localStorage on mount
  useEffect(() => {
    const stored = readStoredSession();
    if (stored) {
      setSession(stored);
    }
    setInitialized(true);
  }, []);

  // Set up a timer to auto-expire the session
  useEffect(() => {
    if (!session) return;

    const expiresAt = new Date(session.expiresAt);
    const now = new Date();
    const remainingMs = expiresAt.getTime() - now.getTime();

    if (remainingMs <= 0) {
      setSession(null);
      clearStoredSession();
      return;
    }

    const timerId = setTimeout(() => {
      setSession(null);
      clearStoredSession();
    }, remainingMs);

    return () => clearTimeout(timerId);
  }, [session]);

  /**
   * Attempts to log in with the given username and password.
   * Validates against MOCK_USERS (password is the same as username for simulation).
   *
   * @param {string} username - The username to log in with
   * @param {string} password - The password (must match the username for mock auth)
   * @returns {{ success: boolean, error?: string }}
   */
  const login = useCallback((username, password) => {
    setError(null);

    if (!username || !password) {
      const msg = 'Username and password are required';
      setError(msg);
      return { success: false, error: msg };
    }

    const trimmedUsername = username.trim().toLowerCase();
    const matchedUser = MOCK_USERS.find(
      (u) => u.username.toLowerCase() === trimmedUsername
    );

    if (!matchedUser || password !== matchedUser.username) {
      const msg = 'Invalid credentials';
      setError(msg);
      return { success: false, error: msg };
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

    const newSession = {
      username: matchedUser.username,
      role: matchedUser.role,
      avatar: matchedUser.avatar,
      userId: matchedUser.id,
      loginTime: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    setSession(newSession);
    writeStoredSession(newSession);
    setError(null);

    return { success: true };
  }, []);

  /**
   * Logs out the current user and clears the session.
   */
  const logout = useCallback(() => {
    setSession(null);
    setError(null);
    clearStoredSession();
  }, []);

  const isLoggedIn = session !== null;

  /** @type {AuthContextValue} */
  const contextValue = {
    session,
    isLoggedIn,
    login,
    logout,
    error,
  };

  // Don't render children until we've checked localStorage
  if (!initialized) {
    return null;
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

SimulatedLoginProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the simulated auth context.
 * Must be used within a SimulatedLoginProvider.
 *
 * @returns {AuthContextValue} The auth context value
 * @throws {Error} If used outside of SimulatedLoginProvider
 */
export function useSimulatedAuth() {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useSimulatedAuth must be used within a SimulatedLoginProvider');
  }
  return context;
}