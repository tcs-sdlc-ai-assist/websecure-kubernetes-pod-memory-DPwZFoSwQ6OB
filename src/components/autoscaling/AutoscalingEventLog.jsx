import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useAutoscaling } from '../../context/AutoscalingContext.jsx';
import { DataTable } from '../common/DataTable.jsx';
import { DateRangeFilter, filterByDateRange } from '../common/DateRangeFilter.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { formatTimestamp } from '../../utils/helpers.js';

/**
 * Maps an action string to a severity for the StatusBadge.
 * @param {string} action - The autoscaling action
 * @returns {string} Severity string
 */
function actionToSeverity(action) {
  switch (action) {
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
 * Maps an action string to a human-readable label.
 * @param {string} action - The autoscaling action
 * @returns {string} Display label
 */
function actionLabel(action) {
  switch (action) {
    case 'scale-up':
      return 'Scale Up';
    case 'scale-down':
      return 'Scale Down';
    case 'recommendation-update':
      return 'Recommendation Update';
    default:
      return action || 'Unknown';
  }
}

/**
 * Maps a status string to a severity for the StatusBadge.
 * @param {string} status - The event status
 * @returns {string} Severity string
 */
function statusToSeverity(status) {
  switch (status) {
    case 'completed':
      return 'info';
    case 'pending':
      return 'warning';
    case 'failed':
      return 'critical';
    default:
      return 'info';
  }
}

/**
 * Column definitions for the autoscaling event log table.
 * @type {Array<Object>}
 */
const COLUMNS = [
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
    id: 'configType',
    header: 'Type',
    accessor: 'configType',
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
    id: 'action',
    header: 'Action',
    accessor: 'action',
    sortable: true,
    searchable: true,
    render: (value) => {
      if (!value) return '—';
      return (
        <StatusBadge
          severity={actionToSeverity(value)}
          label={actionLabel(value)}
          size="sm"
        />
      );
    },
  },
  {
    id: 'trigger',
    header: 'Trigger',
    accessor: 'trigger',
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
    id: 'previousValue',
    header: 'Previous',
    accessor: 'previousValue',
    sortable: true,
    searchable: false,
    render: (value) => {
      if (typeof value !== 'number' || isNaN(value)) return '—';
      return String(value);
    },
  },
  {
    id: 'newValue',
    header: 'New',
    accessor: 'newValue',
    sortable: true,
    searchable: false,
    render: (value) => {
      if (typeof value !== 'number' || isNaN(value)) return '—';
      return String(value);
    },
  },
  {
    id: 'memoryUtilizationPercent',
    header: 'Memory %',
    accessor: 'memoryUtilizationPercent',
    sortable: true,
    searchable: false,
    render: (value) => {
      if (typeof value !== 'number' || isNaN(value)) return '—';
      return `${value.toFixed(1)}%`;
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
      const label = value.charAt(0).toUpperCase() + value.slice(1);
      return (
        <StatusBadge
          severity={statusToSeverity(value)}
          label={label}
          size="sm"
        />
      );
    },
  },
];

/**
 * Extracts unique action values from the data for filter options.
 * @param {Array<Object>} data - Event data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getActionFilterOptions(data) {
  const actions = [...new Set(data.map((row) => row.action))];
  actions.sort();
  return actions.map((action) => ({
    value: action,
    label: actionLabel(action),
  }));
}

/**
 * Extracts unique config type values from the data for filter options.
 * @param {Array<Object>} data - Event data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getConfigTypeFilterOptions(data) {
  const types = [...new Set(data.map((row) => row.configType))];
  types.sort();
  return types.map((type) => ({
    value: type,
    label: type,
  }));
}

/**
 * Extracts unique status values from the data for filter options.
 * @param {Array<Object>} data - Event data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getStatusFilterOptions(data) {
  const statuses = [...new Set(data.map((row) => row.status))];
  statuses.sort();
  return statuses.map((status) => ({
    value: status,
    label: status.charAt(0).toUpperCase() + status.slice(1),
  }));
}

/**
 * AutoscalingEventLog component.
 * Table component displaying autoscaling event history: timestamp, pod name,
 * action (scale-up/scale-down), trigger threshold, details. Uses DataTable
 * with date filtering. Events are loaded from AutoscalingContext.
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
export function AutoscalingEventLog({
  className = '',
  title = '',
  defaultPageSize = 10,
  showDateFilter = true,
  onRowClick = null,
}) {
  const { autoscalingEvents } = useAutoscaling();

  const [dateRange, setDateRange] = useState({ startDate: null, endDate: null });

  /**
   * Handles date range changes from the DateRangeFilter component.
   * @param {{ startDate: Date|null, endDate: Date|null }} range - The new date range
   */
  const handleRangeChange = useCallback((range) => {
    setDateRange(range);
  }, []);

  /**
   * Events filtered by the selected date range.
   * @type {Array<Object>}
   */
  const dateFilteredEvents = useMemo(() => {
    if (!dateRange.startDate && !dateRange.endDate) {
      return autoscalingEvents;
    }
    return filterByDateRange(
      autoscalingEvents,
      dateRange.startDate,
      dateRange.endDate,
      'timestamp'
    );
  }, [autoscalingEvents, dateRange]);

  /**
   * Table data derived from filtered events.
   * @type {Array<Object>}
   */
  const tableData = useMemo(() => {
    return dateFilteredEvents.map((evt) => ({
      id: evt.eventId,
      eventId: evt.eventId,
      configId: evt.configId,
      configType: evt.configType,
      podName: evt.podName,
      action: evt.action,
      trigger: evt.trigger,
      previousValue: evt.previousValue,
      newValue: evt.newValue,
      memoryUtilizationPercent: evt.memoryUtilizationPercent,
      timestamp: evt.timestamp,
      status: evt.status,
    }));
  }, [dateFilteredEvents]);

  /**
   * Filter definitions for the DataTable dropdown filters.
   * @type {Array<Object>}
   */
  const filters = useMemo(() => {
    const actionOptions = getActionFilterOptions(tableData);
    const configTypeOptions = getConfigTypeFilterOptions(tableData);
    const statusOptions = getStatusFilterOptions(tableData);

    return [
      {
        id: 'action',
        label: 'Action',
        options: actionOptions,
      },
      {
        id: 'configType',
        label: 'Type',
        options: configTypeOptions,
      },
      {
        id: 'status',
        label: 'Status',
        options: statusOptions,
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
          label="Filter Events by Date"
        />
      )}

      {/* Event Summary */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
        <span>
          {tableData.length} event{tableData.length !== 1 ? 's' : ''}
          {dateRange.startDate || dateRange.endDate ? ' (filtered)' : ''}
        </span>
        {tableData.length > 0 && (
          <>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-warning-500" aria-hidden="true" />
              {tableData.filter((e) => e.action === 'scale-up').length} scale-up
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-brand-500" aria-hidden="true" />
              {tableData.filter((e) => e.action === 'scale-down').length} scale-down
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-success-500" aria-hidden="true" />
              {tableData.filter((e) => e.action === 'recommendation-update').length} updates
            </span>
          </>
        )}
      </div>

      {/* Events Table */}
      <DataTable
        columns={COLUMNS}
        data={tableData}
        keyField="id"
        defaultSortColumn="timestamp"
        defaultSortDirection="desc"
        showSearch
        searchPlaceholder="Search events by pod name, trigger…"
        showPagination
        defaultPageSize={defaultPageSize}
        emptyMessage="No autoscaling events available"
        filters={filters}
        onRowClick={onRowClick}
      />
    </div>
  );
}

AutoscalingEventLog.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Optional title displayed above the event log */
  title: PropTypes.string,
  /** Default number of rows per page */
  defaultPageSize: PropTypes.number,
  /** Whether to show the date range filter */
  showDateFilter: PropTypes.bool,
  /** Callback when a row is clicked: (row) => void */
  onRowClick: PropTypes.func,
};

export default AutoscalingEventLog;