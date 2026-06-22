import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Default chart configuration values.
 * @type {{ height: number, barGap: number, barCategoryGap: string }}
 */
const DEFAULTS = {
  height: 400,
  barGap: 2,
  barCategoryGap: '20%',
};

/**
 * Color palette for the bar chart series.
 * @type {{ usage: string, request: string, limit: string }}
 */
const BAR_COLORS = {
  usage: '#4c6ef5',
  request: '#40c057',
  limit: '#d1d5db',
};

/**
 * Formats a memory value in MB for axis tick display.
 * @param {number} value - Memory value in MB
 * @returns {string} Formatted memory string
 */
function formatMemoryTick(value) {
  if (typeof value !== 'number' || isNaN(value)) return '';
  if (value >= 1024) {
    return `${(value / 1024).toFixed(1)} GB`;
  }
  return `${Math.round(value)} MB`;
}

/**
 * Truncates a pod name for X-axis display.
 * @param {string} name - The full pod name
 * @param {number} [maxLen=16] - Maximum character length
 * @returns {string} Truncated pod name
 */
function truncatePodName(name, maxLen = 16) {
  if (!name || typeof name !== 'string') return '';
  if (name.length <= maxLen) return name;
  return `${name.substring(0, maxLen)}…`;
}

/**
 * Returns a status color string based on the utilization percentage.
 * @param {number} percentage - Memory utilization percentage (0-100)
 * @returns {string} Hex color string
 */
function getUtilizationColor(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return '#9ca3af';
  }
  if (percentage >= ALERT_THRESHOLDS.critical) {
    return '#fa5252';
  }
  if (percentage >= ALERT_THRESHOLDS.warning) {
    return '#fab005';
  }
  return '#40c057';
}

/**
 * Custom tooltip component for the pod memory bar chart.
 * @param {{ active: boolean, payload: Array, label: string }} props
 * @returns {React.ReactElement|null}
 */
function CustomBarTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const dataPoint = payload[0]?.payload;
  const utilization = dataPoint?.utilizationPercent;

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-lg p-3 text-sm">
      <p className="text-xs font-semibold text-gray-700 mb-1.5 truncate max-w-[220px]">
        {dataPoint?.fullPodName || label}
      </p>
      {payload.map((entry, index) => {
        if (!entry || entry.value === undefined || entry.value === null) return null;

        const displayValue = entry.value >= 1024
          ? `${(entry.value / 1024).toFixed(2)} GB`
          : `${Number(entry.value).toFixed(1)} MB`;

        return (
          <div key={`tooltip-bar-${index}`} className="flex items-center gap-2">
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm flex-shrink-0"
              style={{ backgroundColor: entry.color || entry.fill }}
            />
            <span className="text-gray-600">{entry.name}:</span>
            <span className="font-medium text-gray-900">{displayValue}</span>
          </div>
        );
      })}
      {typeof utilization === 'number' && (
        <div className="mt-1.5 pt-1.5 border-t border-gray-100 flex items-center gap-2">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: getUtilizationColor(utilization) }}
          />
          <span className="text-gray-600">Utilization:</span>
          <span className="font-medium text-gray-900">{utilization.toFixed(1)}%</span>
        </div>
      )}
    </div>
  );
}

CustomBarTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
  label: PropTypes.string,
};

/**
 * PodMemoryBarChart component.
 * Bar chart component using Recharts to compare memory usage vs. requests vs. limits
 * across all pods. Supports grouped or stacked bar layout with legend and tooltips.
 *
 * Data point shape (derived from pod metrics):
 * {
 *   podName: string,
 *   fullPodName: string,
 *   usageMB: number,
 *   requestMB: number,
 *   limitMB: number,
 *   utilizationPercent: number,
 * }
 *
 * @param {{
 *   data: Array<Object>,
 *   height?: number,
 *   layout?: 'grouped'|'stacked',
 *   showUsage?: boolean,
 *   showRequest?: boolean,
 *   showLimit?: boolean,
 *   showThresholds?: boolean,
 *   title?: string,
 *   className?: string,
 *   sortBy?: 'name'|'usage'|'utilization',
 *   sortDirection?: 'asc'|'desc',
 * }} props
 * @returns {React.ReactElement}
 */
