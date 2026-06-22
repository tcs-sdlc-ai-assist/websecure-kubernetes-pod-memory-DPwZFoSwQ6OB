import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { PodMetricsTable } from '../components/monitoring/PodMetricsTable.jsx';
import { PodDetailPanel } from '../components/monitoring/PodDetailPanel.jsx';
import { MemoryUsageChart } from '../components/charts/MemoryUsageChart.jsx';
import { MemoryGaugeChart } from '../components/charts/MemoryGaugeChart.jsx';
import { PodMemoryBarChart } from '../components/charts/PodMemoryBarChart.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { calculatePercentage, formatTimestamp } from '../utils/helpers.js';
import { generateTimeSeriesData } from '../data/mockPods.js';
import { ALERT_THRESHOLDS } from '../utils/constants.js';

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
 * MonitoringPage component.
 * Memory monitoring page displaying PodMetricsTable with all pods,
 * PodDetailPanel for selected pod, auto-refresh indicator, and
 * MemoryUsageChart for selected pod's historical data.
 * Includes search and filter controls.
 *
 * @returns {React.ReactElement}
 */
export default function MonitoringPage() {
  const { podMetrics, lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();

  const [selectedPodId, setSelectedPodId] = useState(null);
  const [chartMode, setChartMode] = useState('mb');

  /**
   * The currently selected pod metric object.
   * @type {Object|undefined}
   */
  const selectedPod = useMemo(() => {
    if (!selectedPodId) return undefined;
    return podMetrics.find((p) => p.podId === selectedPodId);
  }, [podMetrics, selectedPodId]);

  /**
   * Time-series data for the selected pod's memory usage chart.
   * @type {Array<Object>}
   */
  const selectedPodTimeSeries = useMemo(() => {
    if (!selectedPodId) return [];
    return generateTimeSeriesData(selectedPodId, { days: 7, pointsPerDay: 24 });
  }, [selectedPodId]);

  /**
   * Average memory utilization across all pods.
   * @type {number}
   */
  const avgUtilization = useMemo(() => {
    if (podMetrics.length === 0) return 0;

    const utilizations = podMetrics.map((pod) => {
      const totalUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      return totalLimitMB > 0 ? calculatePercentage(totalUsageMB, totalLimitMB) : 0;
    });

    const sum = utilizations.reduce((acc, val) => acc + val, 0);
    return parseFloat((sum / utilizations.length).toFixed(1));
  }, [podMetrics]);

  /**
   * Total memory usage across all pods in MB.
   * @type {number}
   */
  const totalUsageMB = useMemo(() => {
    return podMetrics.reduce((sum, pod) => {
      return sum + pod.containers.reduce((cSum, c) => cSum + c.memoryUsageMB, 0);
    }, 0);
  }, [podMetrics]);

  /**
   * Total memory limit across all pods in MB.
   * @type {number}
   */
  const totalLimitMB = useMemo(() => {
    return podMetrics.reduce((sum, pod) => {
      return sum + pod.containers.reduce((cSum, c) => cSum + c.memoryLimitMB, 0);
    }, 0);
  }, [podMetrics]);

  /**
   * Total memory request across all pods in MB.
   * @type {number}
   */
  const totalRequestMB = useMemo(() => {
    return podMetrics.reduce((sum, pod) => {
      return sum + pod.containers.reduce((cSum, c) => cSum + c.memoryRequestMB, 0);
    }, 0);
  }, [podMetrics]);

  /**
   * Number of pods with critical utilization.
   * @type {number}
   */
  const criticalPodCount = useMemo(() => {
    return podMetrics.filter((pod) => {
      const totalUsage = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimit = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      const util = totalLimit > 0 ? (totalUsage / totalLimit) * 100 : 0;
      return util >= ALERT_THRESHOLDS.critical;
    }).length;
  }, [podMetrics]);

  /**
   * Number of pods with warning utilization.
   * @type {number}
   */
  const warningPodCount = useMemo(() => {
    return podMetrics.filter((pod) => {
      const totalUsage = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimit = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      const util = totalLimit > 0 ? (totalUsage / totalLimit) * 100 : 0;
      return util >= ALERT_THRESHOLDS.warning && util < ALERT_THRESHOLDS.critical;
    }).length;
  }, [podMetrics]);

  /**
   * Pod data formatted for the PodMemoryBarChart.
   * @type {Array<Object>}
   */
  const barChartData = useMemo(() => {
    return podMetrics.map((pod) => {
      const usageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const requestMB = pod.containers.reduce((sum, c) => sum + c.memoryRequestMB, 0);
      const limitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);

      return {
        podName: pod.podName,
        usageMB: parseFloat(usageMB.toFixed(1)),
        requestMB: parseFloat(requestMB.toFixed(1)),
        limitMB: parseFloat(limitMB.toFixed(1)),
      };
    });
  }, [podMetrics]);

  /**
   * Handles row click in the PodMetricsTable.
   * @param {Object} row - The clicked row data
   */
  const handleRowClick = useCallback((row) => {
    if (row && row.podId) {
      setSelectedPodId((prev) => (prev === row.podId ? null : row.podId));
    }
  }, []);

  /**
   * Handles closing the pod detail panel.
   */
  const handleCloseDetail = useCallback(() => {
    setSelectedPodId(null);
  }, []);

  /**
   * Handles manual refresh button click.
   */
  const handleRefresh = useCallback(() => {
    if (!isRefreshing) {
      refreshMetrics();
    }
  }, [isRefreshing, refreshMetrics]);

  /**
   * Handles chart mode toggle.
   * @param {string} mode - The chart mode ('mb' or 'percent')
   */
  const handleChartModeChange = useCallback((mode) => {
    setChartMode(mode);
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Memory Monitoring</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Detailed pod memory metrics and historical trends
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
            aria-label="Refresh metrics"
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

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Pods"
          value={podMetrics.length}
          unit="pods"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Avg Utilization"
          value={avgUtilization.toFixed(1)}
          unit="%"
          trend={avgUtilization >= ALERT_THRESHOLDS.warning ? 'up' : avgUtilization <= 40 ? 'down' : 'stable'}
          trendLabel={avgUtilization >= ALERT_THRESHOLDS.warning ? 'High' : avgUtilization <= 40 ? 'Low' : 'Normal'}
          invertTrend
          showThresholdBar
          thresholdPercentage={avgUtilization}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Total Usage"
          value={formatMemory(totalUsageMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Total Limit"
          value={formatMemory(totalLimitMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Pod Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Pod Health Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Healthy: <span className="font-semibold text-gray-900">{podMetrics.length - warningPodCount - criticalPodCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Warning: <span className="font-semibold text-gray-900">{warningPodCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-critical-500" aria-hidden="true" />
            <span className="text-gray-600">
              Critical: <span className="font-semibold text-gray-900">{criticalPodCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto text-xs text-gray-400">
            <span>Warning ≥{ALERT_THRESHOLDS.warning}%</span>
            <span>·</span>
            <span>Critical ≥{ALERT_THRESHOLDS.critical}%</span>
          </div>
        </div>
      </div>

      {/* Pod Memory Bar Chart */}
      <PodMemoryBarChart
        data={barChartData}
        height={350}
        layout="grouped"
        showUsage
        showRequest
        showLimit
        showThresholds
        title="Pod Memory: Usage vs Request vs Limit"
        sortBy="utilization"
        sortDirection="desc"
      />

      {/* Pod Metrics Table */}
      <PodMetricsTable
        title="All Pod Metrics"
        defaultPageSize={10}
        onRowClick={handleRowClick}
      />

      {/* Selected Pod Detail */}
      {selectedPodId && (
        <div className="space-y-6">
          {/* Section Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">
                Pod Detail: {selectedPod ? selectedPod.podName : 'Loading…'}
              </h3>
            </div>

            {/* Chart Mode Toggle */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleChartModeChange('mb')}
                className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                  chartMode === 'mb'
                    ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                    : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
                }`}
              >
                MB
              </button>
              <button
                type="button"
                onClick={() => handleChartModeChange('percent')}
                className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                  chartMode === 'percent'
                    ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                    : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
                }`}
              >
                %
              </button>
            </div>
          </div>

          {/* Pod Detail Panel */}
          <PodDetailPanel
            podId={selectedPodId}
            defaultExpanded
            onClose={handleCloseDetail}
          />

          {/* Historical Memory Usage Chart */}
          {selectedPodTimeSeries.length > 0 && (
            <MemoryUsageChart
              data={selectedPodTimeSeries}
              height={350}
              showThresholds
              showLimit
              showRequest
              showBrush={selectedPodTimeSeries.length > 20}
              yAxisMode={chartMode}
              title={`Memory Usage Trend — ${selectedPod ? selectedPod.podName : ''} (Last 7 Days)`}
            />
          )}
        </div>
      )}

      {/* Empty State when no pod is selected */}
      {!selectedPodId && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8 text-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-10 w-10 text-gray-300 mx-auto mb-3"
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
          <p className="text-sm text-gray-500">
            Select a pod from the table above to view detailed metrics and historical trends
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Click on any row in the pod metrics table to expand its detail panel
          </p>
        </div>
      )}
    </div>
  );
}