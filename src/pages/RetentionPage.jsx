import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useAlerts } from '../context/AlertContext.jsx';
import { useAutoscaling } from '../context/AutoscalingContext.jsx';
import { useRetention } from '../context/RetentionContext.jsx';
import { RetentionPolicyPanel } from '../components/retention/RetentionPolicyPanel.jsx';
import { DateRangeFilter, filterByDateRange } from '../components/common/DateRangeFilter.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { DataTable } from '../components/common/DataTable.jsx';
import { formatTimestamp } from '../utils/helpers.js';
import { RETENTION_DAYS } from '../utils/constants.js';

/**
 * Maps an event source string to a StatusBadge severity.
 * @param {string} source - The event source ('metrics' | 'alerts' | 'autoscaling')
 * @returns {string} Severity string
 */
function sourceSeverity(source) {
  switch (source) {
    case 'alerts':
      return 'warning';
    case 'autoscaling':
      return 'info';
    case 'metrics':
      return 'low';
    default:
      return 'info';
  }
}

/**
 * Maps an event source string to a human-readable label.
 * @param {string} source - The event source
 * @returns {string} Display label
 */
function sourceLabel(source) {
  switch (source) {
    case 'alerts':
      return 'Alert';
    case 'autoscaling':
      return 'Autoscaling';
    case 'metrics':
      return 'Metrics';
    default:
      return source ? source.charAt(0).toUpperCase() + source.slice(1) : 'Unknown';
  }
}

/**
 * RetentionPage component.
 * Retention policy page displaying RetentionPolicyPanel with policy details,
 * historical data access with DateRangeFilter, and summary of retained data
 * volume (metrics count, events count, alerts count).
 *
 * @returns {React.ReactElement}
 */