export function PodMemoryBarChart({
  data,
  height = DEFAULTS.height,
  layout = 'grouped',
  showUsage = true,
  showRequest = true,
  showLimit = true,
  showThresholds = false,
  title = '',
  className = '',
  sortBy = 'name',
  sortDirection = 'asc',
}) {
  /**
   * Processed and sorted chart data.
   * @type {Array<Object>}
   */
  const chartData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];

    const processed = data.map((item) => {
      const usageMB = typeof item.usageMB === 'number' ? item.usageMB : 0;
      const requestMB = typeof item.requestMB === 'number' ? item.requestMB : 0;
      const limitMB = typeof item.limitMB === 'number' ? item.limitMB : 0;
      const utilizationPercent = limitMB > 0
        ? parseFloat(((usageMB / limitMB) * 100).toFixed(1))
        : 0;

      return {
        podName: truncatePodName(item.podName || ''),
        fullPodName: item.podName || '',
        usageMB: parseFloat(usageMB.toFixed(1)),
        requestMB: parseFloat(requestMB.toFixed(1)),
        limitMB: parseFloat(limitMB.toFixed(1)),
        utilizationPercent,
      };
    });

    const sorted = [...processed].sort((a, b) => {
      const multiplier = sortDirection === 'asc' ? 1 : -1;

      switch (sortBy) {
        case 'usage':
          return (a.usageMB - b.usageMB) * multiplier;
        case 'utilization':
          return (a.utilizationPercent - b.utilizationPercent) * multiplier;
        case 'name':
        default:
          return a.fullPodName.localeCompare(b.fullPodName) * multiplier;
      }
    });

    return sorted;
  }, [data, sortBy, sortDirection]);

  /**
   * Computes the Y-axis domain based on the data.
   * @type {[number, number]}
   */
  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 100];

    let maxVal = 0;
    chartData.forEach((point) => {
      if (showUsage && point.usageMB > maxVal) maxVal = point.usageMB;
      if (showRequest && point.requestMB > maxVal) maxVal = point.requestMB;
      if (showLimit && point.limitMB > maxVal) maxVal = point.limitMB;
    });

    const padding = maxVal * 0.1;
    return [0, Math.ceil(maxVal + padding)];
  }, [chartData, showUsage, showRequest, showLimit]);

  /**
   * Computes threshold reference line values in MB.
   * Uses the average limit across data points to calculate absolute MB values.
   * @type {{ warningMB: number, criticalMB: number }}
   */
  const thresholdValues = useMemo(() => {
    if (chartData.length === 0) {
      return { warningMB: 0, criticalMB: 0 };
    }

    const avgLimit =
      chartData.reduce((sum, p) => sum + p.limitMB, 0) / chartData.length;

    return {
      warningMB: parseFloat(((avgLimit * ALERT_THRESHOLDS.warning) / 100).toFixed(1)),
      criticalMB: parseFloat(((avgLimit * ALERT_THRESHOLDS.critical) / 100).toFixed(1)),
    };
  }, [chartData]);

  /**
   * Determines the X-axis tick angle based on the number of pods.
   * @type {number}
   */
  const xAxisAngle = useMemo(() => {
    if (chartData.length <= 6) return 0;
    if (chartData.length <= 12) return -30;
    return -45;
  }, [chartData.length]);

  /**
   * Determines the X-axis height based on the angle.
   * @type {number}
   */
  const xAxisHeight = useMemo(() => {
    if (xAxisAngle === 0) return 30;
    if (xAxisAngle === -30) return 60;
    return 80;
  }, [xAxisAngle]);

  const isStacked = layout === 'stacked';

  if (chartData.length === 0) {
    return (
      <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 ${className}`.trim()}>
        {title && (
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
        )}
        <div className="flex items-center justify-center h-48 text-sm text-gray-500">
          No pod data available for chart
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 ${className}`.trim()}>
      {title && (
        <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
      )}

      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={chartData}
          margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
          barGap={DEFAULTS.barGap}
          barCategoryGap={DEFAULTS.barCategoryGap}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />

          <XAxis
            dataKey="podName"
            tick={{ fontSize: 11, fill: '#6b7280' }}
            angle={xAxisAngle}
            textAnchor={xAxisAngle === 0 ? 'middle' : 'end'}
            height={xAxisHeight}
            interval={0}
            stroke="#d1d5db"
          />

          <YAxis
            domain={yDomain}
            tickFormatter={formatMemoryTick}
            tick={{ fontSize: 11, fill: '#6b7280' }}
            stroke="#d1d5db"
            width={60}
          />

          <Tooltip
            content={<CustomBarTooltip />}
            isAnimationActive={false}
            cursor={{ fill: '#f3f4f6', opacity: 0.5 }}
          />

          <Legend
            verticalAlign="top"
            height={30}
            iconType="square"
            wrapperStyle={{ fontSize: '12px', color: '#374151' }}
          />

          {/* Warning threshold reference line */}
          {showThresholds && thresholdValues.warningMB > 0 && (
            <ReferenceLine
              y={thresholdValues.warningMB}
              stroke="#f59f00"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              label={{
                value: `Warning (${ALERT_THRESHOLDS.warning}%)`,
                position: 'insideTopRight',
                fill: '#f59f00',
                fontSize: 10,
                fontWeight: 600,
              }}
            />
          )}

          {/* Critical threshold reference line */}
          {showThresholds && thresholdValues.criticalMB > 0 && (
            <ReferenceLine
              y={thresholdValues.criticalMB}
              stroke="#fa5252"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              label={{
                value: `Critical (${ALERT_THRESHOLDS.critical}%)`,
                position: 'insideTopRight',
                fill: '#fa5252',
                fontSize: 10,
                fontWeight: 600,
              }}
            />
          )}

          {/* Limit bars (rendered first so they appear behind) */}
          {showLimit && (
            <Bar
              dataKey="limitMB"
              name="Limit"
              fill={BAR_COLORS.limit}
              stackId={isStacked ? 'memory' : undefined}
              radius={isStacked ? undefined : [2, 2, 0, 0]}
              isAnimationActive={false}
              maxBarSize={50}
            />
          )}

          {/* Request bars */}
          {showRequest && (
            <Bar
              dataKey="requestMB"
              name="Request"
              fill={BAR_COLORS.request}
              stackId={isStacked ? 'memory' : undefined}
              radius={isStacked ? undefined : [2, 2, 0, 0]}
              isAnimationActive={false}
              maxBarSize={50}
            />
          )}

          {/* Usage bars */}
          {showUsage && (
            <Bar
              dataKey="usageMB"
              name="Usage"
              fill={BAR_COLORS.usage}
              stackId={isStacked ? 'memory' : undefined}
              radius={isStacked ? undefined : [2, 2, 0, 0]}
              isAnimationActive={false}
              maxBarSize={50}
            />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

PodMemoryBarChart.propTypes = {
  /** Array of pod memory data points to display */
  data: PropTypes.arrayOf(
    PropTypes.shape({
      /** Pod name */
      podName: PropTypes.string.isRequired,
      /** Memory usage in MB */
      usageMB: PropTypes.number,
      /** Memory request in MB */
      requestMB: PropTypes.number,
      /** Memory limit in MB */
      limitMB: PropTypes.number,
    })
  ).isRequired,
  /** Chart height in pixels */
  height: PropTypes.number,
  /** Bar layout mode: 'grouped' for side-by-side, 'stacked' for stacked bars */
  layout: PropTypes.oneOf(['grouped', 'stacked']),
  /** Whether to show the memory usage bars */
  showUsage: PropTypes.bool,
  /** Whether to show the memory request bars */
  showRequest: PropTypes.bool,
  /** Whether to show the memory limit bars */
  showLimit: PropTypes.bool,
  /** Whether to show warning and critical threshold reference lines */
  showThresholds: PropTypes.bool,
  /** Optional title displayed above the chart */
  title: PropTypes.string,
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Sort field for the pods on the X-axis */
  sortBy: PropTypes.oneOf(['name', 'usage', 'utilization']),
  /** Sort direction */
  sortDirection: PropTypes.oneOf(['asc', 'desc']),
};

export default PodMemoryBarChart;