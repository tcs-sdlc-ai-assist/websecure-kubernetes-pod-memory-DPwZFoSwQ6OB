import { useState, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { subDays, subHours, startOfDay, endOfDay, isAfter, isBefore, isValid } from 'date-fns';
import { formatTimestamp } from '../../utils/helpers.js';
import { RETENTION_DAYS } from '../../utils/constants.js';

/**
 * Preset date range options for quick selection.
 * @type {Array<{ label: string, key: string, getRange: function }>}
 */
const PRESETS = [
  {
    label: 'Last 24h',
    key: '24h',
    getRange: () => ({
      start: subHours(new Date(), 24),
      end: new Date(),
    }),
  },
  {
    label: 'Last 7 days',
    key: '7d',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 7)),
      end: new Date(),
    }),
  },
  {
    label: 'Last 30 days',
    key: '30d',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 30)),
      end: new Date(),
    }),
  },
];

/**
 * Formats a Date object to an HTML date input value string (YYYY-MM-DD).
 * @param {Date} date - The date to format
 * @returns {string} Formatted date string for input[type="date"]
 */
function toInputDateString(date) {
  if (!date || !isValid(date)) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses an HTML date input value string (YYYY-MM-DD) into a Date object.
 * @param {string} value - The date string from input[type="date"]
 * @returns {Date|null} Parsed Date object or null if invalid
 */
function parseInputDate(value) {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  return date;
}

/**
 * Filters an array of data objects by a date range based on a timestamp field.
 * @param {Array<Object>} data - The data array to filter
 * @param {Date|null} startDate - The start of the date range (inclusive)
 * @param {Date|null} endDate - The end of the date range (inclusive)
 * @param {string} [timestampField='timestamp'] - The field name containing the timestamp
 * @returns {Array<Object>} Filtered data within the date range
 */
export function filterByDateRange(data, startDate, endDate, timestampField = 'timestamp') {
  if (!Array.isArray(data)) return [];
  if (!startDate && !endDate) return data;

  return data.filter((item) => {
    const itemDate = new Date(item[timestampField]);
    if (isNaN(itemDate.getTime())) return false;

    if (startDate && isBefore(itemDate, startOfDay(startDate))) return false;
    if (endDate && isAfter(itemDate, endOfDay(endDate))) return false;

    return true;
  });
}

/**
 * DateRangeFilter component.
 * Date range filter with start/end date inputs and preset buttons (Last 24h, 7 days, 30 days).
 * Filters data by timestamp for retention and historical views.
 *
 * @param {{
 *   onRangeChange: function,
 *   initialStartDate?: Date|null,
 *   initialEndDate?: Date|null,
 *   minDate?: Date|null,
 *   maxDate?: Date|null,
 *   className?: string,
 *   showPresets?: boolean,
 *   label?: string,
 * }} props
 * @returns {React.ReactElement}
 */
export function DateRangeFilter({
  onRangeChange,
  initialStartDate = null,
  initialEndDate = null,
  minDate = null,
  maxDate = null,
  className = '',
  showPresets = true,
  label = 'Date Range',
}) {
  const [startDate, setStartDate] = useState(() => initialStartDate);
  const [endDate, setEndDate] = useState(() => initialEndDate);
  const [activePreset, setActivePreset] = useState(null);
  const [error, setError] = useState(null);

  /**
   * The earliest allowed date, defaulting to RETENTION_DAYS ago.
   * @type {Date}
   */
  const effectiveMinDate = useMemo(() => {
    if (minDate && isValid(minDate)) return minDate;
    return startOfDay(subDays(new Date(), RETENTION_DAYS));
  }, [minDate]);

  /**
   * The latest allowed date, defaulting to today.
   * @type {Date}
   */
  const effectiveMaxDate = useMemo(() => {
    if (maxDate && isValid(maxDate)) return maxDate;
    return new Date();
  }, [maxDate]);

  /**
   * Validates and applies a date range, calling onRangeChange if valid.
   * @param {Date|null} start - The start date
   * @param {Date|null} end - The end date
   * @returns {boolean} Whether the range was valid and applied
   */
  const applyRange = useCallback((start, end) => {
    setError(null);

    if (start && end && isAfter(startOfDay(start), endOfDay(end))) {
      setError('Start date must be before end date');
      return false;
    }

    if (start && isBefore(start, startOfDay(effectiveMinDate))) {
      setError(`Start date cannot be before ${formatTimestamp(effectiveMinDate, 'yyyy-MM-dd')}`);
      return false;
    }

    if (end && isAfter(endOfDay(end), endOfDay(effectiveMaxDate))) {
      setError(`End date cannot be after ${formatTimestamp(effectiveMaxDate, 'yyyy-MM-dd')}`);
      return false;
    }

    if (typeof onRangeChange === 'function') {
      onRangeChange({
        startDate: start,
        endDate: end,
      });
    }

    return true;
  }, [onRangeChange, effectiveMinDate, effectiveMaxDate]);

  /**
   * Handles start date input change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleStartDateChange = useCallback((e) => {
    const parsed = parseInputDate(e.target.value);
    setStartDate(parsed);
    setActivePreset(null);
    applyRange(parsed, endDate);
  }, [endDate, applyRange]);

  /**
   * Handles end date input change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleEndDateChange = useCallback((e) => {
    const parsed = parseInputDate(e.target.value);
    setEndDate(parsed);
    setActivePreset(null);
    applyRange(startDate, parsed);
  }, [startDate, applyRange]);

  /**
   * Handles preset button click.
   * @param {Object} preset - The preset configuration object
   */
  const handlePresetClick = useCallback((preset) => {
    const range = preset.getRange();
    setStartDate(range.start);
    setEndDate(range.end);
    setActivePreset(preset.key);
    applyRange(range.start, range.end);
  }, [applyRange]);

  /**
   * Clears the date range filter.
   */
  const handleClear = useCallback(() => {
    setStartDate(null);
    setEndDate(null);
    setActivePreset(null);
    setError(null);

    if (typeof onRangeChange === 'function') {
      onRangeChange({
        startDate: null,
        endDate: null,
      });
    }
  }, [onRangeChange]);

  const hasActiveFilter = startDate !== null || endDate !== null;

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm p-4 ${className}`.trim()}>
      {/* Label */}
      {label && (
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-gray-700">{label}</span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleClear}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 focus:outline-none focus:underline transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Preset Buttons */}
      {showPresets && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {PRESETS.map((preset) => {
            const isActive = activePreset === preset.key;

            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                  isActive
                    ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                    : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Date Inputs */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 min-w-[140px]">
          <label
            htmlFor="date-range-start"
            className="text-xs font-medium text-gray-500"
          >
            Start Date
          </label>
          <input
            id="date-range-start"
            type="date"
            value={toInputDateString(startDate)}
            onChange={handleStartDateChange}
            min={toInputDateString(effectiveMinDate)}
            max={toInputDateString(effectiveMaxDate)}
            className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center pb-1.5">
          <span className="text-xs text-gray-400">to</span>
        </div>

        <div className="flex flex-col gap-1 min-w-[140px]">
          <label
            htmlFor="date-range-end"
            className="text-xs font-medium text-gray-500"
          >
            End Date
          </label>
          <input
            id="date-range-end"
            type="date"
            value={toInputDateString(endDate)}
            onChange={handleEndDateChange}
            min={toInputDateString(effectiveMinDate)}
            max={toInputDateString(effectiveMaxDate)}
            className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-2 rounded-md bg-critical-50 border border-critical-300 px-3 py-2">
          <p className="text-xs text-critical-700">{error}</p>
        </div>
      )}

      {/* Active Range Summary */}
      {hasActiveFilter && !error && (
        <div className="mt-2 text-xs text-gray-500">
          Showing data
          {startDate ? ` from ${formatTimestamp(startDate, 'yyyy-MM-dd')}` : ''}
          {endDate ? ` to ${formatTimestamp(endDate, 'yyyy-MM-dd')}` : ''}
        </div>
      )}
    </div>
  );
}

DateRangeFilter.propTypes = {
  /** Callback fired when the date range changes: ({ startDate, endDate }) => void */
  onRangeChange: PropTypes.func.isRequired,
  /** Initial start date for the filter */
  initialStartDate: PropTypes.instanceOf(Date),
  /** Initial end date for the filter */
  initialEndDate: PropTypes.instanceOf(Date),
  /** Minimum selectable date (defaults to RETENTION_DAYS ago) */
  minDate: PropTypes.instanceOf(Date),
  /** Maximum selectable date (defaults to today) */
  maxDate: PropTypes.instanceOf(Date),
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Whether to show preset buttons */
  showPresets: PropTypes.bool,
  /** Label text displayed above the filter */
  label: PropTypes.string,
};

export default DateRangeFilter;