import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useAlerts } from '../context/AlertContext.jsx';
import { AlertThresholdConfig } from '../components/alerts/AlertThresholdConfig.jsx';
import { AlertsTable } from '../components/alerts/AlertsTable.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { formatTimestamp } from '../utils/helpers.js';

/**
 * AlertsPage component.
 * Alerts page displaying AlertThresholdConfig for threshold settings,
 * AlertsTable for all alerts with filtering by severity and date,
 * and summary cards for active warning/critical alert counts.
 *
 * @returns {React.ReactElement}
 */
export default function AlertsPage() {
  const { lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();
  const {
    alerts,
    getAlertSummary,
    getOnCallTeams,
  } = useAlerts();

  const [activeSection, setActiveSection] = useState('alerts');

  /**
   * Alert summary from context.
   * @type {{ totalAlerts: number, warningCount: number, criticalCount: number, acknowledgedCount: number, unacknowledgedCount: number }}
   */
  const alertSummary = useMemo(() => getAlertSummary(), [getAlertSummary]);

  /**
   * On-call teams from context.
   * @type {Array<string>}
   */
  const onCallTeams = useMemo(() => getOnCallTeams(), [getOnCallTeams]);

  /**
   * Recent alerts (last 5).
   * @type {Array<Object>}
   */
  const recentAlerts = useMemo(() => {
    return alerts.slice(0, 5);
  }, [alerts]);

  /**
   * Number of unique pods with unacknowledged alerts.
   * @type {number}
   */
  const affectedPodCount = useMemo(() => {
    const unacknowledged = alerts.filter((a) => !a.acknowledged);
    const uniquePods = new Set(unacknowledged.map((a) => a.podName));
    return uniquePods.size;
  }, [alerts]);

  /**
   * Handles manual refresh button click.
   */
  const handleRefresh = useCallback(() => {
    if (!isRefreshing) {
      refreshMetrics();
    }
  }, [isRefreshing, refreshMetrics]);

  /**
   * Handles section tab change.
   * @param {string} section - The section to switch to
   */
  const handleSectionChange = useCallback((section) => {
    setActiveSection(section);
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Alerts</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Memory utilization alerts, threshold configuration, and on-call routing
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
          label="Total Alerts"
          value={alertSummary.totalAlerts}
          unit="alerts"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          }
        />
        <MetricCard
          label="Warning Alerts"
          value={alertSummary.warningCount}
          unit="warnings"
          trend={alertSummary.warningCount > 5 ? 'up' : alertSummary.warningCount === 0 ? 'down' : 'stable'}
          trendLabel={alertSummary.warningCount > 5 ? 'Elevated' : alertSummary.warningCount === 0 ? 'None' : 'Normal'}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Critical Alerts"
          value={alertSummary.criticalCount}
          unit="critical"
          trend={alertSummary.criticalCount > 3 ? 'up' : alertSummary.criticalCount === 0 ? 'down' : 'stable'}
          trendLabel={alertSummary.criticalCount > 3 ? 'High' : alertSummary.criticalCount === 0 ? 'None' : 'Normal'}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Unacknowledged"
          value={alertSummary.unacknowledgedCount}
          unit="pending"
          trend={alertSummary.unacknowledgedCount > 5 ? 'up' : alertSummary.unacknowledgedCount === 0 ? 'down' : 'stable'}
          trendLabel={`${affectedPodCount} pod${affectedPodCount !== 1 ? 's' : ''} affected`}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Alert Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Alert Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Warning: <span className="font-semibold text-gray-900">{alertSummary.warningCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-critical-500" aria-hidden="true" />
            <span className="text-gray-600">
              Critical: <span className="font-semibold text-gray-900">{alertSummary.criticalCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Acknowledged: <span className="font-semibold text-gray-900">{alertSummary.acknowledgedCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-gray-400" aria-hidden="true" />
            <span className="text-gray-600">
              Unacknowledged: <span className="font-semibold text-gray-900">{alertSummary.unacknowledgedCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto text-xs text-gray-400">
            <span>{onCallTeams.length} on-call team{onCallTeams.length !== 1 ? 's' : ''} configured</span>
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
        <button
          type="button"
          onClick={() => handleSectionChange('alerts')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'alerts'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
          </svg>
          All Alerts
          {alertSummary.totalAlerts > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 ml-1">
              {alertSummary.totalAlerts}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => handleSectionChange('config')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'config'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
          </svg>
          Threshold Configuration
        </button>
      </div>

      {/* Section Content */}
      {activeSection === 'alerts' && (
        <AlertsTable
          title="Alert History"
          defaultPageSize={10}
          showDateFilter
        />
      )}

      {activeSection === 'config' && (
        <AlertThresholdConfig
          showDocumentation
        />
      )}

      {/* Recent Alerts Quick View (visible when on config tab) */}
      {activeSection === 'config' && recentAlerts.length > 0 && (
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
              onClick={() => handleSectionChange('alerts')}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {recentAlerts.map((alert) => (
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
                <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                  {alert.acknowledged ? (
                    <StatusBadge severity="info" label="Acknowledged" size="sm" />
                  ) : (
                    <StatusBadge severity="warning" label="Pending" size="sm" />
                  )}
                  <span className="text-xs text-gray-400 whitespace-nowrap">
                    {formatTimestamp(alert.timestamp, 'MM/dd HH:mm')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}