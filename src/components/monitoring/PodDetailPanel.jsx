import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { usePodMetrics } from '../../context/MetricsContext.jsx';
import { useRecommendations } from '../../context/RecommendationContext.jsx';
import { useAlerts } from '../../context/AlertContext.jsx';
import { MemoryUsageChart } from '../charts/MemoryUsageChart.jsx';
import { MemoryGaugeChart } from '../charts/MemoryGaugeChart.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { calculatePercentage, formatTimestamp } from '../../utils/helpers.js';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';
import { generateTimeSeriesData } from '../../data/mockPods.js';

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
 * PodDetailPanel component.
 * Expandable detail panel for a single pod showing container-level metrics,
 * memory usage chart over time, current status, and quick links to
 * recommendations and alerts for that pod.
 *
 * @param {{
 *   podId: string,
 *   defaultExpanded?: boolean,
 *   className?: string,
 *   onClose?: function,
 * }} props
 * @returns {React.ReactElement}
 */
export function PodDetailPanel({
  podId,
  defaultExpanded = true,
  className = '',
  onClose = null,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const { podMetrics } = usePodMetrics();
  const { getRecommendationByPodName } = useRecommendations();
  const { getAlertsByPodName } = useAlerts();
  const navigate = useNavigate();

  /**
   * The pod metric object for the given podId.
   * @type {Object|undefined}
   */
  const pod = useMemo(() => {
    return podMetrics.find((p) => p.podId === podId);
  }, [podMetrics, podId]);

  /**
   * Total memory usage across all containers in MB.
   * @type {number}
   */
  const totalUsageMB = useMemo(() => {
    if (!pod) return 0;
    return pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
  }, [pod]);

  /**
   * Total memory request across all containers in MB.
   * @type {number}
   */
  const totalRequestMB = useMemo(() => {
    if (!pod) return 0;
    return pod.containers.reduce((sum, c) => sum + c.memoryRequestMB, 0);
  }, [pod]);

  /**
   * Total memory limit across all containers in MB.
   * @type {number}
   */
  const totalLimitMB = useMemo(() => {
    if (!pod) return 0;
    return pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
  }, [pod]);

  /**
   * Overall utilization percentage.
   * @type {number}
   */
  const utilizationPercent = useMemo(() => {
    if (totalLimitMB <= 0) return 0;
    return calculatePercentage(totalUsageMB, totalLimitMB);
  }, [totalUsageMB, totalLimitMB]);

  /**
   * Time-series data for the memory usage chart.
   * @type {Array<Object>}
   */
  const timeSeriesData = useMemo(() => {
    if (!pod) return [];
    return generateTimeSeriesData(pod.podId, { days: 7, pointsPerDay: 24 });
  }, [pod]);

  /**
   * Recommendation for this pod, if any.
   * @type {Object|undefined}
   */
  const recommendation = useMemo(() => {
    if (!pod) return undefined;
    return getRecommendationByPodName(pod.podName);
  }, [pod, getRecommendationByPodName]);

  /**
   * Alerts for this pod.
   * @type {Array<Object>}
   */
  const podAlerts = useMemo(() => {
    if (!pod) return [];
    return getAlertsByPodName(pod.podName);
  }, [pod, getAlertsByPodName]);

  /**
   * Unacknowledged alerts count.
   * @type {number}
   */
  const unacknowledgedAlertCount = useMemo(() => {
    return podAlerts.filter((a) => !a.acknowledged).length;
  }, [podAlerts]);

  /**
   * Toggles the expanded state of the panel.
   */
  const handleToggleExpand = useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  /**
   * Navigates to the alerts page.
   */
  const handleViewAlerts = useCallback(() => {
    navigate('/dashboard/alerts');
  }, [navigate]);

  /**
   * Navigates to the recommendations page.
   */
  const handleViewRecommendations = useCallback(() => {
    navigate('/dashboard/recommendations');
  }, [navigate]);

  if (!pod) {
    return (
      <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 ${className}`.trim()}>
        <div className="flex items-center justify-center h-24 text-sm text-gray-500">
          Pod not found
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${className}`.trim()}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50 cursor-pointer select-none hover:bg-gray-100 transition-colors"
        onClick={handleToggleExpand}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggleExpand();
          }
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* Expand/Collapse Icon */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 text-gray-500 flex-shrink-0 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>

          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900 truncate">
              {pod.podName}
            </span>
            <span className="text-xs text-gray-500">
              {pod.namespace} · {pod.containers.length} container{pod.containers.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Status Badge */}
          {pod.status === 'OOMKilled' || pod.status === 'CrashLoopBackOff' ? (
            <StatusBadge
              severity={pod.status === 'OOMKilled' ? 'critical' : 'critical'}
              label={pod.status}
              size="sm"
            />
          ) : pod.status === 'Pending' ? (
            <StatusBadge severity="warning" label={pod.status} size="sm" />
          ) : (
            <StatusBadge percentage={utilizationPercent} size="sm" />
          )}

          {/* Unacknowledged Alert Count */}
          {unacknowledgedAlertCount > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-critical-100 text-critical-700 text-xs font-medium px-2 py-0.5">
              {unacknowledgedAlertCount} alert{unacknowledgedAlertCount !== 1 ? 's' : ''}
            </span>
          )}

          {/* Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Close pod detail panel"
              className="rounded-md p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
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
          )}
        </div>
      </div>

      {/* Expandable Content */}
      {expanded && (
        <div className="p-5 space-y-6">
          {/* Pod Summary Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Gauge Chart */}
            <div className="flex justify-center">
              <MemoryGaugeChart
                percentage={utilizationPercent}
                size={160}
                podName={pod.podName}
                usageMB={parseFloat(totalUsageMB.toFixed(1))}
                limitMB={parseFloat(totalLimitMB.toFixed(1))}
                className="border-0 shadow-none p-0"
              />
            </div>

            {/* Pod Info */}
            <div className="flex flex-col gap-2 text-sm col-span-2">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <div>
                  <span className="text-xs font-medium text-gray-500">Status</span>
                  <p className="text-sm font-medium text-gray-900">{pod.status}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Restarts</span>
                  <p className="text-sm font-medium text-gray-900">{pod.restartCount}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Total Usage</span>
                  <p className="text-sm font-medium text-gray-900">{formatMemory(totalUsageMB)}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Total Request</span>
                  <p className="text-sm font-medium text-gray-900">{formatMemory(totalRequestMB)}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Total Limit</span>
                  <p className="text-sm font-medium text-gray-900">{formatMemory(totalLimitMB)}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Utilization</span>
                  <p className="text-sm font-medium text-gray-900">{utilizationPercent.toFixed(1)}%</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Created</span>
                  <p className="text-sm font-medium text-gray-900">{formatTimestamp(pod.createdAt, 'yyyy-MM-dd HH:mm')}</p>
                </div>
                <div>
                  <span className="text-xs font-medium text-gray-500">Last Updated</span>
                  <p className="text-sm font-medium text-gray-900">{formatTimestamp(pod.lastUpdated, 'yyyy-MM-dd HH:mm')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Container-Level Metrics */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-3">Container Metrics</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Container</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Usage</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Request</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Limit</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Utilization</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pod.containers.map((container) => {
                    const containerUtil = container.memoryLimitMB > 0
                      ? calculatePercentage(container.memoryUsageMB, container.memoryLimitMB)
                      : 0;

                    return (
                      <tr key={container.containerName} className="bg-white hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-2 text-sm font-medium text-gray-900 whitespace-nowrap">
                          {container.containerName}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                          {formatMemory(container.memoryUsageMB)}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                          {formatMemory(container.memoryRequestMB)}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                          {formatMemory(container.memoryLimitMB)}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                          {containerUtil.toFixed(1)}%
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <StatusBadge percentage={containerUtil} size="sm" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Memory Usage Chart Over Time */}
          {timeSeriesData.length > 0 && (
            <MemoryUsageChart
              data={timeSeriesData}
              height={280}
              showThresholds
              showLimit
              showRequest={false}
              showBrush={timeSeriesData.length > 20}
              yAxisMode="mb"
              title="Memory Usage (Last 7 Days)"
            />
          )}

          {/* Quick Links */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-200">
            {/* Recommendation Link */}
            {recommendation && (
              <button
                type="button"
                onClick={handleViewRecommendations}
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-3.5 w-3.5 text-brand-600"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                    clipRule="evenodd"
                  />
                </svg>
                View Recommendation
                {recommendation.savingsPercent > 0 && (
                  <span className="text-success-600 font-semibold">
                    ({recommendation.savingsPercent.toFixed(1)}% savings)
                  </span>
                )}
              </button>
            )}

            {/* Alerts Link */}
            <button
              type="button"
              onClick={handleViewAlerts}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5 text-warning-600"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z"
                />
              </svg>
              View Alerts
              {podAlerts.length > 0 && (
                <span className="text-gray-500">
                  ({podAlerts.length} total)
                </span>
              )}
            </button>

            {/* Recent Alerts Summary */}
            {podAlerts.length > 0 && (
              <div className="flex items-center gap-2 ml-auto text-xs text-gray-500">
                <span>Latest alert:</span>
                <span className="font-medium text-gray-700">
                  {formatTimestamp(podAlerts[0].timestamp, 'MM/dd HH:mm')}
                </span>
                <StatusBadge severity={podAlerts[0].severity} size="sm" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

PodDetailPanel.propTypes = {
  /** The pod ID to display details for */
  podId: PropTypes.string.isRequired,
  /** Whether the panel is expanded by default */
  defaultExpanded: PropTypes.bool,
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Callback when the close button is clicked */
  onClose: PropTypes.func,
};

export default PodDetailPanel;