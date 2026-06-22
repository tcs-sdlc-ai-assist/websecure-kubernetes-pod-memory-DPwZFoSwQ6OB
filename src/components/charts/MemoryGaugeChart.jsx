import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { RadialBarChart, RadialBar, ResponsiveContainer, PolarAngleAxis } from 'recharts';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Default chart configuration values.
 * @type {{ size: number, innerRadius: string, outerRadius: string }}
 */
const DEFAULTS = {
  size: 200,
  innerRadius: '70%',
  outerRadius: '100%',
};

/**
 * Returns the fill color for the gauge based on the utilization percentage.
 * Green for healthy, yellow/amber for warning, red for critical.
 * @param {number} percentage - Memory utilization percentage (0-100)
 * @returns {string} Hex color string
 */
function getGaugeColor(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return '#9ca3af'; // gray-400
  }
  if (percentage >= ALERT_THRESHOLDS.critical) {
    return '#fa5252'; // critical-600
  }
  if (percentage >= ALERT_THRESHOLDS.warning) {
    return '#fab005'; // warning-600
  }
  return '#40c057'; // success-600
}

/**
 * Returns a human-readable status label based on the utilization percentage.
 * @param {number} percentage - Memory utilization percentage (0-100)
 * @returns {string} Status label
 */
function getStatusLabel(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return 'Unknown';
  }
  if (percentage >= ALERT_THRESHOLDS.critical) {
    return 'Critical';
  }
  if (percentage >= ALERT_THRESHOLDS.warning) {
    return 'Warning';
  }
  return 'Healthy';
}

/**
 * Returns Tailwind text color class based on the utilization percentage.
 * @param {number} percentage - Memory utilization percentage (0-100)
 * @returns {string} Tailwind text color class
 */
function getStatusTextClass(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return 'text-gray-500';
  }
  if (percentage >= ALERT_THRESHOLDS.critical) {
    return 'text-critical-600';
  }
  if (percentage >= ALERT_THRESHOLDS.warning) {
    return 'text-warning-600';
  }
  return 'text-success-600';
}

/**
 * MemoryGaugeChart component.
 * Radial/gauge chart component using Recharts RadialBarChart to show current
 * memory utilization percentage for a single pod. Color-coded by threshold
 * (green for healthy, yellow for warning, red for critical).
 *
 * @param {{
 *   percentage: number,
 *   size?: number,
 *   podName?: string,
 *   usageMB?: number,
 *   limitMB?: number,
 *   title?: string,
 *   className?: string,
 *   showLabel?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
export function MemoryGaugeChart({
  percentage,
  size = DEFAULTS.size,
  podName = '',
  usageMB,
  limitMB,
  title = '',
  className = '',
  showLabel = true,
}) {
  /**
   * Clamped percentage value between 0 and 100.
   * @type {number}
   */
  const clampedPercentage = useMemo(() => {
    if (typeof percentage !== 'number' || isNaN(percentage)) {
      return 0;
    }
    return Math.max(0, Math.min(100, percentage));
  }, [percentage]);

  /**
   * Fill color for the gauge bar.
   * @type {string}
   */
  const fillColor = useMemo(() => getGaugeColor(clampedPercentage), [clampedPercentage]);

  /**
   * Status label derived from the percentage.
   * @type {string}
   */
  const statusLabel = useMemo(() => getStatusLabel(clampedPercentage), [clampedPercentage]);

  /**
   * Tailwind text color class for the status label.
   * @type {string}
   */
  const statusTextClass = useMemo(() => getStatusTextClass(clampedPercentage), [clampedPercentage]);

  /**
   * Chart data for the RadialBarChart.
   * @type {Array<Object>}
   */
  const chartData = useMemo(() => [
    {
      name: 'usage',
      value: clampedPercentage,
      fill: fillColor,
    },
  ], [clampedPercentage, fillColor]);

  /**
   * Formatted usage string for display below the gauge.
   * @type {string|null}
   */
  const usageDisplay = useMemo(() => {
    if (typeof usageMB !== 'number' || typeof limitMB !== 'number') {
      return null;
    }
    const formatMB = (val) => {
      if (val >= 1024) {
        return `${(val / 1024).toFixed(1)} GB`;
      }
      return `${Math.round(val)} MB`;
    };
    return `${formatMB(usageMB)} / ${formatMB(limitMB)}`;
  }, [usageMB, limitMB]);

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 flex flex-col items-center ${className}`.trim()}>
      {title && (
        <h3 className="text-sm font-semibold text-gray-700 mb-2">{title}</h3>
      )}

      {podName && !title && (
        <h3 className="text-sm font-semibold text-gray-700 mb-2 truncate max-w-full">{podName}</h3>
      )}

      <div className="relative" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="50%"
            innerRadius={DEFAULTS.innerRadius}
            outerRadius={DEFAULTS.outerRadius}
            barSize={12}
            data={chartData}
            startAngle={210}
            endAngle={-30}
          >
            <PolarAngleAxis
              type="number"
              domain={[0, 100]}
              angleAxisId={0}
              tick={false}
            />
            <RadialBar
              background={{ fill: '#f3f4f6' }}
              dataKey="value"
              angleAxisId={0}
              cornerRadius={6}
              isAnimationActive={false}
            />
          </RadialBarChart>
        </ResponsiveContainer>

        {/* Center label overlay */}
        {showLabel && (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
          >
            <span className={`text-2xl font-bold leading-tight ${statusTextClass}`}>
              {clampedPercentage.toFixed(1)}%
            </span>
            <span className={`text-xs font-medium ${statusTextClass}`}>
              {statusLabel}
            </span>
          </div>
        )}
      </div>

      {/* Usage details */}
      {usageDisplay && (
        <p className="text-xs text-gray-500 mt-1">{usageDisplay}</p>
      )}
    </div>
  );
}

MemoryGaugeChart.propTypes = {
  /** Memory utilization percentage (0-100) */
  percentage: PropTypes.number.isRequired,
  /** Chart size in pixels (width and height) */
  size: PropTypes.number,
  /** Pod name displayed above the gauge */
  podName: PropTypes.string,
  /** Current memory usage in MB (displayed below gauge) */
  usageMB: PropTypes.number,
  /** Memory limit in MB (displayed below gauge) */
  limitMB: PropTypes.number,
  /** Optional title displayed above the gauge (takes precedence over podName) */
  title: PropTypes.string,
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Whether to show the percentage label in the center of the gauge */
  showLabel: PropTypes.bool,
};

export default MemoryGaugeChart;