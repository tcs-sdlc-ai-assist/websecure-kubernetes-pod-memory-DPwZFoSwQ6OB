import { ALERT_THRESHOLDS, RETENTION_DAYS, STATUS_COLORS } from './constants.js';
import { format, subDays, isAfter } from 'date-fns';

/**
 * Formats a byte value into a human-readable string (e.g., "1.5 GB").
 * @param {number} bytes - The number of bytes to format
 * @param {number} [decimals=2] - Number of decimal places
 * @returns {string} Formatted byte string
 */
export function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  if (bytes < 0) return 'Invalid';

  const k = 1024;
  const dm = clamp(decimals, 0, 20);
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const index = Math.min(i, sizes.length - 1);

  return `${parseFloat((bytes / Math.pow(k, index)).toFixed(dm))} ${sizes[index]}`;
}

/**
 * Formats a timestamp into a human-readable date/time string.
 * @param {Date|number|string} timestamp - The timestamp to format
 * @param {string} [pattern='yyyy-MM-dd HH:mm:ss'] - date-fns format pattern
 * @returns {string} Formatted timestamp string
 */
export function formatTimestamp(timestamp, pattern = 'yyyy-MM-dd HH:mm:ss') {
  try {
    const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
    if (isNaN(date.getTime())) {
      return 'Invalid date';
    }
    return format(date, pattern);
  } catch {
    return 'Invalid date';
  }
}

/**
 * Calculates a percentage value from a part and total.
 * @param {number} part - The partial value
 * @param {number} total - The total value
 * @param {number} [decimals=1] - Number of decimal places
 * @returns {number} The calculated percentage, clamped between 0 and 100
 */
export function calculatePercentage(part, total, decimals = 1) {
  if (total <= 0 || part < 0) return 0;
  const percentage = (part / total) * 100;
  return parseFloat(clamp(percentage, 0, 100).toFixed(decimals));
}

/**
 * Generates a unique identifier string.
 * @param {string} [prefix='id'] - Optional prefix for the generated ID
 * @returns {string} A unique identifier string
 */
export function generateId(prefix = 'id') {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Clamps a number between a minimum and maximum value.
 * @param {number} value - The value to clamp
 * @param {number} min - The minimum allowed value
 * @param {number} max - The maximum allowed value
 * @returns {number} The clamped value
 */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Checks if a given date is within the retention window (default 30 days).
 * @param {Date|number|string} date - The date to check
 * @param {number} [retentionDays] - Number of days for the retention window
 * @returns {boolean} True if the date is within the retention window
 */
export function isWithinRetentionWindow(date, retentionDays = RETENTION_DAYS) {
  try {
    const checkDate = date instanceof Date ? date : new Date(date);
    if (isNaN(checkDate.getTime())) return false;
    const cutoffDate = subDays(new Date(), retentionDays);
    return isAfter(checkDate, cutoffDate);
  } catch {
    return false;
  }
}

/**
 * Returns the status color configuration based on memory usage percentage.
 * @param {number} percentage - Memory usage percentage (0-100)
 * @returns {{ bg: string, text: string, border: string, dot: string }} Color class configuration
 */
export function getStatusColor(percentage) {
  if (typeof percentage !== 'number' || isNaN(percentage)) {
    return STATUS_COLORS.unknown;
  }

  if (percentage >= ALERT_THRESHOLDS.critical) {
    return STATUS_COLORS.critical;
  }

  if (percentage >= ALERT_THRESHOLDS.warning) {
    return STATUS_COLORS.warning;
  }

  return STATUS_COLORS.healthy;
}

/**
 * Creates a debounced version of a function that delays invocation
 * until after the specified wait time has elapsed since the last call.
 * @param {Function} fn - The function to debounce
 * @param {number} waitMs - The number of milliseconds to delay
 * @returns {Function} The debounced function with a cancel method
 */
export function debounce(fn, waitMs) {
  let timeoutId = null;

  function debounced(...args) {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      timeoutId = null;
      fn.apply(this, args);
    }, waitMs);
  }

  debounced.cancel = function () {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return debounced;
}