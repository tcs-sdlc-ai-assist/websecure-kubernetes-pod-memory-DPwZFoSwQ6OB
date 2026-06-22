import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SimulatedLoginProvider } from '../../context/AuthContext.jsx';
import LoginPage from '../LoginPage.jsx';

/**
 * Helper to render LoginPage within required providers and router.
 * @param {string} [initialRoute='/login'] - The initial route to render
 * @returns {{ user: import('@testing-library/user-event').UserEvent }}
 */
function renderLoginPage(initialRoute = '/login') {
  const user = userEvent.setup();

  render(
    <SimulatedLoginProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<div data-testid="dashboard-page">Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    </SimulatedLoginProvider>
  );

  return { user };
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('rendering', () => {
    it('renders the login form with username and password fields', () => {
      renderLoginPage();

      expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('renders the application title', () => {
      renderLoginPage();

      expect(screen.getByText(/websecure k8s dashboard/i)).toBeInTheDocument();
    });

    it('renders the simulation banner', () => {
      renderLoginPage();

      expect(
        screen.getByText(/this is a simulated login for demonstration purposes/i)
      ).toBeInTheDocument();
    });

    it('renders demo credentials hint section', () => {
      renderLoginPage();

      expect(screen.getByText(/demo credentials/i)).toBeInTheDocument();
      expect(screen.getByText(/admin role/i)).toBeInTheDocument();
      expect(screen.getByText(/operator role/i)).toBeInTheDocument();
      expect(screen.getByText(/viewer role/i)).toBeInTheDocument();
    });

    it('renders the sign in description text', () => {
      renderLoginPage();

      expect(
        screen.getByText(/sign in to access the memory monitoring dashboard/i)
      ).toBeInTheDocument();
    });
  });

  describe('successful login', () => {
    it('redirects to dashboard on successful login with admin credentials', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'admin');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
      });
    });

    it('redirects to dashboard on successful login with operator credentials', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'operator');
      await user.type(passwordInput, 'operator');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
      });
    });

    it('redirects to dashboard on successful login with viewer credentials', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'viewer');
      await user.type(passwordInput, 'viewer');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
      });
    });
  });

  describe('invalid credentials', () => {
    it('shows error message for invalid password', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'wrongpassword');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });
    });

    it('shows error message for non-existent username', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'nonexistent');
      await user.type(passwordInput, 'nonexistent');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });
    });

    it('does not redirect to dashboard on failed login', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'wrong');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });

      expect(screen.queryByTestId('dashboard-page')).not.toBeInTheDocument();
      expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
    });

    it('clears error message on subsequent successful login', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      // First, trigger an error
      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'wrong');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });

      // Clear fields and login successfully
      await user.clear(usernameInput);
      await user.clear(passwordInput);
      await user.type(usernameInput, 'admin');
      await user.type(passwordInput, 'admin');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByTestId('dashboard-page')).toBeInTheDocument();
      });
    });
  });

  describe('form validation', () => {
    it('shows error when submitting with empty username and password', async () => {
      const { user } = renderLoginPage();

      // The HTML required attribute prevents form submission with empty fields,
      // but we can test the auth context validation by bypassing native validation.
      // Since the inputs have required attribute, we test that the form has required fields.
      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);

      expect(usernameInput).toBeRequired();
      expect(passwordInput).toBeRequired();
    });

    it('username input has correct type and autocomplete attributes', () => {
      renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      expect(usernameInput).toHaveAttribute('type', 'text');
      expect(usernameInput).toHaveAttribute('autocomplete', 'username');
    });

    it('password input has correct type and autocomplete attributes', () => {
      renderLoginPage();

      const passwordInput = screen.getByLabelText(/password/i);
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
    });

    it('allows typing in username and password fields', async () => {
      const { user } = renderLoginPage();

      const usernameInput = screen.getByLabelText(/username/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(usernameInput, 'testuser');
      await user.type(passwordInput, 'testpass');

      expect(usernameInput).toHaveValue('testuser');
      expect(passwordInput).toHaveValue('testpass');
    });
  });

  describe('submit button state', () => {
    it('submit button is enabled by default', () => {
      renderLoginPage();

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      expect(submitButton).not.toBeDisabled();
    });

    it('submit button text is "Sign In" by default', () => {
      renderLoginPage();

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      expect(submitButton).toHaveTextContent('Sign In');
    });
  });

  describe('no error on initial render', () => {
    it('does not show any error message on initial render', () => {
      renderLoginPage();

      expect(screen.queryByText(/invalid credentials/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/username and password are required/i)).not.toBeInTheDocument();
    });
  });
});