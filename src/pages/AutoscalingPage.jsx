import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useAutoscaling } from '../context/AutoscalingContext.jsx';
import { AutoscalingConfigPanel } from '../components/autoscaling/AutoscalingConfigPanel.jsx';
import { ScalingSimulator } from '../components/autoscaling/ScalingSimulator.jsx';
import { AutoscalingEventLog } from '../components/autoscaling/AutoscalingEventLog.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { formatTimestamp } from '../utils/helpers.js';

/**
 * AutoscalingPage component.
 * Autoscaling page displaying AutoscalingConfigPanel for HPA/VPA settings,
 * ScalingSimulator for interactive event simulation, and AutoscalingEventLog
 * for event history. Includes summary metric cards and section navigation.
 *
 * @returns {React.ReactElement}
 */
export default function AutoscalingPage() {
  const { lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();
  const {
    hpaConfigs,
    vpaConfigs,
    autoscalingEvents,
    getAutoscalingSummary,
  } = useAutoscaling();

  const [activeSection, setActiveSection] = useState('config');

  /**
   * Autoscaling summary from context.
   * @type {{ totalEvents: number, scaleUpCount: number, scaleDownCount: number, recommendationUpdateCount: number, failedCount: number, completedCount: number, pendingCount: number }}
   */
  const summary = useMemo(() => getAutoscalingSummary(), [getAutoscalingSummary]);

  /**
   * Recent autoscaling events (last 5).
   * @type {Array<Object>}
   */
  const recentEvents = useMemo(() => {
    return autoscalingEvents.slice(0, 5);
  }, [autoscalingEvents]);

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
          <h2 className="text-lg font-bold text-gray-900">Autoscaling</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            HPA/VPA configuration, scaling simulation, and event history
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
          label="Total Events"
          value={summary.totalEvents}
          unit="events"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Scale-Up Events"
          value={summary.scaleUpCount}
          unit="events"
          trend={summary.scaleUpCount > summary.scaleDownCount ? 'up' : 'stable'}
          trendLabel={`${summary.scaleDownCount} scale-down`}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="HPA Configs"
          value={hpaConfigs.length}
          unit="configs"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="VPA Configs"
          value={vpaConfigs.length}
          unit="configs"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Event Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Autoscaling Event Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Scale-Up: <span className="font-semibold text-gray-900">{summary.scaleUpCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-brand-500" aria-hidden="true" />
            <span className="text-gray-600">
              Scale-Down: <span className="font-semibold text-gray-900">{summary.scaleDownCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Updates: <span className="font-semibold text-gray-900">{summary.recommendationUpdateCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Completed: <span className="font-semibold text-gray-900">{summary.completedCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-critical-500" aria-hidden="true" />
            <span className="text-gray-600">
              Failed: <span className="font-semibold text-gray-900">{summary.failedCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-gray-400" aria-hidden="true" />
            <span className="text-gray-600">
              Pending: <span className="font-semibold text-gray-900">{summary.pendingCount}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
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
          Configuration
        </button>
        <button
          type="button"
          onClick={() => handleSectionChange('simulator')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'simulator'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
          </svg>
          Simulator
        </button>
        <button
          type="button"
          onClick={() => handleSectionChange('events')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'events'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
          </svg>
          Event Log
          {summary.totalEvents > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 ml-1">
              {summary.totalEvents}
            </span>
          )}
        </button>
      </div>

      {/* Section Content */}
      {activeSection === 'config' && (
        <AutoscalingConfigPanel
          showDocumentation
          defaultTab="hpa"
        />
      )}

      {activeSection === 'simulator' && (
        <ScalingSimulator defaultEventType="scale-up" />
      )}

      {activeSection === 'events' && (
        <AutoscalingEventLog
          title="Autoscaling Event History"
          defaultPageSize={10}
          showDateFilter
        />
      )}

      {/* Recent Events Quick View (always visible at bottom) */}
      {activeSection !== 'events' && recentEvents.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Recent Scaling Events</h3>
            </div>
            <button
              type="button"
              onClick={() => handleSectionChange('events')}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {recentEvents.map((evt) => (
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
                      {evt.configType} · {evt.previousValue} → {evt.newValue} · {evt.memoryUtilizationPercent.toFixed(1)}% memory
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
            ))}
          </div>
        </div>
      )}
    </div>
  );
}