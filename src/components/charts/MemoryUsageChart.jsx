import { useState, useMemo, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
  Brush,
  Area,
  ComposedChart,
} from 'recharts';
import { formatTimestamp } from '../../utils/helpers.js';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Default chart configuration values.
 * @type {{ height: number, warningThreshold: number, criticalThreshold: number }}
 */
const DEFAULTS = {
  height: 350,
  warningThreshold: ALERT_THRESHOLDS.warning,
  criticalThreshold: ALERT_THRESHOLDS.critical,
};

/**
 * Formats a timestamp value for the X-axis tick display.
 * @param {string} value - ISO timestamp string
 * @returns {string} Formatted short date/time string
 */
function formatXAxisTick(value) {
  if (!value) return '';
  return formatTimestamp(value, 'MM/dd HH:mm');
}

/**
 * Formats a memory value in MB for the Y-axis tick display.
 * @param {number} value - Memory value in MB
 * @returns {string} Formatted memory string
 */
function formatYAxisTick(value) {
  if (typeof value !== 'number' || isNaN(value)) return '';
  if (value >= 1024) {
    return `${(value / 1024).toFixed(1)} GB`;
  }
  return `${Math.round(value)} MB`;
}

/**
 * Formats a percentage value for the Y-axis tick display.
 * @param {number} value - Percentage value
 * @returns {string} Formatted percentage string
 */
function formatPercentTick(value) {
  if (typeof value !== 'number' || isNaN(value)) return '';
  return `${Math.round(value)}%`;
}

/**
 * Custom tooltip component for the memory usage chart.
 * @param {{ active: boolean, payload: Array, label: string, yAxisMode: string }} props
 * @returns {React.ReactElement|null}
 */
function CustomTooltip({ active, payload, label, yAxisMode }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-lg p-3 text-sm">
      <p className="text-xs font-medium text-gray-500 mb-1.5">
        {formatTimestamp(label, 'yyyy-MM-dd HH:mm:ss')}
      </p>
      {payload.map((entry, index) => {
        if (!entry || entry.value === undefined || entry.value === null) return null;

        let displayValue;
        if (entry.dataKey === 'usagePercent') {
          displayValue = `${Number(entry.value).toFixed(1)}%`;
        } else if (entry.dataKey === 'memoryUsageMB') {
          displayValue = entry.value >= 1024
            ? `${(entry.value / 1024).toFixed(2)} GB`
            : `${Number(entry.value).toFixed(1)} MB`;
        } else if (entry.dataKey === 'memoryLimitMB') {
          displayValue = entry.value >= 1024
            ? `${(entry.value / 1024).toFixed(2)} GB`
            : `${Number(entry.value).toFixed(1)} MB`;
        } else if (entry.dataKey === 'memoryRequestMB') {
          displayValue = entry.value >= 1024
            ? `${(entry.value / 1024).toFixed(2)} GB`
            : `${Number(entry.value).toFixed(1)} MB`;
        } else {
          displayValue = String(entry.value);
        }

        return (
          <div key={`tooltip-${index}`} className="flex items-center gap-2">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: entry.color || entry.stroke }}
            />
            <span className="text-gray-600">{entry.name}:</span>
            <span className="font-medium text-gray-900">{displayValue}</span>
          </div>
        );
      })}
    </div>
  );
}

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
  label: PropTypes.string,
  yAxisMode: PropTypes.string,
};

/**
 * MemoryUsageChart component.
 * Line chart component using Recharts to display memory usage trends over time.
 * Accepts time-series data, renders memory usage line with threshold reference lines
 * (warning at 75%, critical at 90%). Supports zoom via Brush and tooltip.
 *
 * Data point shape:
 * {
 *   timestamp: string,       // ISO timestamp
 *   podId: string,           // Pod identifier
 *   memoryUsageMB: number,   // Memory usage in MB
 *   memoryLimitMB: number,   // Memory limit in MB
 *   memoryRequestMB: number, // Memory request in MB
 *   usagePercent: number,    // Usage as percentage of limit (0-100)
 * }
 *
 * @param {{
 *   data: Array<Object>,
 *   height?: number,
 *   showThresholds?: boolean,
 *   showLimit?: boolean,
 *   showRequest?: boolean,
 *   showBrush?: boolean,
 *   yAxisMode?: 'mb'|'percent',
 *   title?: string,
 *   className?: string,
 *   warningThreshold?: number,
 *   criticalThreshold?: number,
 * }} props
 * @returns {React.ReactElement}
 */
