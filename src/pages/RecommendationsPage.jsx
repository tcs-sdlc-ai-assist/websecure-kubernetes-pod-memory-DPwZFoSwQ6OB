import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useRecommendations } from '../context/RecommendationContext.jsx';
import { RecommendationList } from '../components/recommendations/RecommendationList.jsx';
import { PodMemoryBarChart } from '../components/charts/PodMemoryBarChart.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { formatTimestamp } from '../utils/helpers.js';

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
 * RecommendationsPage component.
 * Recommendations page displaying RecommendationList with all right-sizing
 * recommendations, summary statistics, and PodMemoryBarChart comparing
 * current vs. recommended values.
 *
 * @returns {React.ReactElement}
 */
export default function RecommendationsPage() {
  const { podMetrics, lastUpdated, isRefreshing } = usePodMetrics();
  const { recommendations, calculateTotalSavings, refreshRecommendations } = useRecommendations();

  const [applyMessage, setApplyMessage] = useState(null);

  /**
   * Total savings summary computed from all recommendations.
   * @type {{ totalCurrentRequestMB: number, totalRecommendedRequestMB: number, totalSavedMB: number, overallSavingsPercent: number }}
   */
  const totalSavings = useMemo(() => calculateTotalSavings(), [calculateTotalSavings]);

  /**
   * Number of recommendations with positive savings (downsizing).
   * @type {number}
   */
  const downsizeCount = useMemo(() => {
    return recommendations.filter((r) => r.savingsPercent > 0).length;
  }, [recommendations]);

  /**
   * Number of recommendations with negative savings (upsizing needed).
   * @type {number}
   */
  const upsizeCount = useMemo(() => {
    return recommendations.filter((r) => r.savingsPercent < 0).length;
  }, [recommendations]);

  /**
   * Number of recommendations with critical severity.
   * @type {number}
   */
  const criticalCount = useMemo(() => {
    return recommendations.filter((r) => r.severity === 'critical' || r.severity === 'high').length;
  }, [recommendations]);

  /**
   * Bar chart data comparing current vs recommended memory requests.
   * @type {Array<Object>}
   */
  const comparisonBarData = useMemo(() => {
    return recommendations.map((rec) => ({
      podName: rec.podName,
      usageMB: parseFloat(rec.currentRequestMB.toFixed(1)),
      requestMB: parseFloat(rec.recommendedRequestMB.toFixed(1)),
      limitMB: parseFloat(rec.currentLimitMB.toFixed(1)),
    }));
  }, [recommendations]);

  /**
   * Bar chart data comparing current vs recommended memory limits.
   * @type {Array<Object>}
   */
  const limitComparisonData = useMemo(() => {
    return recommendations.map((rec) => ({
      podName: rec.podName,
      usageMB: parseFloat(rec.currentLimitMB.toFixed(1)),
      requestMB: parseFloat(rec.recommendedLimitMB.toFixed(1)),
      limitMB: parseFloat(rec.currentLimitMB.toFixed(1)),
    }));
  }, [recommendations]);

  /**
   * Handles applying a recommendation (simulated).
   * @param {Object} recommendation - The recommendation to apply
   */
  const handleApply = useCallback((recommendation) => {
    setApplyMessage(
      `Recommendation for "${recommendation.podName}" applied successfully (simulated). ` +
      `Request: ${formatMemory(recommendation.currentRequestMB)} → ${formatMemory(recommendation.recommendedRequestMB)}, ` +
      `Limit: ${formatMemory(recommendation.currentLimitMB)} → ${formatMemory(recommendation.recommendedLimitMB)}`
    );
    setTimeout(() => setApplyMessage(null), 5000);
  }, []);

  /**
   * Handles manual refresh of recommendations.
   */
  const handleRefresh = useCallback(() => {
    if (!isRefreshing) {
      refreshRecommendations();
    }
  }, [isRefreshing, refreshRecommendations]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Right-Sizing Recommendations</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Memory optimization recommendations with simulated load test results
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Auto-Refresh Indicator */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span
              className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${isRefreshing ? 'bg-brand-500 animate-pulse' : 'bg-success-500'}`}
              aria-hidden="true"
            />
            <span>
              {isRefreshing
                ? 'Refreshing…'
                : lastUpdated
                  ? `Updated ${formatTimestamp(lastUpdated, 'HH:mm:ss')}`
                  : 'Awaiting refresh…'}
            </span>
          </div>

          {/* Manual Refresh Button */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Refresh recommendations"
            className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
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
            Refresh
          </button>
        </div>
      </div>

      {/* Apply Success Message */}
      {applyMessage && (
        <div className="rounded-md bg-success-50 border border-success-300 px-4 py-3">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-success-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-success-700">{applyMessage}</p>
          </div>
        </div>
      )}

      {/* Overview Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Recommendations"
          value={recommendations.length}
          unit="pods"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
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
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Can Downsize"
          value={downsizeCount}
          unit="pods"
          trend={downsizeCount > 0 ? 'down' : 'stable'}
          trendLabel={downsizeCount > 0 ? 'Savings available' : 'None'}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Need Increase"
          value={upsizeCount}
          unit="pods"
          trend={upsizeCount > 0 ? 'up' : 'stable'}
          trendLabel={criticalCount > 0 ? `${criticalCount} critical` : 'None critical'}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Recommendation Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Recommendation Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Downsize: <span className="font-semibold text-gray-900">{downsizeCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-critical-500" aria-hidden="true" />
            <span className="text-gray-600">
              Upsize: <span className="font-semibold text-gray-900">{upsizeCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-gray-400" aria-hidden="true" />
            <span className="text-gray-600">
              No Change: <span className="font-semibold text-gray-900">{recommendations.length - downsizeCount - upsizeCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-gray-400">
              Current Total Request: {formatMemory(totalSavings.totalCurrentRequestMB)}
            </span>
            <span className="text-xs text-gray-400">·</span>
            <span className="text-xs text-gray-400">
              Recommended Total: {formatMemory(totalSavings.totalRecommendedRequestMB)}
            </span>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Request vs Recommended Request */}
        <PodMemoryBarChart
          data={comparisonBarData}
          height={350}
          layout="grouped"
          showUsage
          showRequest
          showLimit={false}
          showThresholds={false}
          title="Current Request vs Recommended Request"
          sortBy="usage"
          sortDirection="desc"
        />

        {/* Current Limit vs Recommended Limit */}
        <PodMemoryBarChart
          data={limitComparisonData}
          height={350}
          layout="grouped"
          showUsage
          showRequest
          showLimit={false}
          showThresholds={false}
          title="Current Limit vs Recommended Limit"
          sortBy="usage"
          sortDirection="desc"
        />
      </div>

      {/* Simulation Note */}
      <div className="rounded-md bg-warning-50 border border-warning-300 px-4 py-3">
        <div className="flex items-start gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 text-warning-600 flex-shrink-0 mt-0.5"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <div>
            <p className="text-xs font-semibold text-warning-800">Simulation Mode</p>
            <p className="text-xs text-warning-700 mt-0.5">
              All recommendations are generated from simulated pod metrics and mock load test results.
              Applying a recommendation is simulated and does not modify any actual Kubernetes resources.
              Recommendations are recomputed dynamically based on current mock metrics and will change on refresh.
            </p>
          </div>
        </div>
      </div>

      {/* Recommendation List */}
      <RecommendationList
        onApply={handleApply}
        showLoadTests
      />
    </div>
  );
}