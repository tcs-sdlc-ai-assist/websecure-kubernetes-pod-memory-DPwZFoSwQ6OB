import { useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSimulatedAuth } from '../context/AuthContext.jsx';

/**
 * LoginPage component.
 * Renders a centered login card with username/password fields, submit button,
 * error message display, and a prominent simulation banner.
 * Uses useSimulatedAuth for login action and redirects to dashboard on success.
 *
 * @returns {React.ReactElement}
 */
export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login, error, isLoggedIn } = useSimulatedAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  // If already logged in, redirect immediately
  if (isLoggedIn) {
    navigate(from, { replace: true });
  }

  /**
   * Handles form submission for simulated login.
   * @param {React.FormEvent} e - The form submit event
   */
  const handleSubmit = useCallback((e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const result = login(username, password);

      if (result.success) {
        navigate(from, { replace: true });
      }
    } catch (err) {
      console.error('Login failed:', err);
    } finally {
      setIsSubmitting(false);
    }
  }, [username, password, login, navigate, from]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        {/* Simulation Banner */}
        <div className="rounded-t-lg bg-warning-500 text-gray-900 text-center text-sm font-semibold py-2 px-4">
          This is a simulated login for demonstration purposes
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-b-lg shadow-lg px-8 py-8 border border-t-0 border-gray-200">
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900">
              WebSecure K8s Dashboard
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Sign in to access the memory monitoring dashboard
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 rounded-md bg-critical-50 border border-critical-300 px-4 py-3">
              <p className="text-sm text-critical-700">{error}</p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                placeholder="Enter your username"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                placeholder="Enter your password"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex justify-center rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 transition-colors disabled:bg-brand-300 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* Demo Credentials Hint */}
          <div className="mt-6 rounded-md bg-brand-50 border border-brand-200 px-4 py-3">
            <p className="text-xs font-medium text-brand-700 mb-1">
              Demo Credentials
            </p>
            <div className="text-xs text-brand-600 space-y-0.5">
              <p>
                <span className="font-medium">admin</span> / <span className="font-medium">admin</span> — Admin role
              </p>
              <p>
                <span className="font-medium">operator</span> / <span className="font-medium">operator</span> — Operator role
              </p>
              <p>
                <span className="font-medium">viewer</span> / <span className="font-medium">viewer</span> — Viewer role
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}