export function MemoryUsageChart({
  data,
  height = DEFAULTS.height,
  showThresholds = true,
  showLimit = true,
  showRequest = false,
  showBrush = true,
  yAxisMode = 'mb',
  title = '',
  className = '',
  warningThreshold = DEFAULTS.warningThreshold,
  criticalThreshold = DEFAULTS.criticalThreshold,
}) {
  /**
   * Processed and sorted chart data.
   * @type {Array<Object>}
   */
  const chartData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];

    const sorted = [...data].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    return sorted;
  }, [data]);

  /**
   * Computes the Y-axis domain based on the data and mode.
   * @type {[number, number]}
   */
  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 100];

    if (yAxisMode === 'percent') {
      return [0, 100];
    }

    let maxVal = 0;
    chartData.forEach((point) => {
      if (point.memoryUsageMB > maxVal) maxVal = point.memoryUsageMB;
      if (showLimit && point.memoryLimitMB > maxVal) maxVal = point.memoryLimitMB;
      if (showRequest && point.memoryRequestMB > maxVal) maxVal = point.memoryRequestMB;
    });

    const padding = maxVal * 0.1;
    return [0, Math.ceil(maxVal + padding)];
  }, [chartData, yAxisMode, showLimit, showRequest]);

  /**
   * Computes threshold reference line values in MB mode.
   * Uses the average limit across data points to calculate absolute MB values.
   * @type {{ warningMB: number, criticalMB: number }}
   */
  const thresholdValues = useMemo(() => {
    if (yAxisMode === 'percent') {
      return {
        warningValue: warningThreshold,
        criticalValue: criticalThreshold,
      };
    }

    if (chartData.length === 0) {
      return { warningValue: 0, criticalValue: 0 };
    }

    const avgLimit =
      chartData.reduce((sum, p) => sum + (p.memoryLimitMB || 0), 0) / chartData.length;

    return {
      warningValue: parseFloat(((avgLimit * warningThreshold) / 100).toFixed(1)),
      criticalValue: parseFloat(((avgLimit * criticalThreshold) / 100).toFixed(1)),
    };
  }, [chartData, yAxisMode, warningThreshold, criticalThreshold]);

  /**
   * The data key used for the primary usage line based on yAxisMode.
   * @type {string}
   */
  const usageDataKey = yAxisMode === 'percent' ? 'usagePercent' : 'memoryUsageMB';

  /**
   * The Y-axis tick formatter based on yAxisMode.
   * @type {function}
   */
  const yTickFormatter = yAxisMode === 'percent' ? formatPercentTick : formatYAxisTick;

  /**
   * Determines the number of X-axis ticks to show based on data length.
   * @type {number}
   */
  const xTickCount = useMemo(() => {
    if (chartData.length <= 12) return chartData.length;
    if (chartData.length <= 48) return 8;
    if (chartData.length <= 168) return 7;
    return 6;
  }, [chartData.length]);

  if (chartData.length === 0) {
    return (
      <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 ${className}`.trim()}>
        {title && (
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>
        )}
        <div className="flex items-center justify-center h-48 text-sm text-gray-500">
          No data available for chart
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
        <ComposedChart
          data={chartData}
          margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />

          <XAxis
            dataKey="timestamp"
            tickFormatter={formatXAxisTick}
            tick={{ fontSize: 11, fill: '#6b7280' }}
            tickCount={xTickCount}
            minTickGap={40}
            stroke="#d1d5db"
          />

          <YAxis
            domain={yDomain}
            tickFormatter={yTickFormatter}
            tick={{ fontSize: 11, fill: '#6b7280' }}
            stroke="#d1d5db"
            width={60}
          />

          <Tooltip
            content={<CustomTooltip yAxisMode={yAxisMode} />}
            isAnimationActive={false}
          />

          <Legend
            verticalAlign="top"
            height={30}
            iconType="line"
            wrapperStyle={{ fontSize: '12px', color: '#374151' }}
          />

          {/* Warning threshold reference line */}
          {showThresholds && thresholdValues.warningValue > 0 && (
            <ReferenceLine
              y={thresholdValues.warningValue}
              stroke="#f59f00"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              label={{
                value: `Warning (${warningThreshold}%)`,
                position: 'insideTopRight',
                fill: '#f59f00',
                fontSize: 10,
                fontWeight: 600,
              }}
            />
          )}

          {/* Critical threshold reference line */}
          {showThresholds && thresholdValues.criticalValue > 0 && (
            <ReferenceLine
              y={thresholdValues.criticalValue}
              stroke="#fa5252"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              label={{
                value: `Critical (${criticalThreshold}%)`,
                position: 'insideTopRight',
                fill: '#fa5252',
                fontSize: 10,
                fontWeight: 600,
              }}
            />
          )}

          {/* Memory limit line */}
          {showLimit && yAxisMode === 'mb' && (
            <Line
              type="stepAfter"
              dataKey="memoryLimitMB"
              name="Limit"
              stroke="#d1d5db"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          )}

          {/* Memory request line */}
          {showRequest && yAxisMode === 'mb' && (
            <Line
              type="stepAfter"
              dataKey="memoryRequestMB"
              name="Request"
              stroke="#91a7ff"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          )}

          {/* Memory usage area fill */}
          <Area
            type="monotone"
            dataKey={usageDataKey}
            name={yAxisMode === 'percent' ? 'Usage %' : 'Usage (MB)'}
            stroke="#4c6ef5"
            strokeWidth={2}
            fill="#4c6ef5"
            fillOpacity={0.08}
            dot={false}
            activeDot={{
              r: 4,
              stroke: '#4c6ef5',
              strokeWidth: 2,
              fill: '#fff',
            }}
            isAnimationActive={false}
          />

          {/* Brush for zoom */}
          {showBrush && chartData.length > 20 && (
            <Brush
              dataKey="timestamp"
              height={24}
              stroke="#d1d5db"
              fill="#f9fafb"
              tickFormatter={formatXAxisTick}
              travellerWidth={8}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

MemoryUsageChart.propTypes = {
  /** Array of time-series data points to display */
  data: PropTypes.arrayOf(
    PropTypes.shape({
      /** ISO timestamp string */
      timestamp: PropTypes.string.isRequired,
      /** Pod identifier */
      podId: PropTypes.string,
      /** Memory usage in MB */
      memoryUsageMB: PropTypes.number,
      /** Memory limit in MB */
      memoryLimitMB: PropTypes.number,
      /** Memory request in MB */
      memoryRequestMB: PropTypes.number,
      /** Usage as percentage of limit (0-100) */
      usagePercent: PropTypes.number,
    })
  ).isRequired,
  /** Chart height in pixels */
  height: PropTypes.number,
  /** Whether to show warning and critical threshold reference lines */
  showThresholds: PropTypes.bool,
  /** Whether to show the memory limit line (MB mode only) */
  showLimit: PropTypes.bool,
  /** Whether to show the memory request line (MB mode only) */
  showRequest: PropTypes.bool,
  /** Whether to show the brush zoom control */
  showBrush: PropTypes.bool,
  /** Y-axis display mode: 'mb' for absolute MB values, 'percent' for percentage */
  yAxisMode: PropTypes.oneOf(['mb', 'percent']),
  /** Optional title displayed above the chart */
  title: PropTypes.string,
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Warning threshold percentage (default: 75) */
  warningThreshold: PropTypes.number,
  /** Critical threshold percentage (default: 90) */
  criticalThreshold: PropTypes.number,
};

export default MemoryUsageChart;