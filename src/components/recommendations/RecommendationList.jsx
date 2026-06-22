import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useRecommendations } from '../../context/RecommendationContext.jsx';
import { RecommendationCard } from './RecommendationCard.jsx';
import { MetricCard } from '../common/MetricCard.jsx';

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
 * Sort option definitions for the recommendation list.
 * @type {Array<{ value: string, label: string }>}
 */
const SORT_OPTIONS = [
  { value: 'savings-desc', label: 'Savings (High → Low)' },
  { value: 'savings-asc', label: 'Savings (Low → High)' },
  { value: 'name-asc', label: 'Pod Name (A → Z)' },
  { value: 'name-desc', label: 'Pod Name (Z → A)' },
  { value: 'severity-desc', label: 'Severity (High → Low)' },
  { value: 'severity-asc', label: 'Severity (Low → High)' },
];

/**
 * Maps severity strings to numeric priority for sorting.
 * @param {string} severity - The severity level
 * @returns {number} Numeric priority (higher = more severe)
 */
function severityPriority(severity) {
  switch (severity) {
    case 'critical':
      return 4;
    case 'high':
      return 3;
    case 'warning':
      return 2;
    case 'low':
      return 1;
    case 'info':
      return 0;
    default:
      return -1;
  }
}

/**
 * RecommendationList component.
 * List component rendering all RecommendationCards with summary statistics
 * (total savings, pods affected). Includes filter by pod name and sort by
 * savings percentage.
 *
 * @param {{
 *   className?: string,
 *   onApply?: function,
 *   showLoadTests?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
export function RecommendationList({
  className = '',
  onApply = null,
  showLoadTests = true,
}) {
  const { recommendations, calculateTotalSavings } = useRecommendations();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('savings-desc');
  const [severityFilter, setSeverityFilter] = useState('');

  /**
   * Total savings summary computed from all recommendations.
   * @type {{ totalCurrentRequestMB: number, totalRecommendedRequestMB: number, totalSavedMB: number, overallSavingsPercent: number }}
   */
  const totalSavings = useMemo(() => calculateTotalSavings(), [calculateTotalSavings]);

  /**
   * Unique severity values from the recommendations for filter options.
   * @type {Array<{ value: string, label: string }>}
   */
  const severityOptions = useMemo(() => {
    const severities = [...new Set(recommendations.map((rec) => rec.severity))];
    severities.sort((a, b) => severityPriority(b) - severityPriority(a));
    return severities.map((s) => ({
      value: s,
      label: s.charAt(0).toUpperCase() + s.slice(1),
    }));
  }, [recommendations]);

  /**
   * Filtered recommendations based on search query and severity filter.
   * @type {Array<Object>}
   */
  const filteredRecommendations = useMemo(() => {
    const lowerQuery = searchQuery.toLowerCase().trim();

    let result = recommendations;

    if (lowerQuery) {
      result = result.filter((rec) =>
        rec.podName.toLowerCase().includes(lowerQuery)
      );
    }

    if (severityFilter) {
      result = result.filter((rec) => rec.severity === severityFilter);
    }

    return result;
  }, [recommendations, searchQuery, severityFilter]);

  /**
   * Sorted recommendations based on the selected sort key.
   * @type {Array<Object>}
   */
  const sortedRecommendations = useMemo(() => {
    const sorted = [...filteredRecommendations];

    switch (sortKey) {
      case 'savings-desc':
        sorted.sort((a, b) => b.savingsPercent - a.savingsPercent);
        break;
      case 'savings-asc':
        sorted.sort((a, b) => a.savingsPercent - b.savingsPercent);
        break;
      case 'name-asc':
        sorted.sort((a, b) => a.podName.localeCompare(b.podName));
        break;
      case 'name-desc':
        sorted.sort((a, b) => b.podName.localeCompare(a.podName));
        break;
      case 'severity-desc':
        sorted.sort((a, b) => severityPriority(b.severity) - severityPriority(a.severity));
        break;
      case 'severity-asc':
        sorted.sort((a, b) => severityPriority(a.severity) - severityPriority(b.severity));
        break;
      default:
        break;
    }

    return sorted;
  }, [filteredRecommendations, sortKey]);

  /**
   * Summary statistics for the filtered recommendations.
   * @type {{ podsAffected: number, withSavings: number, withIncrease: number }}
   */
  const filteredSummary = useMemo(() => {
    const podsAffected = filteredRecommendations.length;
    const withSavings = filteredRecommendations.filter((r) => r.savingsPercent > 0).length;
    const withIncrease = filteredRecommendations.filter((r) => r.savingsPercent < 0).length;

    return {
      podsAffected,
      withSavings,
      withIncrease,
    };
  }, [filteredRecommendations]);

  /**
   * Handles search input change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleSearchChange = useCallback((e) => {
    setSearchQuery(e.target.value);
  }, []);

  /**
   * Handles sort select change.
   * @param {React.ChangeEvent<HTMLSelectElement>} e - The change event
   */
  const handleSortChange = useCallback((e) => {
    setSortKey(e.target.value);
  }, []);

  /**
   * Handles severity filter change.
   * @param {React.ChangeEvent<HTMLSelectElement>} e - The change event
   */
  const handleSeverityFilterChange = useCallback((e) => {
    setSeverityFilter(e.target.value);
  }, []);

  /**
   * Clears all filters and resets sort.
   */
  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSeverityFilter('');
    setSortKey('savings-desc');
  }, []);

  const hasActiveFilters = searchQuery !== '' || severityFilter !== '';

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {/* Summary Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Pods Analyzed"
          value={recommendations.length}
          unit="pods"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Estimated Savings"
          value={totalSavings.overallSavingsPercent.toFixed(1)}
          unit="%"
          trend={totalSavings.overallSavingsPercent > 0 ? 'down' : totalSavings.overallSavingsPercent < 0 ? 'up' : 'stable'}
          trendLabel={formatMemory(Math.abs(totalSavings.totalSavedMB))}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Current Total Request"
          value={formatMemory(totalSavings.totalCurrentRequestMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Recommended Total Request"
          value={formatMemory(totalSavings.totalRecommendedRequestMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Filters and Sort Controls */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search by Pod Name */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Filter by pod name…"
              aria-label="Filter recommendations by pod name"
              className="w-full rounded-md border border-gray-300 pl-9 pr-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="severity-filter"
              className="text-xs font-medium text-gray-500 whitespace-nowrap"
            >
              Severity:
            </label>
            <select
              id="severity-filter"
              value={severityFilter}
              onChange={handleSeverityFilterChange}
              className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All</option>
              {severityOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="sort-select"
              className="text-xs font-medium text-gray-500 whitespace-nowrap"
            >
              Sort by:
            </label>
            <select
              id="sort-select"
              value={sortKey}
              onChange={handleSortChange}
              className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Results Summary */}
        <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
          <span>
            Showing {sortedRecommendations.length} of {recommendations.length} recommendations
          </span>
          {filteredSummary.withSavings > 0 && (
            <span className="text-success-700 font-medium">
              {filteredSummary.withSavings} with savings
            </span>
          )}
          {filteredSummary.withIncrease > 0 && (
            <span className="text-critical-700 font-medium">
              {filteredSummary.withIncrease} need increase
            </span>
          )}
        </div>
      </div>

      {/* Recommendation Cards */}
      {sortedRecommendations.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8 text-center">
          <p className="text-sm text-gray-500">
            {hasActiveFilters
              ? 'No recommendations match the current filters'
              : 'No recommendations available'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-2 text-sm font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sortedRecommendations.map((rec) => (
            <RecommendationCard
              key={rec.recommendationId}
              recommendation={rec}
              onApply={onApply}
              showLoadTests={showLoadTests}
            />
          ))}
        </div>
      )}
    </div>
  );
}

RecommendationList.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Callback when the apply button is clicked on a recommendation: (recommendation) => void */
  onApply: PropTypes.func,
  /** Whether to show the load test results section in each card */
  showLoadTests: PropTypes.bool,
};

export default RecommendationList;