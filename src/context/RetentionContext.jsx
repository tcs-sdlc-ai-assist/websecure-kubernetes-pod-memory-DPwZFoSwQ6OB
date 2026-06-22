import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { REFRESH_INTERVAL_MS, RETENTION_DAYS } from '../utils/constants.js';
import { subDays } from 'date-fns';

const ALERTS_STORAGE_KEY = 'websecure_alerts_v1';
const AUTOSCALING_STORAGE_KEY = 'websecure_autoscalingEvents_v1';

/**
 * @typedef {Object} RetentionContextValue
 * @property {function} purgeOldAlerts - Purges alerts older than the retention window from localStorage
 * @property {function} purgeOldEvents - Purges autoscaling events older than the retention window from localStorage
 * @property {function} purgeAll - Purges both alerts and events older than the retention window
 * @property {number} retentionDays - The configured retention window in days
 * @property {string|null} lastPurgeTimestamp - ISO timestamp of the last purge operation
 * @property {Object} retentionPolicy - Retention policy configuration details
 * @property {number} retentionPolicy.retentionDays - Number of days data is retained
 * @property {number} retentionPolicy.purgeIntervalMs - Interval in ms between automatic purges
 * @property {string} retentionPolicy.alertsStorageKey - localStorage key for alerts
 * @property {string} retentionPolicy.eventsStorageKey - localStorage key for autoscaling events
 */

/** @type {React.Context<RetentionContextValue|null>} */
const RetentionContext = createContext(null);

/**
 * Reads and parses a JSON array from localStorage.
 * @param {string} key - The localStorage key to read
 * @returns {Array} Parsed array or empty array on failure
 */
function readStoredArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.removeItem(key);
      return [];
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // localStorage unavailable
    }
    return [];
  }
}

/**
 * Writes a JSON array to localStorage.
 * @param {string} key - The localStorage key to write
 * @param {Array} data - The array to persist
 */
function writeStoredArray(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // localStorage unavailable or quota exceeded
  }
}

/**
 * Filters out entries older than the retention window based on their timestamp field.
 * @param {Array} entries - Array of objects with a timestamp field
 * @param {number} retentionDays - Number of days for the retention window
 * @returns {Array} Entries within the retention window
 */
function filterByRetention(entries, retentionDays) {
  const cutoff = subDays(new Date(), retentionDays);
  return entries.filter((entry) => {
    const entryDate = new Date(entry.timestamp);
    return entryDate >= cutoff;
  });
}

/**
 * RetentionProvider component.
 * Provides retention management context for the application.
 * Implements purge functions that remove entries older than RETENTION_DAYS
 * from localStorage. Runs purge on mount and at configurable intervals.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RetentionProvider({ children }) {
  const [lastPurgeTimestamp, setLastPurgeTimestamp] = useState(null);
  const intervalRef = useRef(null);

  /**
   * Purges alerts older than the retention window from localStorage.
   * @returns {{ status: string, purgedCount: number }}
   */
  const purgeOldAlerts = useCallback(() => {
    try {
      const alerts = readStoredArray(ALERTS_STORAGE_KEY);
      if (alerts.length === 0) {
        return { status: 'success', purgedCount: 0 };
      }

      const filtered = filterByRetention(alerts, RETENTION_DAYS);
      const purgedCount = alerts.length - filtered.length;

      if (purgedCount > 0) {
        writeStoredArray(ALERTS_STORAGE_KEY, filtered);
      }

      return { status: 'success', purgedCount };
    } catch (error) {
      console.error('Failed to purge old alerts:', error);
      return { status: 'error', purgedCount: 0 };
    }
  }, []);

  /**
   * Purges autoscaling events older than the retention window from localStorage.
   * @returns {{ status: string, purgedCount: number }}
   */
  const purgeOldEvents = useCallback(() => {
    try {
      const events = readStoredArray(AUTOSCALING_STORAGE_KEY);
      if (events.length === 0) {
        return { status: 'success', purgedCount: 0 };
      }

      const filtered = filterByRetention(events, RETENTION_DAYS);
      const purgedCount = events.length - filtered.length;

      if (purgedCount > 0) {
        writeStoredArray(AUTOSCALING_STORAGE_KEY, filtered);
      }

      return { status: 'success', purgedCount };
    } catch (error) {
      console.error('Failed to purge old events:', error);
      return { status: 'error', purgedCount: 0 };
    }
  }, []);

  /**
   * Purges both alerts and autoscaling events older than the retention window.
   * @returns {{ status: string, alertsPurged: number, eventsPurged: number }}
   */
  const purgeAll = useCallback(() => {
    const alertsResult = purgeOldAlerts();
    const eventsResult = purgeOldEvents();

    const now = new Date().toISOString();
    setLastPurgeTimestamp(now);

    return {
      status: alertsResult.status === 'success' && eventsResult.status === 'success'
        ? 'success'
        : 'error',
      alertsPurged: alertsResult.purgedCount,
      eventsPurged: eventsResult.purgedCount,
    };
  }, [purgeOldAlerts, purgeOldEvents]);

  // Run purge on mount
  useEffect(() => {
    purgeAll();
  }, [purgeAll]);

  // Set up periodic purge interval
  useEffect(() => {
    const intervalMs = Math.min(REFRESH_INTERVAL_MS, 60000);

    intervalRef.current = setInterval(() => {
      purgeAll();
    }, intervalMs);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [purgeAll]);

  /**
   * Retention policy configuration details.
   * @type {{ retentionDays: number, purgeIntervalMs: number, alertsStorageKey: string, eventsStorageKey: string }}
   */
  const retentionPolicy = {
    retentionDays: RETENTION_DAYS,
    purgeIntervalMs: Math.min(REFRESH_INTERVAL_MS, 60000),
    alertsStorageKey: ALERTS_STORAGE_KEY,
    eventsStorageKey: AUTOSCALING_STORAGE_KEY,
  };

  /** @type {RetentionContextValue} */
  const contextValue = {
    purgeOldAlerts,
    purgeOldEvents,
    purgeAll,
    retentionDays: RETENTION_DAYS,
    lastPurgeTimestamp,
    retentionPolicy,
  };

  return (
    <RetentionContext.Provider value={contextValue}>
      {children}
    </RetentionContext.Provider>
  );
}

RetentionProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the retention context.
 * Must be used within a RetentionProvider.
 *
 * @returns {RetentionContextValue} The retention context value
 * @throws {Error} If used outside of RetentionProvider
 */
export function useRetention() {
  const context = useContext(RetentionContext);
  if (context === null) {
    throw new Error('useRetention must be used within a RetentionProvider');
  }
  return context;
}