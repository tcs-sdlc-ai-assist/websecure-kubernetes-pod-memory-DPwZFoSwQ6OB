import PropTypes from 'prop-types';
import { getStatusColor } from '../../utils/helpers.js';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Maps a severity string to a memory usage percentage for color resolution.
 * @param {string} severity - The severity level
 * @returns {number} A representative percentage value
 */
function severityToPercentage(severity) {
  switch (severity) {
    case 'critical':
    case 'high':
      return ALERT_THRESHOLDS.critical;
    case 'warning':
      return ALERT_THRESHOLDS.warning;
    case 'low':
    case 'info':
      return 0;
    default:
      return -1;
  }
}

/**
 * Returns a human-readable label for a given severity string.
 * @param {string} severity - The severity level
 * @returns {string} Display label
 */
function severityLabel(severity) {
  switch (severity) {
    case 'critical':
      return 'Critical';
    case 'high':
      return 'High';
    case 'warning':
      return 'Warning';
    case 'low':
      return 'Low';
    case 'info':
      return 'Info';
    default:
      return 'Unknown';
  }
}

/**
 * Returns a human-readable label derived from a memory usage percentage.
 * @param {number} percentage - Memory usage percentage (0-100)
 * @returns {string} Display label
 */
function percentageLabel(percentage) {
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
 * StatusBadge component.
 * Reusable badge that displays a colored dot and label indicating status
 * based on either a severity string or a memory usage percentage.
 * When both props are provided, severity takes precedence.
 *
 * @param {{ severity?: string, percentage?: number, label?: string, showDot?: boolean, size?: 'sm'|'md'|'lg', className?: string }} props
 * @returns {React.ReactElement}
 */
export function StatusBadge({
  severity,
  percentage,
  label,
  showDot = true,
  size = 'md',
  className = '',
}) {
  let resolvedPercentage;

  if (severity !== undefined && severity !== null) {
    resolvedPercentage = severityToPercentage(severity);
  } else if (typeof percentage === 'number') {
    resolvedPercentage = percentage;
  } else {
    resolvedPercentage = -1;
  }

  const colors = getStatusColor(resolvedPercentage);

  const displayLabel =
    label !== undefined && label !== null
      ? label
      : severity !== undefined && severity !== null
        ? severityLabel(severity)
        : percentageLabel(resolvedPercentage);

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1',
  };

  const dotSizeClasses = {
    sm: 'h-1.5 w-1.5',
    md: 'h-2 w-2',
    lg: 'h-2.5 w-2.5',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium border ${colors.bg} ${colors.text} ${colors.border} ${sizeClasses[size] || sizeClasses.md} ${className}`.trim()}
    >
      {showDot && (
        <span
          className={`inline-block rounded-full flex-shrink-0 ${colors.dot} ${dotSizeClasses[size] || dotSizeClasses.md}`}
          aria-hidden="true"
        />
      )}
      {displayLabel}
    </span>
  );
}

StatusBadge.propTypes = {
  /** Severity level string — takes precedence over percentage when both are provided */
  severity: PropTypes.oneOf(['info', 'low', 'warning', 'high', 'critical']),
  /** Memory usage percentage (0-100) used to derive status color */
  percentage: PropTypes.number,
  /** Custom label text — overrides the auto-derived label */
  label: PropTypes.string,
  /** Whether to show the colored dot indicator */
  showDot: PropTypes.bool,
  /** Size variant of the badge */
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  /** Additional CSS class names */
  className: PropTypes.string,
};

export default StatusBadge;