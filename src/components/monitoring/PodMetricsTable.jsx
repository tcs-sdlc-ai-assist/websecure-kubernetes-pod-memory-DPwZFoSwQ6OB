import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { usePodMetrics } from '../../context/MetricsContext.jsx';
import { DataTable } from '../common/DataTable.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { calculatePercentage } from '../../utils/helpers.js';

/**
 * Flattens pod metrics into row objects suitable for the DataTable.
 * Each row represents one container within a pod.
 * @param {Array} podMetrics - Array of pod metric objects from MetricsContext
 * @returns {Array<Object>} Flattened row objects
 */
function flattenPodMetrics(podMetrics) {
  if (!Array.isArray(podMetrics)) return [];

  const rows = [];

  podMetrics.forEach((pod) => {
    if (!pod || !Array.isArray(pod.containers)) return;

    pod.containers.forEach((container) => {
      const usageMB = typeof container.memoryUsageMB === 'number' ? container.memoryUsageMB : 0;
      const requestMB = typeof container.memoryRequestMB === 'number' ? container.memoryRequestMB : 0;
      const limitMB = typeof container.memoryLimitMB === 'number' ? container.memoryLimitMB : 0;
      const utilization = limitMB > 0 ? calculatePercentage(usageMB, limitMB) : 0;

      rows.push({
        id: `${pod.podId}-${container.containerName}`,
        podId: pod.podId,
        podName: pod.podName,
        namespace: pod.namespace,
        containerName: container.containerName,
        memoryUsageMB: parseFloat(usageMB.toFixed(1)),
        memoryRequestMB: parseFloat(requestMB.toFixed(1)),
        memoryLimitMB: parseFloat(limitMB.toFixed(1)),
        utilization: parseFloat(utilization.toFixed(1)),
        status: pod.status,
        restartCount: pod.restartCount,
      });
    });
  });

  return rows;
}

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
 * Column definitions for the pod metrics table.
 * @type {Array<Object>}
 */
const COLUMNS = [
  {
    id: 'podName',
    header: 'Pod Name',
    accessor: 'podName',
    sortable: true,
    searchable: true,
    className: 'font-medium text-gray-900',
  },
  {
    id: 'containerName',
    header: 'Container',
    accessor: 'containerName',
    sortable: true,
    searchable: true,
  },
  {
    id: 'memoryUsageMB',
    header: 'Usage (MB)',
    accessor: 'memoryUsageMB',
    sortable: true,
    searchable: false,
    render: (value) => formatMemory(value),
  },
  {
    id: 'memoryRequestMB',
    header: 'Request (MB)',
    accessor: 'memoryRequestMB',
    sortable: true,
    searchable: false,
    render: (value) => formatMemory(value),
  },
  {
    id: 'memoryLimitMB',
    header: 'Limit (MB)',
    accessor: 'memoryLimitMB',
    sortable: true,
    searchable: false,
    render: (value) => formatMemory(value),
  },
  {
    id: 'utilization',
    header: 'Utilization %',
    accessor: 'utilization',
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
    render: (value, row) => {
      const utilization = row.utilization;
      let severity;

      if (value === 'OOMKilled' || value === 'CrashLoopBackOff') {
        severity = 'critical';
      } else if (value === 'Pending') {
        severity = 'warning';
      } else {
        // For Running pods, derive severity from utilization
        return (
          <div className="flex items-center gap-2">
            <StatusBadge percentage={utilization} size="sm" />
          </div>
        );
      }

      return (
        <div className="flex items-center gap-2">
          <StatusBadge severity={severity} label={value} size="sm" />
        </div>
      );
    },
  },
];

/**
 * Extracts unique status values from the data for filter options.
 * @param {Array<Object>} data - Flattened row data
 * @returns {Array<{ value: string, label: string }>} Filter options
 */
function getStatusFilterOptions(data) {
  const statuses = [...new Set(data.map((row) => row.status))];
  statuses.sort();
  return statuses.map((status) => ({
    value: status,
    label: status,
  }));
}

/**
 * PodMetricsTable component.
 * Table component displaying all pods with columns: Pod Name, Container,
 * Memory Usage (MB), Request (MB), Limit (MB), Utilization %, Status Badge.
 * Sortable and filterable. Uses DataTable and StatusBadge.
 *
 * @param {{
 *   className?: string,
 *   title?: string,
 *   defaultPageSize?: number,
 *   onRowClick?: function,
 * }} props
 * @returns {React.ReactElement}
 */
export function PodMetricsTable({
  className = '',
  title = '',
  defaultPageSize = 10,
  onRowClick = null,
}) {
  const { podMetrics } = usePodMetrics();

  /**
   * Flattened row data derived from pod metrics.
   * @type {Array<Object>}
   */
  const tableData = useMemo(() => flattenPodMetrics(podMetrics), [podMetrics]);

  /**
   * Status filter options derived from the data.
   * @type {Array<{ id: string, label: string, options: Array<{ value: string, label: string }> }>}
   */
  const filters = useMemo(() => {
    const statusOptions = getStatusFilterOptions(tableData);
    return [
      {
        id: 'status',
        label: 'Status',
        options: statusOptions,
      },
    ];
  }, [tableData]);

  return (
    <div className={className}>
      {title && (
        <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
      )}
      <DataTable
        columns={COLUMNS}
        data={tableData}
        keyField="id"
        defaultSortColumn="utilization"
        defaultSortDirection="desc"
        showSearch
        searchPlaceholder="Search pods or containers…"
        showPagination
        defaultPageSize={defaultPageSize}
        emptyMessage="No pod metrics available"
        filters={filters}
        onRowClick={onRowClick}
      />
    </div>
  );
}

PodMetricsTable.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Optional title displayed above the table */
  title: PropTypes.string,
  /** Default number of rows per page */
  defaultPageSize: PropTypes.number,
  /** Callback when a row is clicked: (row) => void */
  onRowClick: PropTypes.func,
};

export default PodMetricsTable;