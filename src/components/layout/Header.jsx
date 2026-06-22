import { useCallback } from 'react';
import { usePodMetrics } from '../../context/MetricsContext.jsx';
import { useSimulatedAuth } from '../../context/AuthContext.jsx';
import { SimulationBanner } from '../common/SimulationBanner.jsx';
import { formatTimestamp } from '../../utils/helpers.js';

/**
 * Header component.
 * Dashboard header that displays the application title, last refresh timestamp
 * from MetricsContext, a manual refresh button, and user session info.
 * Includes the SimulationBanner at the top.
 *
 * @returns {React.ReactElement}
 */
export function Header() {
  const { lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();
  const { session } = useSimulatedAuth();

  /**
   * Handles the manual refresh button click.
   */
  const handleRefresh = useCallback(() => {
    if (!isRefreshing) {
      refreshMetrics();
    }
  }, [isRefreshing, refreshMetrics]);

  return (
    <header className="w-full bg-white border-b border-gray-200 shadow-sm">
      {/* Simulation Banner */}
      <SimulationBanner />

      {/* Header Content */}
      <div className="flex items-center justify-between px-6 py-4">
        {/* Title & Last Updated */}
        <div className="flex flex-col">
          <h1 className="text-lg font-bold text-gray-900">
            WebSecure Memory Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {lastUpdated
              ? `Last refreshed: ${formatTimestamp(lastUpdated)}`
              : 'Awaiting first refresh…'}
          </p>
        </div>

        {/* Right Section: Refresh Button & User Info */}
        <div className="flex items-center gap-4">
          {/* Manual Refresh Button */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Refresh metrics"
            className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
                clipRule="evenodd"
              />
            </svg>
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </button>

          {/* User Session Info */}
          {session && (
            <div className="flex items-center gap-2">
              <img
                src={session.avatar}
                alt={`${session.username} avatar`}
                className="w-8 h-8 rounded-full flex-shrink-0"
              />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium text-gray-900 truncate">
                  {session.username}
                </span>
                <span className="text-xs text-gray-500 capitalize truncate">
                  {session.role}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;