export default function RetentionPage() {
  const { podMetrics, lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();
  const { alerts } = useAlerts();
  const { autoscalingEvents } = useAutoscaling();
  const { retentionDays, lastPurgeTimestamp } = useRetention();

  const [activeSection, setActiveSection] = useState('policy');
  const [dateRange, setDateRange] = useState({ startDate: null, endDate: null });

  /**
   * Total number of containers across all pods.
   * @type {number}
   */
  const totalContainers = useMemo(() => {
    return podMetrics.reduce((sum, pod) => sum + pod.containers.length, 0);
  }, [podMetrics]);

  /**
   * Alerts filtered by the selected date range.
   * @type {Array<Object>}
   */
  const dateFilteredAlerts = useMemo(() => {
    if (!dateRange.startDate && !dateRange.endDate) {
      return alerts;
    }
    return filterByDateRange(alerts, dateRange.startDate, dateRange.endDate, 'timestamp');
  }, [alerts, dateRange]);

  /**
   * Autoscaling events filtered by the selected date range.
   * @type {Array<Object>}
   */
  const dateFilteredEvents = useMemo(() => {
    if (!dateRange.startDate && !dateRange.endDate) {
      return autoscalingEvents;
    }
    return filterByDateRange(autoscalingEvents, dateRange.startDate, dateRange.endDate, 'timestamp');
  }, [autoscalingEvents, dateRange]);

  /**
   * Summary counts for retained data.
   * @type {{ metricsCount: number, alertsCount: number, eventsCount: number, totalCount: number, warningAlerts: number, criticalAlerts: number, scaleUpEvents: number, scaleDownEvents: number }}
   */
  const retainedSummary = useMemo(() => {
    const metricsCount = podMetrics.length;
    const alertsCount = dateFilteredAlerts.length;
    const eventsCount = dateFilteredEvents.length;
    const totalCount = metricsCount + alertsCount + eventsCount;
    const warningAlerts = dateFilteredAlerts.filter((a) => a.severity === 'warning').length;
    const criticalAlerts = dateFilteredAlerts.filter((a) => a.severity === 'critical').length;
    const scaleUpEvents = dateFilteredEvents.filter((e) => e.action === 'scale-up').length;
    const scaleDownEvents = dateFilteredEvents.filter((e) => e.action === 'scale-down').length;

    return {
      metricsCount,
      alertsCount,
      eventsCount,
      totalCount,
      warningAlerts,
      criticalAlerts,
      scaleUpEvents,
      scaleDownEvents,
    };
  }, [podMetrics, dateFilteredAlerts, dateFilteredEvents]);

  /**
   * Unified historical data for the data browser table.
   * @type {Array<Object>}
   */
  const historicalData = useMemo(() => {
    const alertRows = dateFilteredAlerts.map((alert) => ({
      id: `alert-${alert.alertId}`,
      timestamp: alert.timestamp,
      source: 'alerts',
      podName: alert.podName,
      detail: alert.severity === 'critical' ? 'Critical' : 'Warning',
      description: alert.message,
      status: alert.acknowledged ? 'Acknowledged' : 'Unacknowledged',
    }));

    const eventRows = dateFilteredEvents.map((evt) => ({
      id: `event-${evt.eventId}`,
      timestamp: evt.timestamp,
      source: 'autoscaling',
      podName: evt.podName,
      detail: evt.action === 'scale-up' ? 'Scale Up' : evt.action === 'scale-down' ? 'Scale Down' : 'Update',
      description: evt.trigger || `${evt.configType}: ${evt.previousValue} → ${evt.newValue}`,
      status: evt.status ? evt.status.charAt(0).toUpperCase() + evt.status.slice(1) : 'Unknown',
    }));

    const combined = [...alertRows, ...eventRows];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return combined;
  }, [dateFilteredAlerts, dateFilteredEvents]);

  /**
   * Column definitions for the historical data table.
   * @type {Array<Object>}
   */
  const columns = useMemo(() => [
    {
      id: 'timestamp',
      header: 'Timestamp',
      accessor: 'timestamp',
      sortable: true,
      searchable: false,
      render: (value) => {
        if (!value) return '—';
        return formatTimestamp(value, 'yyyy-MM-dd HH:mm:ss');
      },
    },
    {
      id: 'source',
      header: 'Source',
      accessor: 'source',
      sortable: true,
      searchable: false,
      render: (value) => {
        if (!value) return '—';
        return (
          <StatusBadge
            severity={sourceSeverity(value)}
            label={sourceLabel(value)}
            size="sm"
          />
        );
      },
    },
    {
      id: 'podName',
      header: 'Pod Name',
      accessor: 'podName',
      sortable: true,
      searchable: true,
      className: 'font-medium text-gray-900',
    },
    {
      id: 'detail',
      header: 'Detail',
      accessor: 'detail',
      sortable: true,
      searchable: true,
    },
    {
      id: 'description',
      header: 'Description',
      accessor: 'description',
      sortable: false,
      searchable: true,
      className: 'max-w-xs truncate',
      render: (value) => {
        if (!value) return '—';
        return (
          <span className="text-sm text-gray-600 truncate block max-w-xs" title={value}>
            {value}
          </span>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessor: 'status',
      sortable: true,
      searchable: true,
      render: (value) => {
        if (!value) return '—';
        let severity = 'info';
        const lower = value.toLowerCase();
        if (lower === 'completed' || lower === 'acknowledged') severity = 'info';
        else if (lower === 'unacknowledged' || lower === 'pending') severity = 'warning';
        else if (lower === 'failed') severity = 'critical';
        return (
          <StatusBadge
            severity={severity}
            label={value}
            size="sm"
          />
        );
      },
    },
  ], []);

  /**
   * Filter definitions for the historical data table.
   * @type {Array<Object>}
   */
  const tableFilters = useMemo(() => {
    const sourceValues = [...new Set(historicalData.map((e) => e.source))].sort();
    const sourceOptions = sourceValues.map((s) => ({
      value: s,
      label: sourceLabel(s),
    }));

    const statusValues = [...new Set(historicalData.map((e) => e.status))].sort();
    const statusOptions = statusValues.map((s) => ({
      value: s,
      label: s,
    }));

    return [
      {
        id: 'source',
        label: 'Source',
        options: sourceOptions,
      },
      {
        id: 'status',
        label: 'Status',
        options: statusOptions,
      },
    ];
  }, [historicalData]);

  /**
   * Handles date range changes from the DateRangeFilter component.
   * @param {{ startDate: Date|null, endDate: Date|null }} range - The new date range
   */
  const handleRangeChange = useCallback((range) => {
    setDateRange(range);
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
          <h2 className="text-lg font-bold text-gray-900">Retention Policy</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Data retention configuration, historical data access, and purge management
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
          label="Retention Window"
          value={retentionDays}
          unit="days"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Pod Metrics"
          value={retainedSummary.metricsCount}
          unit={`pods · ${totalContainers} containers`}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          }
        />
        <MetricCard
          label="Retained Alerts"
          value={retainedSummary.alertsCount}
          unit="alerts"
          trend={retainedSummary.criticalAlerts > 0 ? 'up' : 'stable'}
          trendLabel={`${retainedSummary.criticalAlerts} critical, ${retainedSummary.warningAlerts} warning`}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          }
        />
        <MetricCard
          label="Retained Events"
          value={retainedSummary.eventsCount}
          unit="events"
          trend={retainedSummary.scaleUpEvents > retainedSummary.scaleDownEvents ? 'up' : 'stable'}
          trendLabel={`${retainedSummary.scaleUpEvents} up, ${retainedSummary.scaleDownEvents} down`}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Retained Data Summary */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Retained Data Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-brand-500" aria-hidden="true" />
            <span className="text-gray-600">
              Pods: <span className="font-semibold text-gray-900">{retainedSummary.metricsCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Alerts: <span className="font-semibold text-gray-900">{retainedSummary.alertsCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Events: <span className="font-semibold text-gray-900">{retainedSummary.eventsCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-gray-400" aria-hidden="true" />
            <span className="text-gray-600">
              Total: <span className="font-semibold text-gray-900">{retainedSummary.totalCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto text-xs text-gray-400">
            <span>
              Last purge: {lastPurgeTimestamp
                ? formatTimestamp(lastPurgeTimestamp, 'yyyy-MM-dd HH:mm:ss')
                : 'Never'}
            </span>
          </div>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
        <button
          type="button"
          onClick={() => handleSectionChange('policy')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'policy'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
          Retention Policy
        </button>
        <button
          type="button"
          onClick={() => handleSectionChange('history')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            activeSection === 'history'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
          </svg>
          Historical Data
          {retainedSummary.totalCount > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 ml-1">
              {retainedSummary.totalCount}
            </span>
          )}
        </button>
      </div>

      {/* Section Content */}
      {activeSection === 'policy' && (
        <RetentionPolicyPanel
          showDocumentation
        />
      )}

      {activeSection === 'history' && (
        <div className="space-y-4">
          {/* Date Range Filter */}
          <DateRangeFilter
            onRangeChange={handleRangeChange}
            initialStartDate={dateRange.startDate}
            initialEndDate={dateRange.endDate}
            showPresets
            label="Filter Historical Data by Date"
          />

          {/* Filtered Results Summary */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
            <span>
              {historicalData.length} record{historicalData.length !== 1 ? 's' : ''}
              {dateRange.startDate || dateRange.endDate ? ' (date filtered)' : ''}
            </span>
            {historicalData.length > 0 && (
              <>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-warning-500" aria-hidden="true" />
                  {historicalData.filter((e) => e.source === 'alerts').length} alerts
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-brand-500" aria-hidden="true" />
                  {historicalData.filter((e) => e.source === 'autoscaling').length} autoscaling events
                </span>
              </>
            )}
          </div>

          {/* Historical Data Table */}
          <DataTable
            columns={columns}
            data={historicalData}
            keyField="id"
            defaultSortColumn="timestamp"
            defaultSortDirection="desc"
            showSearch
            searchPlaceholder="Search historical data by pod name, description…"
            showPagination
            defaultPageSize={20}
            emptyMessage="No historical data available for the selected date range"
            filters={tableFilters}
          />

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
                  This historical data view combines simulated alerts and autoscaling events.
                  All data is mock/demo only and stored in browser state. Data older than {RETENTION_DAYS} days
                  is automatically purged per the retention policy. Records will reset when the page is refreshed.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Data Volume View (visible when on policy tab) */}
      {activeSection === 'policy' && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zm6-4a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zm6-3a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Retained Data Volume</h3>
            </div>
            <button
              type="button"
              onClick={() => handleSectionChange('history')}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              Browse Data →
            </button>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-md border border-gray-200 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-gray-500">Pod Metrics</span>
                  <StatusBadge severity="low" label="In-Memory" size="sm" />
                </div>
                <p className="text-2xl font-bold text-gray-900">{retainedSummary.metricsCount}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {totalContainers} container{totalContainers !== 1 ? 's' : ''} across {retainedSummary.metricsCount} pod{retainedSummary.metricsCount !== 1 ? 's' : ''}
                </p>
              </div>
              <div className="rounded-md border border-warning-200 bg-warning-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-warning-700">Alerts</span>
                  <StatusBadge severity="warning" label="localStorage" size="sm" />
                </div>
                <p className="text-2xl font-bold text-warning-800">{retainedSummary.alertsCount}</p>
                <p className="text-xs text-warning-600 mt-1">
                  {retainedSummary.criticalAlerts} critical · {retainedSummary.warningAlerts} warning
                </p>
              </div>
              <div className="rounded-md border border-brand-200 bg-brand-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-brand-700">Autoscaling Events</span>
                  <StatusBadge severity="info" label="localStorage" size="sm" />
                </div>
                <p className="text-2xl font-bold text-brand-800">{retainedSummary.eventsCount}</p>
                <p className="text-xs text-brand-600 mt-1">
                  {retainedSummary.scaleUpEvents} scale-up · {retainedSummary.scaleDownEvents} scale-down
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}