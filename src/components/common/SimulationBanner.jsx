import { useState, useCallback } from 'react';
import PropTypes from 'prop-types';

const STORAGE_KEY = 'websecure_simulation_banner_dismissed';

/**
 * Reads the dismissed state from localStorage.
 * @returns {boolean} Whether the banner has been dismissed
 */
function readDismissedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

/**
 * Writes the dismissed state to localStorage.
 * @param {boolean} dismissed - Whether the banner is dismissed
 */
function writeDismissedState(dismissed) {
  try {
    localStorage.setItem(STORAGE_KEY, String(dismissed));
  } catch {
    // localStorage unavailable
  }
}

/**
 * SimulationBanner component.
 * Reusable banner displayed at the top of the dashboard indicating all data
 * and features are simulated. Shows an info icon, message text, and a
 * dismissible close button. Dismiss preference is persisted to localStorage.
 *
 * @param {{ className?: string }} props
 * @returns {React.ReactElement|null}
 */
export function SimulationBanner({ className = '' }) {
  const [dismissed, setDismissed] = useState(() => readDismissedState());

  /**
   * Handles dismissing the banner and persists the preference.
   */
  const handleDismiss = useCallback(() => {
    setDismissed(true);
    writeDismissedState(true);
  }, []);

  if (dismissed) {
    return null;
  }

  return (
    <div
      role="banner"
      className={`w-full bg-warning-500 text-gray-900 flex items-center justify-center px-4 py-2 relative ${className}`.trim()}
    >
      {/* Info Icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4 mr-2 flex-shrink-0"
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
          clipRule="evenodd"
        />
      </svg>

      {/* Message */}
      <span className="text-sm font-semibold">
        SIMULATION MODE — All data is mock/demo only
      </span>

      {/* Dismiss Button */}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss simulation banner"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-900 hover:bg-warning-600 focus:outline-none focus:ring-2 focus:ring-warning-700 focus:ring-offset-1 transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
}

SimulationBanner.propTypes = {
  className: PropTypes.string,
};

export default SimulationBanner;