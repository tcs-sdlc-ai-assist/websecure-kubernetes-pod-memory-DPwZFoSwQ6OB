import { useState, useMemo, useCallback } from 'react';
import { usePodMetrics } from '../context/MetricsContext.jsx';
import { useAlerts } from '../context/AlertContext.jsx';
import { useAutoscaling } from '../context/AutoscalingContext.jsx';
import { DataTable } from '../components/common/DataTable.jsx';
import { DateRangeFilter, filterByDateRange } from '../components/common/DateRangeFilter.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';
import { MetricCard } from '../components/common/MetricCard.jsx';
import { formatTimestamp } from '../utils/helpers.js';

/**
 * Maps an event type string to a StatusBadge severity.
 * @param {string} type - The event type ('alert' or 'autoscaling')
 * @returns {string} Severity string
 */
function eventTypeSeverity(type) {
  switch (type) {
    case 'alert':
      return 'warning';
    case 'autoscaling':
      return 'info';
    default:
      return 'low';
  }
}

/**
 * Maps an event type string to a human-readable label.
 * @param {string} type - The event type
 * @returns {string} Display label
 */
function eventTypeLabel(type) {
  switch (type) {
    case 'alert':
      return 'Alert';
    case 'autoscaling':
      return 'Autoscaling';
    default:
      return type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Unknown';
  }
}

/**
 * Maps a severity/action to a StatusBadge severity.
 * @param {string} severity - The severity or action string
 * @returns {string} Severity string for StatusBadge
 */
function detailSeverity(severity) {
  switch (severity) {
    case 'critical':
      return 'critical';
    case 'warning':
      return 'warning';
    case 'scale-up':
      return 'warning';
    case 'scale-down':
      return 'info';
    case 'recommendation-update':
      return 'low';
    default:
      return 'info';
  }
}

/**
 * Maps a severity/action to a human-readable label.
 * @param {string} severity - The severity or action string
 * @returns {string} Display label
 */
function detailLabel(severity) {
  switch (severity) {
    case 'critical':
      return 'Critical';
    case 'warning':
      return 'Warning';
    case 'scale-up':
      return 'Scale Up';
    case 'scale-down':
      return 'Scale Down';
    case 'recommendation-update':
      return 'Recommendation Update';
    default:
      return severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : 'Unknown';
  }
}

/**
 * Converts unified event log data to CSV string.
 * @param {Array<Object>} data - The unified event data
 * @returns {string} CSV string
 */
