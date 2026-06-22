import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useRetention } from '../../context/RetentionContext.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { MetricCard } from '../common/MetricCard.jsx';
import { formatTimestamp } from '../../utils/helpers.js';
import { RETENTION_DAYS, REFRESH_INTERVAL_MS } from '../../utils/constants.js';

/**
 * Data types that are retained by the system.
 * @type {Array<{ key: string, label: string, description: string, storageKey: string }>}
 */
const RETAINED_DATA_TYPES = [
  {
    key: 'metrics',
    label: 'Pod Metrics',
    description: 'Memory usage, requests, limits, and utilization data for all monitored pods and their containers.',
    storageKey: 'In-memory (refreshed on load)',
  },
  {
    key: 'alerts',
    label: 'Alerts',
    description: 'Warning and critical alerts generated when pod memory usage exceeds configured thresholds.',
    storageKey: 'websecure_alerts_v1',
  },
  {
    key: 'events',
    label: 'Autoscaling Events',
    description: 'Scale-up, scale-down, and recommendation update events from HPA and VPA autoscalers.',
    storageKey: 'websecure_autoscalingEvents_v1',
  },
  {
    key: 'recommendations',
    label: 'Right-Sizing Recommendations',
    description: 'Memory right-sizing recommendations with load test results and savings estimates.',
    storageKey: 'In-memory (refreshed on load)',
  },
];

/**
 * Reads the count of items stored in a localStorage key.
 * @param {string} key - The localStorage key
 * @returns {number} Number of items, or 0 if not found or not an array
 */
function getStoredItemCount(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return 0;
    return parsed.length;
  } catch {
    return 0;
  }
}

/**
 * Formats milliseconds into a human-readable duration string.
 * @param {number} ms - Duration in milliseconds
 * @returns {string} Formatted duration string
 */
