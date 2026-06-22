import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useAlerts } from '../../context/AlertContext.jsx';
import { DataTable } from '../common/DataTable.jsx';
import { DateRangeFilter, filterByDateRange } from '../common/DateRangeFilter.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { formatTimestamp } from '../../utils/helpers.js';

/**
 * Maps a severity string to a StatusBadge severity prop.
 * @param {string} severity - The alert severity
 * @returns {string} StatusBadge severity string
 */
function severityToBadge(severity) {
  switch (severity) {
    case 'critical':
      return 'critical';
    case 'warning':
      return 'warning';
    default:
      return 'info';
  }
}

/**
 * Maps a severity string to a human-readable label.
 * @param {string} severity - The alert severity
 * @returns {string} Display label
 */
function severityLabel(severity) {
  switch (severity) {
    case 'critical':
      return 'Critical';
    case 'warning':
      return 'Warning';
    default:
      return severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : 'Unknown';
  }
}

/**
 * Extracts unique severity values from the data for filter options.
 * @param {Array<Object>} data - Alert data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getSeverityFilterOptions(data) {
  const severities = [...new Set(data.map((row) => row.severity))];
  severities.sort();
  return severities.map((s) => ({
    value: s,
    label: severityLabel(s),
  }));
}

/**
 * Extracts unique routedTo values from the data for filter options.
 * @param {Array<Object>} data - Alert data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getTeamFilterOptions(data) {
  const teams = [...new Set(data.map((row) => row.routedTo))];
  teams.sort();
  return teams.map((t) => ({
    value: t,
    label: t,
  }));
}

/**
 * Extracts unique acknowledged status values from the data for filter options.
 * @param {Array<Object>} data - Alert data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getAcknowledgedFilterOptions() {
  return [
    { value: 'true', label: 'Acknowledged' },
    { value: 'false', label: 'Unacknowledged' },
  ];
}

/**
 * AlertsTable component.
 * Table component displaying all alerts: alertId, timestamp, pod name,
 * severity (with StatusBadge), message, routed-to team, acknowledged status.
 * Sortable by severity and timestamp. Includes acknowledge button.
 * Uses DataTable with date filtering. Alerts are loaded from AlertContext.
 *
 * @param {{
 *   className?: string,
 *   title?: string,
 *   defaultPageSize?: number,
 *   showDateFilter?: boolean,
 *   onRowClick?: function,
 * }} props
 * @returns {React.ReactElement}
 */
