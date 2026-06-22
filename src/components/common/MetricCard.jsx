import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { getStatusColor } from '../../utils/helpers.js';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Resolves the trend direction to a normalized string.
 * @param {'up'|'down'|'stable'|string} trend - The trend direction
 * @returns {'up'|'down'|'stable'} Normalized trend string
 */
function normalizeTrend(trend) {
  switch (trend) {
    case 'up':
      return 'up';
    case 'down':
      return 'down';
    case 'stable':
    default:
      return 'stable';
  }
}

/**
 * Returns Tailwind color classes for a given trend direction.
 * @param {'up'|'down'|'stable'} trend - The normalized trend direction
 * @param {boolean} invertTrend - Whether to invert the color meaning (e.g., up is bad)
 * @returns {{ text: string, icon: string }} Color classes for the trend
 */
function getTrendColors(trend, invertTrend) {
  if (trend === 'up') {
    return invertTrend
      ? { text: 'text-critical-600', icon: 'text-critical-500' }
      : { text: 'text-success-600', icon: 'text-success-500' };
  }
  if (trend === 'down') {
    return invertTrend
      ? { text: 'text-success-600', icon: 'text-success-500' }
      : { text: 'text-critical-600', icon: 'text-critical-500' };
  }
  return { text: 'text-gray-500', icon: 'text-gray-400' };
}

/**
 * Renders the trend arrow icon based on direction.
 * @param {'up'|'down'|'stable'} trend - The normalized trend direction
 * @param {string} iconColorClass - Tailwind color class for the icon
 * @returns {React.ReactElement} SVG icon element
 */
function TrendIcon({ trend, className }) {
  if (trend === 'up') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={`h-4 w-4 ${className}`}
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  if (trend === 'down') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={`h-4 w-4 ${className}`}
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  // stable
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={`h-4 w-4 ${className}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
        clipRule="evenodd"
      />
    </svg>
  );
}

TrendIcon.propTypes = {
  trend: PropTypes.oneOf(['up', 'down', 'stable']).isRequired,
  className: PropTypes.string,
};

/**
 * Returns the bar color class based on the threshold percentage.
 * @param {number} percentage - The current percentage value (0-100)
 * @returns {string} Tailwind background color class for the bar fill
 */
function getBarColorClass(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return 'bg-gray-400';
  }
  if (percentage >= ALERT_THRESHOLDS.critical) {
    return 'bg-critical-500';
  }
  if (percentage >= ALERT_THRESHOLDS.warning) {
    return 'bg-warning-500';
  }
  return 'bg-success-500';
}

/**
 * MetricCard component.
 * Reusable card for displaying a single metric with label, value, unit,
 * trend indicator (up/down/stable), and optional threshold bar.
 * Used across overview and monitoring pages.
 *
 * @param {{ label: string, value: string|number, unit?: string, trend?: 'up'|'down'|'stable', trendLabel?: string, invertTrend?: boolean, showThresholdBar?: boolean, thresholdPercentage?: number, icon?: React.ReactNode, className?: string }} props
 * @returns {React.ReactElement}
 */
export function MetricCard({
  label,
  value,
  unit,
  trend,
  trendLabel,
  invertTrend = false,
  showThresholdBar = false,
  thresholdPercentage,
  icon,
  className = '',
}) {
  const normalizedTrend = useMemo(
    () => (trend !== undefined && trend !== null ? normalizeTrend(trend) : null),
    [trend]
  );

  const trendColors = useMemo(
    () => (normalizedTrend ? getTrendColors(normalizedTrend, invertTrend) : null),
    [normalizedTrend, invertTrend]
  );

  const clampedPercentage = useMemo(() => {
    if (typeof thresholdPercentage !== 'number' || isNaN(thresholdPercentage)) {
      return 0;
    }
    return Math.max(0, Math.min(100, thresholdPercentage));
  }, [thresholdPercentage]);

  const barColorClass = useMemo(
    () => getBarColorClass(clampedPercentage),
    [clampedPercentage]
  );

  return (
    <div
      className={`bg-white rounded-lg border border-gray-200 shadow-sm p-5 flex flex-col gap-3 ${className}`.trim()}
    >
      {/* Header: Icon + Label */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="flex-shrink-0 text-gray-400" aria-hidden="true">
              {icon}
            </span>
          )}
          <span className="text-sm font-medium text-gray-500 truncate">
            {label}
          </span>
        </div>

        {/* Trend Indicator */}
        {normalizedTrend && trendColors && (
          <div className="flex items-center gap-1 flex-shrink-0">
            <TrendIcon trend={normalizedTrend} className={trendColors.icon} />
            {trendLabel && (
              <span className={`text-xs font-medium ${trendColors.text}`}>
                {trendLabel}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Value + Unit */}
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-bold text-gray-900 leading-tight">
          {value}
        </span>
        {unit && (
          <span className="text-sm font-medium text-gray-500">
            {unit}
          </span>
        )}
      </div>

      {/* Threshold Bar */}
      {showThresholdBar && (
        <div className="flex flex-col gap-1">
          <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
              style={{ width: `${clampedPercentage}%` }}
              role="progressbar"
              aria-valuenow={clampedPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${label} usage at ${clampedPercentage}%`}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-400">0%</span>
            <span className="text-xs text-gray-500 font-medium">
              {clampedPercentage.toFixed(1)}%
            </span>
            <span className="text-xs text-gray-400">100%</span>
          </div>
        </div>
      )}
    </div>
  );
}

MetricCard.propTypes = {
  /** Label text displayed above the metric value */
  label: PropTypes.string.isRequired,
  /** The metric value to display */
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  /** Optional unit string displayed next to the value (e.g., "MB", "%") */
  unit: PropTypes.string,
  /** Trend direction indicator */
  trend: PropTypes.oneOf(['up', 'down', 'stable']),
  /** Optional label text displayed next to the trend arrow */
  trendLabel: PropTypes.string,
  /** Whether to invert trend colors (e.g., "up" is bad for memory usage) */
  invertTrend: PropTypes.bool,
  /** Whether to show the threshold progress bar */
  showThresholdBar: PropTypes.bool,
  /** Percentage value for the threshold bar (0-100) */
  thresholdPercentage: PropTypes.number,
  /** Optional icon element rendered before the label */
  icon: PropTypes.node,
  /** Additional CSS class names */
  className: PropTypes.string,
};

export default MetricCard;