import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SimulatedLoginProvider, useSimulatedAuth } from '../AuthContext.jsx';

/**
 * Helper to render the useSimulatedAuth hook within a SimulatedLoginProvider.
 * @returns {import('@testing-library/react').RenderHookResult}
 */
function renderAuthHook() {
  return renderHook(() => useSimulatedAuth(), {
    wrapper: ({ children }) => (
      <SimulatedLoginProvider>{children}</SimulatedLoginProvider>
    ),
  });
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('initial state', () => {
    it('starts with no session and isLoggedIn false when no stored session exists', () => {
      const { result } = renderAuthHook();

      expect(result.current.session).toBeNull();
      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  describe('login', () => {
    it('logs in successfully with valid mock credentials (admin/admin)', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('admin', 'admin');
      });

      expect(loginResult.success).toBe(true);
      expect(result.current.isLoggedIn).toBe(true);
      expect(result.current.session).not.toBeNull();
      expect(result.current.session.username).toBe('admin');
      expect(result.current.session.role).toBe('admin');
      expect(result.current.session.userId).toBe('user-1');
      expect(result.current.session.loginTime).toBeDefined();
      expect(result.current.session.expiresAt).toBeDefined();
      expect(result.current.error).toBeNull();
    });

    it('logs in successfully with operator credentials', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('operator', 'operator');
      });

      expect(loginResult.success).toBe(true);
      expect(result.current.isLoggedIn).toBe(true);
      expect(result.current.session.username).toBe('operator');
      expect(result.current.session.role).toBe('operator');
    });

    it('logs in successfully with viewer credentials', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('viewer', 'viewer');
      });

      expect(loginResult.success).toBe(true);
      expect(result.current.isLoggedIn).toBe(true);
      expect(result.current.session.username).toBe('viewer');
      expect(result.current.session.role).toBe('viewer');
    });

    it('is case-insensitive for username matching', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('Admin', 'admin');
      });

      expect(loginResult.success).toBe(true);
      expect(result.current.isLoggedIn).toBe(true);
      expect(result.current.session.username).toBe('admin');
    });

    it('returns error for invalid credentials', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('admin', 'wrongpassword');
      });

      expect(loginResult.success).toBe(false);
      expect(loginResult.error).toBe('Invalid credentials');
      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.session).toBeNull();
      expect(result.current.error).toBe('Invalid credentials');
    });

    it('returns error for non-existent username', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('nonexistent', 'nonexistent');
      });

      expect(loginResult.success).toBe(false);
      expect(loginResult.error).toBe('Invalid credentials');
      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.error).toBe('Invalid credentials');
    });

    it('returns error when username is empty', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('', 'password');
      });

      expect(loginResult.success).toBe(false);
      expect(loginResult.error).toBe('Username and password are required');
      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.error).toBe('Username and password are required');
    });

    it('returns error when password is empty', () => {
      const { result } = renderAuthHook();

      let loginResult;
      act(() => {
        loginResult = result.current.login('admin', '');
      });

      expect(loginResult.success).toBe(false);
      expect(loginResult.error).toBe('Username and password are required');
      expect(result.current.isLoggedIn).toBe(false);
    });

    it('clears previous error on successful login', () => {
      const { result } = renderAuthHook();

      // First, trigger an error
      act(() => {
        result.current.login('admin', 'wrong');
      });

      expect(result.current.error).toBe('Invalid credentials');

      // Then, login successfully
      act(() => {
        result.current.login('admin', 'admin');
      });

      expect(result.current.error).toBeNull();
      expect(result.current.isLoggedIn).toBe(true);
    });
  });

  describe('logout', () => {
    it('clears session and sets isLoggedIn to false', () => {
      const { result } = renderAuthHook();

      // Login first
      act(() => {
        result.current.login('admin', 'admin');
      });

      expect(result.current.isLoggedIn).toBe(true);

      // Logout
      act(() => {
        result.current.logout();
      });

      expect(result.current.session).toBeNull();
      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it('clears session from localStorage', () => {
      const { result } = renderAuthHook();

      // Login first
      act(() => {
        result.current.login('admin', 'admin');
      });

      expect(localStorage.getItem('websecure_simulated_session')).not.toBeNull();

      // Logout
      act(() => {
        result.current.logout();
      });

      expect(localStorage.getItem('websecure_simulated_session')).toBeNull();
    });

    it('can logout even when not logged in without errors', () => {
      const { result } = renderAuthHook();

      expect(result.current.isLoggedIn).toBe(false);

      act(() => {
        result.current.logout();
      });

      expect(result.current.session).toBeNull();
      expect(result.current.isLoggedIn).toBe(false);
    });
  });

  describe('session persistence', () => {
    it('persists session to localStorage on login', () => {
      const { result } = renderAuthHook();

      act(() => {
        result.current.login('admin', 'admin');
      });

      const stored = localStorage.getItem('websecure_simulated_session');
      expect(stored).not.toBeNull();

      const parsed = JSON.parse(stored);
      expect(parsed.username).toBe('admin');
      expect(parsed.role).toBe('admin');
      expect(parsed.loginTime).toBeDefined();
      expect(parsed.expiresAt).toBeDefined();
    });

    it('restores session from localStorage on remount', () => {
      // First, login and persist session
      const { result: firstResult, unmount } = renderAuthHook();

      act(() => {
        firstResult.current.login('operator', 'operator');
      });

      expect(firstResult.current.isLoggedIn).toBe(true);

      // Unmount the first instance
      unmount();

      // Remount — session should be restored from localStorage
      const { result: secondResult } = renderAuthHook();

      expect(secondResult.current.isLoggedIn).toBe(true);
      expect(secondResult.current.session).not.toBeNull();
      expect(secondResult.current.session.username).toBe('operator');
      expect(secondResult.current.session.role).toBe('operator');
    });

    it('does not restore an expired session from localStorage', () => {
      // Manually write an expired session to localStorage
      const expiredSession = {
        username: 'admin',
        role: 'admin',
        avatar: 'https://ui-avatars.com/api/?name=Admin&background=4c6ef5&color=fff',
        userId: 'user-1',
        loginTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
      };

      localStorage.setItem('websecure_simulated_session', JSON.stringify(expiredSession));

      const { result } = renderAuthHook();

      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.session).toBeNull();
    });

    it('does not restore a malformed session from localStorage', () => {
      localStorage.setItem('websecure_simulated_session', 'not-valid-json');

      const { result } = renderAuthHook();

      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.session).toBeNull();
    });

    it('does not restore a session missing required fields from localStorage', () => {
      const incompleteSession = {
        someField: 'value',
      };

      localStorage.setItem('websecure_simulated_session', JSON.stringify(incompleteSession));

      const { result } = renderAuthHook();

      expect(result.current.isLoggedIn).toBe(false);
      expect(result.current.session).toBeNull();
    });
  });

  describe('useSimulatedAuth outside provider', () => {
    it('throws an error when used outside SimulatedLoginProvider', () => {
      // Suppress console.error for this test since React will log the error
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useSimulatedAuth());
      }).toThrow('useSimulatedAuth must be used within a SimulatedLoginProvider');

      consoleSpy.mockRestore();
    });
  });
});