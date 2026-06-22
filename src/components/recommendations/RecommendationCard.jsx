import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { StatusBadge } from '../common/StatusBadge.jsx';

/**
 * Formats a memory value in MB for display.
 * @param {number} value - Memory value in MB
 * @returns {string} Formatted memory string
 */
function formatMemory(value) {
  if (typeof value !== 'number' || isNaN(value)) return '—';
  if (value >= 1024) {
    return `${(value / 1024).toFixed(2)} GB`;
  }
  return `${value.toFixed(1)} MB`;
}

/**
 * Returns a Tailwind text color class for the savings percentage.
 * Positive savings (downsizing) are green, negative (upsizing) are red, near-zero are gray.
 * @param {number} savingsPercent - The savings percentage
 * @returns {string} Tailwind text color class
 */
function getSavingsColorClass(savingsPercent) {
  if (typeof savingsPercent !== 'number' || isNaN(savingsPercent)) {
    return 'text-gray-500';
  }
  if (savingsPercent > 5) {
    return 'text-success-700';
  }
  if (savingsPercent < -5) {
    return 'text-critical-700';
  }
  return 'text-gray-500';
}

/**
 * Returns a Tailwind background color class for the savings badge.
 * @param {number} savingsPercent - The savings percentage
 * @returns {string} Tailwind background + text color classes
 */
function getSavingsBadgeClasses(savingsPercent) {
  if (typeof savingsPercent !== 'number' || isNaN(savingsPercent)) {
    return 'bg-gray-100 text-gray-600';
  }
  if (savingsPercent > 5) {
    return 'bg-success-50 text-success-700 border border-success-300';
  }
  if (savingsPercent < -5) {
    return 'bg-critical-50 text-critical-700 border border-critical-300';
  }
  return 'bg-gray-50 text-gray-600 border border-gray-300';
}

/**
 * Returns a human-readable label for the savings direction.
 * @param {number} savingsPercent - The savings percentage
 * @returns {string} Label string
 */
function getSavingsLabel(savingsPercent) {
  if (typeof savingsPercent !== 'number' || isNaN(savingsPercent)) {
    return 'No change';
  }
  if (savingsPercent > 0) {
    return `${savingsPercent.toFixed(1)}% savings`;
  }
  if (savingsPercent < 0) {
    return `${Math.abs(savingsPercent).toFixed(1)}% increase`;
  }
  return 'No change';
}

/**
 * Computes the change direction arrow for a memory value comparison.
 * @param {number} current - Current value
 * @param {number} recommended - Recommended value
 * @returns {'up'|'down'|'same'} Direction
 */
function getChangeDirection(current, recommended) {
  if (typeof current !== 'number' || typeof recommended !== 'number') return 'same';
  if (recommended > current) return 'up';
  if (recommended < current) return 'down';
  return 'same';
}

