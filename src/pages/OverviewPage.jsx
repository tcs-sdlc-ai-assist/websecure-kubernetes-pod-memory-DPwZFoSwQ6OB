import { useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useAlerts } from '../context/AlertContext.jsx';
import { useAutoscaling } from '../context/AutoscalingContext.jsx';
import { useRecommendations } from '../context/RecommendationContext.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { PodMemoryBarChart } from '../components/charts/PodMemoryBarChart.jsx';
import { MemoryUsageChart } from '../components/charts/MemoryUsageChart.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { calculatePercentage, formatTimestamp } from '../utils/helpers.js';
import { generateTimeSeriesData } from '../data/mockPods.js';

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
 * OverviewPage component.
 * Dashboard overview page displaying summary MetricCards (total pods, avg memory
 * utilization, active alerts, recent scaling events), a PodMemoryBarChart, and a
 * MemoryUsageChart for cluster-wide trends. Links to detailed views.
 *
 * @returns {React.ReactElement}
 */
export default function OverviewPage() {
  const { podMetrics } = usePodMetrics();
  const { alerts, getAlertSummary } = useAlerts();
  const { autoscalingEvents, getAutoscalingSummary } = useAutoscaling();
  const { recommendations, calculateTotalSavings } = useRecommendations();
  const navigate = useNavigate();

  /**
   * Total number of pods.
   * @type {number}
   */
  const totalPods = podMetrics.length;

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
   * Alert summary from context.
   * @type {{ totalAlerts: number, warningCount: number, criticalCount: number, acknowledgedCount: number, unacknowledgedCount: number }}
   */
  const alertSummary = useMemo(() => getAlertSummary(), [getAlertSummary]);

  /**
   * Autoscaling summary from context.
   * @type {{ totalEvents: number, scaleUpCount: number, scaleDownCount: number, recommendationUpdateCount: number, failedCount: number, completedCount: number, pendingCount: number }}
   */
  const autoscalingSummary = useMemo(() => getAutoscalingSummary(), [getAutoscalingSummary]);

  /**
   * Total savings summary from recommendations.
   * @type {{ totalCurrentRequestMB: number, totalRecommendedRequestMB: number, totalSavedMB: number, overallSavingsPercent: number }}
   */
  const totalSavings = useMemo(() => calculateTotalSavings(), [calculateTotalSavings]);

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
   * Cluster-wide time-series data for the MemoryUsageChart.
   * Uses the first pod's time-series as a representative trend.
   * @type {Array<Object>}
   */
  const clusterTimeSeries = useMemo(() => {
    if (podMetrics.length === 0) return [];

    // Generate time-series for the first pod as a representative cluster trend
    const firstPod = podMetrics[0];
    const timeSeries = generateTimeSeriesData(firstPod.podId, { days: 7, pointsPerDay: 24 });

    // Scale the values to represent cluster-wide totals
    const scaleFactor = podMetrics.length;
    return timeSeries.map((point) => ({
      ...point,
      memoryUsageMB: parseFloat((point.memoryUsageMB * scaleFactor * 0.8).toFixed(1)),
      memoryLimitMB: parseFloat((point.memoryLimitMB * scaleFactor * 0.8).toFixed(1)),
      memoryRequestMB: parseFloat((point.memoryRequestMB * scaleFactor * 0.8).toFixed(1)),
      usagePercent: point.usagePercent,
    }));
  }, [podMetrics]);

  /**
   * Recent autoscaling events (last 5).
   * @type {Array<Object>}
   */
  const recentEvents = useMemo(() => {
    return autoscalingEvents.slice(0, 5);
  }, [autoscalingEvents]);

  /**
   * Recent alerts (last 5).
   * @type {Array<Object>}
   */
  const recentAlerts = useMemo(() => {
    return alerts.slice(0, 5);
  }, [alerts]);

  /**
   * Number of pods with critical utilization.
   * @type {number}
   */
  const criticalPodCount = useMemo(() => {
    return podMetrics.filter((pod) => {
      const totalUsage = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimit = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      const util = totalLimit > 0 ? (totalUsage / totalLimit) * 100 : 0;
      return util >= 90;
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
      return util >= 75 && util < 90;
    }).length;
  }, [podMetrics]);

  /**
   * Navigates to the memory monitoring page.
   */
  const handleViewMemory = useCallback(() => {
    navigate('/dashboard/memory');
  }, [navigate]);

  /**
   * Navigates to the alerts page.
   */
  const handleViewAlerts = useCallback(() => {
    navigate('/dashboard/alerts');
  }, [navigate]);

  /**
   * Navigates to the autoscaling page.
   */
  const handleViewAutoscaling = useCallback(() => {
    navigate('/dashboard/autoscaling');
  }, [navigate]);

  /**
   * Navigates to the recommendations page.
   */
  const handleViewRecommendations = useCallback(() => {
    navigate('/dashboard/recommendations');
  }, [navigate]);

  /**
   * Navigates to the event log page.
   */
  const handleViewEvents = useCallback(() => {
    navigate('/dashboard/events');
  }, [navigate]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Dashboard Overview</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Cluster-wide memory monitoring summary
          </p>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Pods"
          value={totalPods}
          unit="pods"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Avg Memory Utilization"
          value={avgUtilization.toFixed(1)}
          unit="%"
          trend={avgUtilization >= 75 ? 'up' : avgUtilization <= 40 ? 'down' : 'stable'}
          trendLabel={avgUtilization >= 75 ? 'High' : avgUtilization <= 40 ? 'Low' : 'Normal'}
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
          label="Active Alerts"
          value={alertSummary.unacknowledgedCount}
          unit="unacknowledged"
          trend={alertSummary.unacknowledgedCount > 5 ? 'up' : alertSummary.unacknowledgedCount === 0 ? 'down' : 'stable'}
          trendLabel={`${alertSummary.totalAlerts} total`}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          }
        />
        <MetricCard
          label="Scaling Events"
          value={autoscalingSummary.totalEvents}
          unit="events"
          trend={autoscalingSummary.scaleUpCount > autoscalingSummary.scaleDownCount ? 'up' : 'stable'}
          trendLabel={`${autoscalingSummary.scaleUpCount} up / ${autoscalingSummary.scaleDownCount} down`}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Secondary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Memory Usage"
          value={formatMemory(totalUsageMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Total Memory Limit"
          value={formatMemory(totalLimitMB)}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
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
          label="Recommendations"
          value={recommendations.length}
          unit="pods"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Pod Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">Pod Health Summary</h3>
          <button
            type="button"
            onClick={handleViewMemory}
            className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
          >
            View Details →
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Healthy: <span className="font-semibold text-gray-900">{totalPods - warningPodCount - criticalPodCount}</span>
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
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

        {/* Cluster-Wide Memory Usage Trend */}
        <MemoryUsageChart
          data={clusterTimeSeries}
          height={350}
          showThresholds
          showLimit
          showRequest={false}
          showBrush={clusterTimeSeries.length > 20}
          yAxisMode="percent"
          title="Cluster Memory Utilization Trend (7 Days)"
        />
      </div>

      {/* Recent Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Alerts */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-warning-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Recent Alerts</h3>
            </div>
            <button
              type="button"
              onClick={handleViewAlerts}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {recentAlerts.length === 0 ? (
              <div className="flex items-center justify-center h-24 text-sm text-gray-500">
                No recent alerts
              </div>
            ) : (
              recentAlerts.map((alert) => (
                <div
                  key={alert.alertId}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StatusBadge
                      severity={alert.severity === 'critical' ? 'critical' : 'warning'}
                      label={alert.severity === 'critical' ? 'Critical' : 'Warning'}
                      size="sm"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium text-gray-900 truncate">
                        {alert.podName}
                      </span>
                      <span className="text-xs text-gray-500 truncate max-w-[250px]">
                        {alert.message}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0 ml-3">
                    {formatTimestamp(alert.timestamp, 'MM/dd HH:mm')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Scaling Events */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Recent Scaling Events</h3>
            </div>
            <button
              type="button"
              onClick={handleViewEvents}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {recentEvents.length === 0 ? (
              <div className="flex items-center justify-center h-24 text-sm text-gray-500">
                No recent scaling events
              </div>
            ) : (
              recentEvents.map((evt) => (
                <div
                  key={evt.eventId}
                  className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StatusBadge
                      severity={evt.action === 'scale-up' ? 'warning' : evt.action === 'scale-down' ? 'info' : 'low'}
                      label={evt.action === 'scale-up' ? 'Scale Up' : evt.action === 'scale-down' ? 'Scale Down' : 'Update'}
                      size="sm"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium text-gray-900 truncate">
                        {evt.podName}
                      </span>
                      <span className="text-xs text-gray-500">
                        {evt.configType} · {evt.previousValue} → {evt.newValue} replicas
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <StatusBadge
                      severity={evt.status === 'completed' ? 'info' : evt.status === 'failed' ? 'critical' : 'warning'}
                      label={evt.status.charAt(0).toUpperCase() + evt.status.slice(1)}
                      size="sm"
                    />
                    <span className="text-xs text-gray-400 whitespace-nowrap">
                      {formatTimestamp(evt.timestamp, 'MM/dd HH:mm')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Quick Navigation Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={handleViewMemory}
          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors text-left"
        >
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-50 flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-brand-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900">Memory Monitoring</span>
            <span className="text-xs text-gray-500">Detailed pod metrics & charts</span>
          </div>
        </button>

        <button
          type="button"
          onClick={handleViewRecommendations}
          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors text-left"
        >
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-success-50 flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-success-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900">Recommendations</span>
            <span className="text-xs text-gray-500">Right-sizing & savings</span>
          </div>
        </button>

        <button
          type="button"
          onClick={handleViewAutoscaling}
          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors text-left"
        >
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-warning-50 flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-warning-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900">Autoscaling</span>
            <span className="text-xs text-gray-500">HPA/VPA configuration</span>
          </div>
        </button>

        <button
          type="button"
          onClick={handleViewAlerts}
          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors text-left"
        >
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-critical-50 flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-critical-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900">Alerts</span>
            <span className="text-xs text-gray-500">Threshold alerts & routing</span>
          </div>
        </button>
      </div>
    </div>
  );
}