export function AlertsTable({
  className = '',
  title = '',
  defaultPageSize = 10,
  showDateFilter = true,
  onRowClick = null,
}) {
  const { alerts, acknowledgeAlert } = useAlerts();

  const [dateRange, setDateRange] = useState({ startDate: null, endDate: null });

  /**
   * Handles date range changes from the DateRangeFilter component.
   * @param {{ startDate: Date|null, endDate: Date|null }} range - The new date range
   */
  const handleRangeChange = useCallback((range) => {
    setDateRange(range);
  }, []);

  /**
   * Handles acknowledging an alert.
   * @param {React.MouseEvent} e - The click event
   * @param {string} alertId - The alert ID to acknowledge
   */
  const handleAcknowledge = useCallback((e, alertId) => {
    e.stopPropagation();
    acknowledgeAlert(alertId);
  }, [acknowledgeAlert]);

  /**
   * Alerts filtered by the selected date range.
   * @type {Array<Object>}
   */
  const dateFilteredAlerts = useMemo(() => {
    if (!dateRange.startDate && !dateRange.endDate) {
      return alerts;
    }
    return filterByDateRange(
      alerts,
      dateRange.startDate,
      dateRange.endDate,
      'timestamp'
    );
  }, [alerts, dateRange]);

  /**
   * Table data derived from filtered alerts.
   * @type {Array<Object>}
   */
  const tableData = useMemo(() => {
    return dateFilteredAlerts.map((alert) => ({
      id: alert.alertId,
      alertId: alert.alertId,
      timestamp: alert.timestamp,
      podName: alert.podName,
      severity: alert.severity,
      message: alert.message,
      routedTo: alert.routedTo,
      acknowledged: alert.acknowledged,
    }));
  }, [dateFilteredAlerts]);

  /**
   * Column definitions for the alerts table.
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
      id: 'podName',
      header: 'Pod Name',
      accessor: 'podName',
      sortable: true,
      searchable: true,
      className: 'font-medium text-gray-900',
    },
    {
      id: 'severity',
      header: 'Severity',
      accessor: 'severity',
      sortable: true,
      searchable: true,
      render: (value) => {
        if (!value) return '—';
        return (
          <StatusBadge
            severity={severityToBadge(value)}
            label={severityLabel(value)}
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
      id: 'routedTo',
      header: 'Routed To',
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
    {
      id: 'acknowledged',
      header: 'Status',
      accessor: 'acknowledged',
      sortable: true,
      searchable: false,
      render: (value, row) => {
        if (value) {
          return (
            <StatusBadge
              severity="info"
              label="Acknowledged"
              size="sm"
            />
          );
        }
        return (
          <button
            type="button"
            onClick={(e) => handleAcknowledge(e, row.alertId)}
            className="inline-flex items-center gap-1 rounded-md border border-warning-300 bg-warning-50 px-2 py-0.5 text-xs font-medium text-warning-700 shadow-sm hover:bg-warning-100 focus:outline-none focus:ring-2 focus:ring-warning-500 focus:ring-offset-1 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3 w-3"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
            Acknowledge
          </button>
        );
      },
    },
  ], [handleAcknowledge]);

  /**
   * Filter definitions for the DataTable dropdown filters.
   * @type {Array<Object>}
   */
  const filters = useMemo(() => {
    const severityOptions = getSeverityFilterOptions(tableData);
    const teamOptions = getTeamFilterOptions(tableData);
    const acknowledgedOptions = getAcknowledgedFilterOptions();

    return [
      {
        id: 'severity',
        label: 'Severity',
        options: severityOptions,
      },
      {
        id: 'routedTo',
        label: 'Team',
        options: teamOptions,
      },
      {
        id: 'acknowledged',
        label: 'Status',
        options: acknowledgedOptions,
      },
    ];
  }, [tableData]);

  return (
    <div className={`space-y-4 ${className}`.trim()}>
      {title && (
        <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
      )}

      {/* Date Range Filter */}
      {showDateFilter && (
        <DateRangeFilter
          onRangeChange={handleRangeChange}
          initialStartDate={dateRange.startDate}
          initialEndDate={dateRange.endDate}
          showPresets
          label="Filter Alerts by Date"
        />
      )}

      {/* Alert Summary */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
        <span>
          {tableData.length} alert{tableData.length !== 1 ? 's' : ''}
          {dateRange.startDate || dateRange.endDate ? ' (filtered)' : ''}
        </span>
        {tableData.length > 0 && (
          <>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-critical-500" aria-hidden="true" />
              {tableData.filter((a) => a.severity === 'critical').length} critical
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-warning-500" aria-hidden="true" />
              {tableData.filter((a) => a.severity === 'warning').length} warning
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-success-500" aria-hidden="true" />
              {tableData.filter((a) => a.acknowledged).length} acknowledged
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-gray-400" aria-hidden="true" />
              {tableData.filter((a) => !a.acknowledged).length} unacknowledged
            </span>
          </>
        )}
      </div>

      {/* Alerts Table */}
      <DataTable
        columns={columns}
        data={tableData}
        keyField="id"
        defaultSortColumn="timestamp"
        defaultSortDirection="desc"
        showSearch
        searchPlaceholder="Search alerts by pod name, message, team…"
        showPagination
        defaultPageSize={defaultPageSize}
        emptyMessage="No alerts available"
        filters={filters}
        onRowClick={onRowClick}
      />
    </div>
  );
}

AlertsTable.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Optional title displayed above the alerts table */
  title: PropTypes.string,
  /** Default number of rows per page */
  defaultPageSize: PropTypes.number,
  /** Whether to show the date range filter */
  showDateFilter: PropTypes.bool,
  /** Callback when a row is clicked: (row) => void */
  onRowClick: PropTypes.func,
};

export default AlertsTable;