/**
 * RecommendationCard component.
 * Card component displaying a single right-sizing recommendation: pod name,
 * current vs. recommended request/limit values, savings percentage, rationale
 * text, and simulated load test results (pass/fail indicators).
 *
 * @param {{
 *   recommendation: Object,
 *   className?: string,
 *   onApply?: function,
 *   showLoadTests?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
export function RecommendationCard({
  recommendation,
  className = '',
  onApply = null,
  showLoadTests = true,
}) {
  const {
    podName,
    currentRequestMB,
    currentLimitMB,
    recommendedRequestMB,
    recommendedLimitMB,
    savingsPercent,
    rationale,
    loadTestResults,
    severity,
    createdAt,
  } = recommendation;

  /**
   * Direction of the request change.
   * @type {'up'|'down'|'same'}
   */
  const requestDirection = useMemo(
    () => getChangeDirection(currentRequestMB, recommendedRequestMB),
    [currentRequestMB, recommendedRequestMB]
  );

  /**
   * Direction of the limit change.
   * @type {'up'|'down'|'same'}
   */
  const limitDirection = useMemo(
    () => getChangeDirection(currentLimitMB, recommendedLimitMB),
    [currentLimitMB, recommendedLimitMB]
  );

  /**
   * Number of passed load tests.
   * @type {number}
   */
  const passedTests = useMemo(() => {
    if (!Array.isArray(loadTestResults)) return 0;
    return loadTestResults.filter((t) => t.passed).length;
  }, [loadTestResults]);

  /**
   * Total number of load tests.
   * @type {number}
   */
  const totalTests = useMemo(() => {
    if (!Array.isArray(loadTestResults)) return 0;
    return loadTestResults.length;
  }, [loadTestResults]);

  /**
   * Whether all load tests passed.
   * @type {boolean}
   */
  const allTestsPassed = useMemo(() => {
    return totalTests > 0 && passedTests === totalTests;
  }, [passedTests, totalTests]);

  /**
   * Savings badge CSS classes.
   * @type {string}
   */
  const savingsBadgeClasses = useMemo(
    () => getSavingsBadgeClasses(savingsPercent),
    [savingsPercent]
  );

  /**
   * Savings label text.
   * @type {string}
   */
  const savingsLabel = useMemo(
    () => getSavingsLabel(savingsPercent),
    [savingsPercent]
  );

  /**
   * Renders a directional arrow icon.
   * @param {'up'|'down'|'same'} direction - The direction
   * @returns {React.ReactElement|null}
   */
  function DirectionArrow({ direction }) {
    if (direction === 'down') {
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 text-success-600 flex-shrink-0"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z"
            clipRule="evenodd"
          />
        </svg>
      );
    }
    if (direction === 'up') {
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 text-critical-600 flex-shrink-0"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"
            clipRule="evenodd"
          />
        </svg>
      );
    }
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4 text-gray-400 flex-shrink-0"
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${className}`.trim()}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900 truncate">
              {podName || 'Unknown Pod'}
            </span>
            {createdAt && (
              <span className="text-xs text-gray-500">
                Recommendation generated
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Savings Badge */}
          <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${savingsBadgeClasses}`}>
            {savingsLabel}
          </span>

          {/* Severity Badge */}
          {severity && (
            <StatusBadge severity={severity} size="sm" />
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {/* Current vs Recommended Values */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Request Comparison */}
          <div className="rounded-md border border-gray-200 p-3">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Memory Request
            </span>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">Current</span>
                <span className="text-sm font-medium text-gray-700">
                  {formatMemory(currentRequestMB)}
                </span>
              </div>
              <DirectionArrow direction={requestDirection} />
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">Recommended</span>
                <span className="text-sm font-bold text-gray-900">
                  {formatMemory(recommendedRequestMB)}
                </span>
              </div>
            </div>
          </div>

          {/* Limit Comparison */}
          <div className="rounded-md border border-gray-200 p-3">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              Memory Limit
            </span>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">Current</span>
                <span className="text-sm font-medium text-gray-700">
                  {formatMemory(currentLimitMB)}
                </span>
              </div>
              <DirectionArrow direction={limitDirection} />
              <div className="flex flex-col">
                <span className="text-xs text-gray-400">Recommended</span>
                <span className="text-sm font-bold text-gray-900">
                  {formatMemory(recommendedLimitMB)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Rationale */}
        {rationale && (
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
              Rationale
            </h4>
            <p className="text-sm text-gray-700 leading-relaxed">
              {rationale}
            </p>
          </div>
        )}

        {/* Load Test Results */}
        {showLoadTests && Array.isArray(loadTestResults) && loadTestResults.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Load Test Results
              </h4>
              <span className={`text-xs font-medium ${allTestsPassed ? 'text-success-700' : 'text-warning-700'}`}>
                {passedTests}/{totalTests} passed
              </span>
            </div>
            <div className="space-y-2">
              {loadTestResults.map((test, index) => (
                <div
                  key={`${test.scenario}-${index}`}
                  className={`flex items-start gap-2.5 rounded-md border px-3 py-2 text-sm ${
                    test.passed
                      ? 'border-success-200 bg-success-50'
                      : 'border-critical-200 bg-critical-50'
                  }`}
                >
                  {/* Pass/Fail Icon */}
                  {test.passed ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 text-success-600 flex-shrink-0 mt-0.5"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 text-critical-600 flex-shrink-0 mt-0.5"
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
                  )}

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-medium ${test.passed ? 'text-success-800' : 'text-critical-800'}`}>
                        {test.scenario}
                      </span>
                      <span className="text-xs text-gray-500">
                        Peak: {formatMemory(test.peakMemoryMB)} · {test.durationSeconds}s
                      </span>
                    </div>
                    {test.notes && (
                      <span className={`text-xs mt-0.5 ${test.passed ? 'text-success-700' : 'text-critical-700'}`}>
                        {test.notes}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Apply Button */}
        {onApply && (
          <div className="flex justify-end pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={() => onApply(recommendation)}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Apply Recommendation
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

RecommendationCard.propTypes = {
  /** The recommendation object to display */
  recommendation: PropTypes.shape({
    /** Unique identifier for the recommendation */
    recommendationId: PropTypes.string,
    /** Name of the pod */
    podName: PropTypes.string.isRequired,
    /** Current memory request in MB */
    currentRequestMB: PropTypes.number.isRequired,
    /** Current memory limit in MB */
    currentLimitMB: PropTypes.number.isRequired,
    /** Recommended memory request in MB */
    recommendedRequestMB: PropTypes.number.isRequired,
    /** Recommended memory limit in MB */
    recommendedLimitMB: PropTypes.number.isRequired,
    /** Estimated savings percentage (positive = savings, negative = increase) */
    savingsPercent: PropTypes.number.isRequired,
    /** Explanation for the recommendation */
    rationale: PropTypes.string,
    /** Simulated load test results */
    loadTestResults: PropTypes.arrayOf(
      PropTypes.shape({
        /** Load test scenario name */
        scenario: PropTypes.string.isRequired,
        /** Whether the test passed */
        passed: PropTypes.bool.isRequired,
        /** Peak memory usage during the test in MB */
        peakMemoryMB: PropTypes.number.isRequired,
        /** Duration of the test in seconds */
        durationSeconds: PropTypes.number.isRequired,
        /** Notes about the test result */
        notes: PropTypes.string,
      })
    ),
    /** Severity level of the recommendation */
    severity: PropTypes.string,
    /** ISO timestamp of when the recommendation was created */
    createdAt: PropTypes.string,
  }).isRequired,
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Callback when the apply button is clicked: (recommendation) => void */
  onApply: PropTypes.func,
  /** Whether to show the load test results section */
  showLoadTests: PropTypes.bool,
};

export default RecommendationCard;