function formatDuration(ms) {
  if (typeof ms !== 'number' || isNaN(ms) || ms <= 0) return '—';
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

/**
 * RetentionPolicyPanel component.
 * Panel component displaying data retention policy information: retention period
 * (30 days), data types retained (metrics, events, alerts), purge schedule.
 * Includes a manual 'Purge Old Data' button and shows last purge timestamp.
 *
 * @param {{
 *   className?: string,
 *   showDocumentation?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
export function RetentionPolicyPanel({
  className = '',
  showDocumentation = true,
}) {
  const {
    purgeAll,
    purgeOldAlerts,
    purgeOldEvents,
    retentionDays,
    lastPurgeTimestamp,
    retentionPolicy,
  } = useRetention();

  const [isPurging, setIsPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState(null);
  const [error, setError] = useState(null);

  /**
   * Counts of stored items for display.
   * @type {{ alerts: number, events: number }}
   */
  const storedCounts = useMemo(() => {
    return {
      alerts: getStoredItemCount(retentionPolicy.alertsStorageKey),
      events: getStoredItemCount(retentionPolicy.eventsStorageKey),
    };
  }, [retentionPolicy, lastPurgeTimestamp]);

  /**
   * Formatted purge interval for display.
   * @type {string}
   */
  const purgeIntervalDisplay = useMemo(() => {
    return formatDuration(retentionPolicy.purgeIntervalMs);
  }, [retentionPolicy.purgeIntervalMs]);

  /**
   * Handles the manual purge button click.
   * Triggers purge of all data older than the retention window.
   */
  const handlePurgeAll = useCallback(() => {
    setIsPurging(true);
    setError(null);
    setPurgeResult(null);

    setTimeout(() => {
      try {
        const result = purgeAll();

        if (result.status === 'success') {
          setPurgeResult({
            alertsPurged: result.alertsPurged,
            eventsPurged: result.eventsPurged,
            timestamp: new Date().toISOString(),
          });
        } else {
          setError('Purge operation encountered an error. Some data may not have been cleaned.');
        }
      } catch (err) {
        console.error('Purge failed:', err);
        setError('An unexpected error occurred during the purge operation.');
      } finally {
        setIsPurging(false);
      }
    }, 300);
  }, [purgeAll]);

  /**
   * Handles purging only alerts.
   */
  const handlePurgeAlerts = useCallback(() => {
    setIsPurging(true);
    setError(null);
    setPurgeResult(null);

    setTimeout(() => {
      try {
        const result = purgeOldAlerts();

        if (result.status === 'success') {
          setPurgeResult({
            alertsPurged: result.purgedCount,
            eventsPurged: 0,
            timestamp: new Date().toISOString(),
          });
        } else {
          setError('Failed to purge old alerts.');
        }
      } catch (err) {
        console.error('Alert purge failed:', err);
        setError('An unexpected error occurred while purging alerts.');
      } finally {
        setIsPurging(false);
      }
    }, 200);
  }, [purgeOldAlerts]);

  /**
   * Handles purging only autoscaling events.
   */
  const handlePurgeEvents = useCallback(() => {
    setIsPurging(true);
    setError(null);
    setPurgeResult(null);

    setTimeout(() => {
      try {
        const result = purgeOldEvents();

        if (result.status === 'success') {
          setPurgeResult({
            alertsPurged: 0,
            eventsPurged: result.purgedCount,
            timestamp: new Date().toISOString(),
          });
        } else {
          setError('Failed to purge old events.');
        }
      } catch (err) {
        console.error('Event purge failed:', err);
        setError('An unexpected error occurred while purging events.');
      } finally {
        setIsPurging(false);
      }
    }, 200);
  }, [purgeOldEvents]);

  /**
   * Clears the purge result message.
   */
  const handleDismissResult = useCallback(() => {
    setPurgeResult(null);
    setError(null);
  }, []);

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {/* Purge Success Message */}
      {purgeResult && (
        <div className="rounded-md bg-success-50 border border-success-300 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-success-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <p className="text-sm text-success-700">
                Purge completed: {purgeResult.alertsPurged} alert{purgeResult.alertsPurged !== 1 ? 's' : ''} and {purgeResult.eventsPurged} event{purgeResult.eventsPurged !== 1 ? 's' : ''} removed.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismissResult}
              aria-label="Dismiss purge result"
              className="rounded-md p-1 text-success-600 hover:text-success-800 hover:bg-success-100 focus:outline-none focus:ring-2 focus:ring-success-500 focus:ring-offset-1 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="rounded-md bg-critical-50 border border-critical-300 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-critical-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
              <p className="text-sm text-critical-700">{error}</p>
            </div>
            <button
              type="button"
              onClick={handleDismissResult}
              aria-label="Dismiss error"
              className="rounded-md p-1 text-critical-600 hover:text-critical-800 hover:bg-critical-100 focus:outline-none focus:ring-2 focus:ring-critical-500 focus:ring-offset-1 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Retention Period"
          value={retentionDays}
          unit="days"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Stored Alerts"
          value={storedCounts.alerts}
          unit="items"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          }
        />
        <MetricCard
          label="Stored Events"
          value={storedCounts.events}
          unit="items"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Purge Interval"
          value={purgeIntervalDisplay}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Retention Policy Card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
            <div className="flex flex-col">
              <h2 className="text-sm font-semibold text-gray-900">Data Retention Policy</h2>
              <span className="text-xs text-gray-500">
                Configure and manage data retention for the dashboard
              </span>
            </div>
          </div>
          <StatusBadge severity="info" label={`${retentionDays} day retention`} size="sm" />
        </div>

        {/* Body */}
        <div className="p-5 space-y-6">
          {/* Policy Configuration */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Policy Configuration</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Retention Window</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">{retentionDays} days</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Auto-Purge Interval</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">{purgeIntervalDisplay}</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Last Purge</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {lastPurgeTimestamp
                    ? formatTimestamp(lastPurgeTimestamp, 'yyyy-MM-dd HH:mm:ss')
                    : 'Never'}
                </p>
              </div>
            </div>
          </div>

          {/* Retained Data Types */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Retained Data Types</h4>
            <div className="space-y-3">
              {RETAINED_DATA_TYPES.map((dataType) => (
                <div
                  key={dataType.key}
                  className="rounded-md border border-gray-200 p-4 flex items-start gap-3"
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-50 flex-shrink-0 mt-0.5">
                    {dataType.key === 'metrics' && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                      </svg>
                    )}
                    {dataType.key === 'alerts' && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
                      </svg>
                    )}
                    {dataType.key === 'events' && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                      </svg>
                    )}
                    {dataType.key === 'recommendations' && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900">{dataType.label}</span>
                      <span className="text-xs text-gray-400 font-mono truncate">{dataType.storageKey}</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{dataType.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Purge Actions */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Manual Purge Actions</h4>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePurgeAll}
                disabled={isPurging}
                className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-brand-300 disabled:cursor-not-allowed"
              >
                {isPurging ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 animate-spin" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                    </svg>
                    Purging…
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Purge Old Data
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePurgeAlerts}
                disabled={isPurging}
                className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
                </svg>
                Purge Alerts Only
              </button>

              <button
                type="button"
                onClick={handlePurgeEvents}
                disabled={isPurging}
                className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                </svg>
                Purge Events Only
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Purge removes data older than {retentionDays} days from browser localStorage. Mock data is regenerated on page refresh.
            </p>
          </div>

          {/* Storage Details */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Storage Details</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-md border border-gray-200 p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Alerts Storage Key</span>
                  <StatusBadge
                    severity={storedCounts.alerts > 0 ? 'info' : 'low'}
                    label={`${storedCounts.alerts} items`}
                    size="sm"
                  />
                </div>
                <p className="text-sm font-mono text-gray-700 truncate">{retentionPolicy.alertsStorageKey}</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Events Storage Key</span>
                  <StatusBadge
                    severity={storedCounts.events > 0 ? 'info' : 'low'}
                    label={`${storedCounts.events} items`}
                    size="sm"
                  />
                </div>
                <p className="text-sm font-mono text-gray-700 truncate">{retentionPolicy.eventsStorageKey}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Documentation Section */}
      {showDocumentation && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Data Retention Policy Guide</h3>
            </div>
          </div>
          <div className="p-5 space-y-5 text-sm text-gray-700 leading-relaxed">
            {/* Retention Window */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Retention Window
              </h4>
              <p className="mb-2">
                The dashboard retains historical data for a configurable retention window, currently set
                to <strong>{retentionDays} days</strong>. Data older than this window is automatically
                purged during periodic cleanup cycles.
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Retention Period:</strong> {retentionDays} days from the current date. Any data
                  with a timestamp older than this window is eligible for purging.
                </li>
                <li>
                  <strong>Auto-Purge Schedule:</strong> The system automatically checks for and removes
                  expired data every {purgeIntervalDisplay}. This runs in the background while the
                  dashboard is open.
                </li>
                <li>
                  <strong>Manual Purge:</strong> Use the &quot;Purge Old Data&quot; button above to immediately
                  remove all expired data without waiting for the next automatic cycle.
                </li>
              </ul>
            </div>

            {/* Data Types */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Data Types &amp; Storage
              </h4>
              <p className="mb-2">
                The dashboard stores different types of data using different mechanisms:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Pod Metrics:</strong> Held in-memory only and regenerated from mock data on each
                  page load. Not persisted to localStorage.
                </li>
                <li>
                  <strong>Alerts:</strong> User-generated and system-generated alerts are persisted to
                  localStorage under the key <code className="text-xs bg-gray-100 px-1 rounded">{retentionPolicy.alertsStorageKey}</code>.
                  Mock alerts are regenerated on page load.
                </li>
                <li>
                  <strong>Autoscaling Events:</strong> Scaling events and simulation results are persisted
                  to localStorage under the key <code className="text-xs bg-gray-100 px-1 rounded">{retentionPolicy.eventsStorageKey}</code>.
                  Mock events are regenerated on page load.
                </li>
                <li>
                  <strong>Recommendations:</strong> Held in-memory only and recomputed dynamically based
                  on current pod metrics. Not persisted to localStorage.
                </li>
              </ul>
            </div>

            {/* Purge Behavior */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Purge Behavior
              </h4>
              <p className="mb-2">
                When a purge is triggered (either automatically or manually), the system:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  Reads the stored alerts and events from localStorage.
                </li>
                <li>
                  Filters out any entries with a timestamp older than {retentionDays} days from the current date.
                </li>
                <li>
                  Writes the filtered data back to localStorage, effectively removing expired entries.
                </li>
                <li>
                  Reports the number of purged items for each data type.
                </li>
              </ul>
            </div>

            {/* Simulation Note */}
            <div className="rounded-md bg-warning-50 border border-warning-300 px-4 py-3">
              <div className="flex items-start gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-warning-600 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="text-xs font-semibold text-warning-800">Simulation Mode</p>
                  <p className="text-xs text-warning-700 mt-0.5">
                    All data retention operations are simulated using browser localStorage. No actual
                    backend data stores are affected. Mock data (alerts, events, metrics) is regenerated
                    each time the page is loaded, so purging only affects user-generated data stored
                    during the current browser session. Clearing browser storage or refreshing the page
                    will reset all data to the default mock state.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

RetentionPolicyPanel.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Whether to show the documentation section */
  showDocumentation: PropTypes.bool,
};

export default RetentionPolicyPanel;