function convertToCSV(data) {
  if (!Array.isArray(data) || data.length === 0) return '';

  const headers = [
    'Timestamp',
    'Type',
    'Pod Name',
    'Detail',
    'Message',
    'Status',
  ];

  const rows = data.map((row) => {
    const timestamp = row.timestamp ? formatTimestamp(row.timestamp, 'yyyy-MM-dd HH:mm:ss') : '';
    const type = eventTypeLabel(row.eventType);
    const podName = row.podName || '';
    const detail = detailLabel(row.detail);
    const message = (row.message || '').replace(/"/g, '""');
    const status = row.status || '';

    return `"${timestamp}","${type}","${podName}","${detail}","${message}","${status}"`;
  });

  return [headers.join(','), ...rows].join('\n');
}

/**
 * Triggers a simulated CSV download in the browser.
 * @param {string} csvContent - The CSV string content
 * @param {string} filename - The filename for the download
 */
function downloadCSV(csvContent, filename) {
  try {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('CSV download failed:', err);
  }
}

/**
 * EventLogPage component.
 * Unified event log page combining autoscaling events and alert events into
 * a single chronological log. Includes type filter (autoscaling/alert/all),
 * date range filter, and export-to-CSV simulation button.
 *
 * @returns {React.ReactElement}
 */
export default function EventLogPage() {
  const { lastUpdated, isRefreshing, refreshMetrics } = usePodMetrics();
  const { alerts } = useAlerts();
  const { autoscalingEvents } = useAutoscaling();

  const [dateRange, setDateRange] = useState({ startDate: null, endDate: null });
  const [typeFilter, setTypeFilter] = useState('all');
  const [exportMessage, setExportMessage] = useState(null);

  /**
   * Unified event data combining alerts and autoscaling events.
   * @type {Array<Object>}
   */
  const unifiedEvents = useMemo(() => {
    const alertEvents = alerts.map((alert) => ({
      id: `alert-${alert.alertId}`,
      eventType: 'alert',
      timestamp: alert.timestamp,
      podName: alert.podName,
      detail: alert.severity,
      message: alert.message,
      status: alert.acknowledged ? 'Acknowledged' : 'Unacknowledged',
      routedTo: alert.routedTo || '',
    }));

    const scalingEvents = autoscalingEvents.map((evt) => ({
      id: `autoscaling-${evt.eventId}`,
      eventType: 'autoscaling',
      timestamp: evt.timestamp,
      podName: evt.podName,
      detail: evt.action,
      message: evt.trigger || `${evt.configType}: ${evt.previousValue} → ${evt.newValue}`,
      status: evt.status ? evt.status.charAt(0).toUpperCase() + evt.status.slice(1) : 'Unknown',
      routedTo: evt.configType || '',
    }));

    const combined = [...alertEvents, ...scalingEvents];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return combined;
  }, [alerts, autoscalingEvents]);

  /**
   * Events filtered by date range.
   * @type {Array<Object>}
   */
  const dateFilteredEvents = useMemo(() => {
    if (!dateRange.startDate && !dateRange.endDate) {
      return unifiedEvents;
    }
    return filterByDateRange(
      unifiedEvents,
      dateRange.startDate,
      dateRange.endDate,
      'timestamp'
    );
  }, [unifiedEvents, dateRange]);

  /**
   * Events filtered by type.
   * @type {Array<Object>}
   */
  const filteredEvents = useMemo(() => {
    if (typeFilter === 'all') return dateFilteredEvents;
    return dateFilteredEvents.filter((evt) => evt.eventType === typeFilter);
  }, [dateFilteredEvents, typeFilter]);

  /**
   * Summary counts for the filtered events.
   * @type {{ total: number, alertCount: number, autoscalingCount: number, criticalAlerts: number, warningAlerts: number, scaleUpCount: number, scaleDownCount: number }}
   */
  const summary = useMemo(() => {
    const total = filteredEvents.length;
    const alertCount = filteredEvents.filter((e) => e.eventType === 'alert').length;
    const autoscalingCount = filteredEvents.filter((e) => e.eventType === 'autoscaling').length;
    const criticalAlerts = filteredEvents.filter((e) => e.eventType === 'alert' && e.detail === 'critical').length;
    const warningAlerts = filteredEvents.filter((e) => e.eventType === 'alert' && e.detail === 'warning').length;
    const scaleUpCount = filteredEvents.filter((e) => e.eventType === 'autoscaling' && e.detail === 'scale-up').length;
    const scaleDownCount = filteredEvents.filter((e) => e.eventType === 'autoscaling' && e.detail === 'scale-down').length;

    return {
      total,
      alertCount,
      autoscalingCount,
      criticalAlerts,
      warningAlerts,
      scaleUpCount,
      scaleDownCount,
    };
  }, [filteredEvents]);

  /**
   * Column definitions for the unified event log table.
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
      id: 'eventType',
      header: 'Type',
      accessor: 'eventType',
      sortable: true,
      searchable: false,
      render: (value) => {
        if (!value) return '—';
        return (
          <StatusBadge
            severity={eventTypeSeverity(value)}
            label={eventTypeLabel(value)}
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
      render: (value) => {
        if (!value) return '—';
        return (
          <StatusBadge
            severity={detailSeverity(value)}
            label={detailLabel(value)}
            size="sm"
          />
        );
      },
    },
    {
      id: 'message',
      header: 'Message',
      accessor: 'message',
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
    {
      id: 'routedTo',
      header: 'Routed To / Type',
      accessor: 'routedTo',
      sortable: true,
      searchable: true,
      render: (value) => {
        if (!value) return '—';
        return (
          <span className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
            {value}
          </span>
        );
      },
    },
  ], []);

  /**
   * Filter definitions for the DataTable dropdown filters.
   * @type {Array<Object>}
   */
  const tableFilters = useMemo(() => {
    const detailValues = [...new Set(filteredEvents.map((e) => e.detail))].sort();
    const detailOptions = detailValues.map((d) => ({
      value: d,
      label: detailLabel(d),
    }));

    const statusValues = [...new Set(filteredEvents.map((e) => e.status))].sort();
    const statusOptions = statusValues.map((s) => ({
      value: s,
      label: s,
    }));

    return [
      {
        id: 'detail',
        label: 'Detail',
        options: detailOptions,
      },
      {
        id: 'status',
        label: 'Status',
        options: statusOptions,
      },
    ];
  }, [filteredEvents]);

  /**
   * Handles date range changes from the DateRangeFilter component.
   * @param {{ startDate: Date|null, endDate: Date|null }} range - The new date range
   */
  const handleRangeChange = useCallback((range) => {
    setDateRange(range);
  }, []);

  /**
   * Handles type filter change.
   * @param {string} type - The type filter value
   */
  const handleTypeFilterChange = useCallback((type) => {
    setTypeFilter(type);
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
   * Handles export to CSV button click.
   * Generates a CSV from the currently filtered events and triggers a download.
   */
  const handleExportCSV = useCallback(() => {
    if (filteredEvents.length === 0) {
      setExportMessage('No events to export');
      setTimeout(() => setExportMessage(null), 3000);
      return;
    }

    try {
      const csvContent = convertToCSV(filteredEvents);
      const timestamp = formatTimestamp(new Date(), 'yyyyMMdd_HHmmss');
      const filename = `websecure_event_log_${timestamp}.csv`;
      downloadCSV(csvContent, filename);

      setExportMessage(`Exported ${filteredEvents.length} event${filteredEvents.length !== 1 ? 's' : ''} to ${filename} (simulated)`);
      setTimeout(() => setExportMessage(null), 4000);
    } catch (err) {
      console.error('Export failed:', err);
      setExportMessage('Export failed. Please try again.');
      setTimeout(() => setExportMessage(null), 3000);
    }
  }, [filteredEvents]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Event Log</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Unified chronological log of autoscaling events and alerts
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

          {/* Export CSV Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredEvents.length === 0}
            className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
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
                d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
            Export CSV
          </button>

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

      {/* Export Success/Error Message */}
      {exportMessage && (
        <div className="rounded-md bg-success-50 border border-success-300 px-4 py-3">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-success-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-success-700">{exportMessage}</p>
          </div>
        </div>
      )}

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Events"
          value={summary.total}
          unit="events"
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Alert Events"
          value={summary.alertCount}
          unit="alerts"
          trend={summary.criticalAlerts > 0 ? 'up' : 'stable'}
          trendLabel={`${summary.criticalAlerts} critical, ${summary.warningAlerts} warning`}
          invertTrend
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
          }
        />
        <MetricCard
          label="Autoscaling Events"
          value={summary.autoscalingCount}
          unit="events"
          trend={summary.scaleUpCount > summary.scaleDownCount ? 'up' : 'stable'}
          trendLabel={`${summary.scaleUpCount} up, ${summary.scaleDownCount} down`}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
          }
        />
        <MetricCard
          label="Filtered View"
          value={filteredEvents.length}
          unit={typeFilter === 'all' ? 'all types' : typeFilter}
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clipRule="evenodd" />
            </svg>
          }
        />
      </div>

      {/* Event Summary Bar */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Event Summary</h3>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Alerts: <span className="font-semibold text-gray-900">{summary.alertCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-brand-500" aria-hidden="true" />
            <span className="text-gray-600">
              Autoscaling: <span className="font-semibold text-gray-900">{summary.autoscalingCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-critical-500" aria-hidden="true" />
            <span className="text-gray-600">
              Critical Alerts: <span className="font-semibold text-gray-900">{summary.criticalAlerts}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-warning-500" aria-hidden="true" />
            <span className="text-gray-600">
              Scale-Up: <span className="font-semibold text-gray-900">{summary.scaleUpCount}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-success-500" aria-hidden="true" />
            <span className="text-gray-600">
              Scale-Down: <span className="font-semibold text-gray-900">{summary.scaleDownCount}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Type Filter Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200">
        <button
          type="button"
          onClick={() => handleTypeFilterChange('all')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            typeFilter === 'all'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
          </svg>
          All Events
          {summary.total > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-gray-100 text-gray-600 text-xs font-medium px-1.5 py-0.5 ml-1">
              {summary.total}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => handleTypeFilterChange('alert')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            typeFilter === 'alert'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
          </svg>
          Alerts
          {summary.alertCount > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-warning-100 text-warning-700 text-xs font-medium px-1.5 py-0.5 ml-1">
              {summary.alertCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => handleTypeFilterChange('autoscaling')}
          className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none ${
            typeFilter === 'autoscaling'
              ? 'border-brand-600 text-brand-700'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          Autoscaling
          {summary.autoscalingCount > 0 && (
            <span className="inline-flex items-center justify-center rounded-full bg-brand-100 text-brand-700 text-xs font-medium px-1.5 py-0.5 ml-1">
              {summary.autoscalingCount}
            </span>
          )}
        </button>
      </div>

      {/* Date Range Filter */}
      <DateRangeFilter
        onRangeChange={handleRangeChange}
        initialStartDate={dateRange.startDate}
        initialEndDate={dateRange.endDate}
        showPresets
        label="Filter Events by Date"
      />

      {/* Filtered Results Summary */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
        <span>
          {filteredEvents.length} event{filteredEvents.length !== 1 ? 's' : ''}
          {typeFilter !== 'all' ? ` (${eventTypeLabel(typeFilter)} only)` : ''}
          {dateRange.startDate || dateRange.endDate ? ' (date filtered)' : ''}
        </span>
        {filteredEvents.length > 0 && (
          <>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-warning-500" aria-hidden="true" />
              {filteredEvents.filter((e) => e.eventType === 'alert').length} alerts
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-brand-500" aria-hidden="true" />
              {filteredEvents.filter((e) => e.eventType === 'autoscaling').length} autoscaling
            </span>
          </>
        )}
      </div>

      {/* Unified Event Log Table */}
      <DataTable
        columns={columns}
        data={filteredEvents}
        keyField="id"
        defaultSortColumn="timestamp"
        defaultSortDirection="desc"
        showSearch
        searchPlaceholder="Search events by pod name, message, status…"
        showPagination
        defaultPageSize={20}
        emptyMessage="No events available for the selected filters"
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
              This unified event log combines simulated alert events and autoscaling events.
              All data is mock/demo only and stored in browser state. The CSV export generates
              a real downloadable file from the currently filtered view. Data older than 30 days
              is automatically purged per the retention policy. Events will reset when the page is refreshed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}