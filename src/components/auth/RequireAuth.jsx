import { Navigate, useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useSimulatedAuth } from '../../context/AuthContext.jsx';

/**
 * RequireAuth component.
 * Route guard that checks simulated authentication state.
 * If the user is not logged in, redirects to /login.
 * If authenticated, renders children with a subtle "Simulated Access Control" banner.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RequireAuth({ children }) {
  const { isLoggedIn } = useSimulatedAuth();
  const location = useLocation();

  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div className="flex flex-col min-h-full">
      <div className="w-full bg-brand-100 text-brand-700 text-center text-xs font-medium py-1 px-4">
        Simulated Access Control
      </div>
      {children}
    </div>
  );
}

RequireAuth.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Higher-order component that wraps a component with simulated login access gating.
 * If the user is not logged in, redirects to /login.
 * If authenticated, renders the wrapped component with all passed props.
 *
 * @param {React.ComponentType} Component - The component to wrap with access control
 * @returns {React.ComponentType} The wrapped component gated by simulated login
 */
export function requireSimulatedLogin(Component) {
  function WrappedComponent(props) {
    return (
      <RequireAuth>
        <Component {...props} />
      </RequireAuth>
    );
  }

  WrappedComponent.displayName = `requireSimulatedLogin(${Component.displayName || Component.name || 'Component'})`;

  return WrappedComponent;
}