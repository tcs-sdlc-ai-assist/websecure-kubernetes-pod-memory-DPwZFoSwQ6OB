import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  mockAlerts,
  getAlertsBySeverity,
  getAlertsByPodName,
  getAlertsByAcknowledged,
  getAlertsByTeam,
  getAlertsWithinRetention,
  getAlertSummary,
  getOnCallTeams,
} from '../data/mockAlerts.js';
import { usePodMetrics } from './MetricsContext.jsx';
import { REFRESH_INTERVAL_MS, ALERT_THRESHOLDS, RETENTION_DAYS } from '../utils/constants.js';
import { generateId } from '../utils/helpers.js';
import { subDays } from 'date-fns';

const STORAGE_KEY = 'websecure_alerts_v1';

/**
 * @typedef {Object} Alert
 * @property {string} alertId - Unique identifier for the alert
 * @property {string} timestamp - ISO timestamp of when the alert was generated
 * @property {string} podName - Name of the pod that triggered the alert
 * @property {'warning'|'critical'} severity - Severity level of the alert
 * @property {string} message - Human-readable alert message
 * @property {string} routedTo - On-call team name the alert was routed to
 * @property {boolean} acknowledged - Whether the alert has been acknowledged
 */

/**
 * @typedef {Object} AlertContextValue
 * @property {Array<Alert>} alerts - All alerts (mock + logged)
 * @property {function} generateAlert - Generates a new alert for a pod
 * @property {function} getAlerts - Returns all alerts
 * @property {function} acknowledgeAlert - Acknowledges an alert by ID
 * @property {function} purgeOldAlerts - Purges alerts older than retention window
 * @property {function} getAlertsBySeverity - Returns alerts filtered by severity
 * @property {function} getAlertsByPodName - Returns alerts filtered by pod name
 * @property {function} getAlertsByAcknowledged - Returns alerts filtered by acknowledged status
 * @property {function} getAlertsByTeam - Returns alerts filtered by team
 * @property {function} getAlertSummary - Returns summary of alert activity
 * @property {function} getOnCallTeams - Returns list of on-call team names
 * @property {boolean} isRefreshing - Whether a refresh is currently in progress
 * @property {string|null} lastUpdated - ISO timestamp of the last refresh
 */

/** @type {React.Context<AlertContextValue|null>} */
const AlertContext = createContext(null);

const ON_CALL_TEAMS = [
  'platform-oncall',
  'sre-team',
  'infra-ops',
  'security-response',
  'app-oncall',
  'k8s-admins',
];

const WARNING_MESSAGE_TEMPLATES = [
  'Memory usage for pod {podName} reached {usagePercent}%, exceeding the {threshold}% warning threshold.',
  'Pod {podName} memory consumption is elevated at {usagePercent}% of its configured limit.',
  'Sustained memory pressure detected on {podName} — current utilization at {usagePercent}%.',
  'Pod {podName} is approaching memory limit with {usagePercent}% utilization. Consider scaling or right-sizing.',
  'Memory warning: {podName} has been above {threshold}% utilization for the past 15 minutes ({usagePercent}% current).',
];

const CRITICAL_MESSAGE_TEMPLATES = [
  'CRITICAL: Pod {podName} memory usage at {usagePercent}%, exceeding the {threshold}% critical threshold. OOM kill imminent.',
  'Pod {podName} is critically low on memory — {usagePercent}% utilization. Immediate action required.',
  'Memory exhaustion alert: {podName} at {usagePercent}% of limit. Risk of OOMKilled state.',
  'CRITICAL: {podName} memory consumption spiked to {usagePercent}%. Autoscaler may not respond in time.',
  'Pod {podName} has breached the critical memory threshold ({threshold}%) with current usage at {usagePercent}%.',
];

/**
 * Picks a random element from an array.
 * @param {Array} arr - The array to pick from
 * @returns {*} A random element
 */
function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Reads stored alerts from localStorage.
 * @returns {Array<Alert>} Stored alerts or empty array
 */
function readStoredAlerts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.removeItem(STORAGE_KEY);
      return [];
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // localStorage unavailable
    }
    return [];
  }
}

/**
 * Writes alerts to localStorage.
 * @param {Array<Alert>} alerts - Alerts to persist
 */
function writeStoredAlerts(alerts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  } catch {
    // localStorage unavailable or quota exceeded
  }
}

/**
 * Purges alerts older than the retention window.
 * @param {Array<Alert>} alerts - Alerts to filter
 * @param {number} [retentionDays=RETENTION_DAYS] - Retention window in days
 * @returns {Array<Alert>} Alerts within the retention window
 */
function purgeExpiredAlerts(alerts, retentionDays = RETENTION_DAYS) {
  const cutoff = subDays(new Date(), retentionDays);
  return alerts.filter((alert) => new Date(alert.timestamp) >= cutoff);
}

/**
 * AlertProvider component.
 * Provides alert context for the application with simulated threshold monitoring,
 * alert generation, acknowledgement, and localStorage persistence.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function AlertProvider({ children }) {
  const [loggedAlerts, setLoggedAlerts] = useState(() => readStoredAlerts());
  const [alerts, setAlerts] = useState(() => {
    const stored = readStoredAlerts();
    const combined = [...mockAlerts, ...stored];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return combined;
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toISOString());
  const intervalRef = useRef(null);
  const { podMetrics } = usePodMetrics();

  // Sync logged alerts to localStorage whenever they change
  useEffect(() => {
    writeStoredAlerts(loggedAlerts);
  }, [loggedAlerts]);

  // Rebuild combined alerts when loggedAlerts change
  useEffect(() => {
    const combined = [...mockAlerts, ...loggedAlerts];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    setAlerts(combined);
  }, [loggedAlerts]);

  /**
   * Purges alerts older than the retention window from logged alerts.
   */
  const purgeOldAlerts = useCallback(() => {
    setLoggedAlerts((prev) => {
      const purged = purgeExpiredAlerts(prev, RETENTION_DAYS);
      if (purged.length !== prev.length) {
        return purged;
      }
      return prev;
    });
  }, []);

  /**
   * Generates a new alert for a given pod.
   * @param {string} podName - The pod name to generate an alert for
   * @param {'warning'|'critical'} [severity='warning'] - The severity of the alert
   * @returns {{ status: string, alert?: Alert, error?: string }}
   */
  const generateAlert = useCallback((podName, severity = 'warning') => {
    try {
      if (!podName || typeof podName !== 'string') {
        return { status: 'error', message: 'Invalid pod name' };
      }

      const pod = podMetrics.find((p) => p.podName === podName);
      if (!pod) {
        return { status: 'error', message: 'Invalid pod name' };
      }

      const totalUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      const usagePercent = totalLimitMB > 0
        ? parseFloat(((totalUsageMB / totalLimitMB) * 100).toFixed(1))
        : 0;

      const isWarning = severity === 'warning';
      const threshold = isWarning ? ALERT_THRESHOLDS.warning : ALERT_THRESHOLDS.critical;
      const templates = isWarning ? WARNING_MESSAGE_TEMPLATES : CRITICAL_MESSAGE_TEMPLATES;

      let message = randomPick(templates);
      message = message.replace('{podName}', podName);
      message = message.replace('{usagePercent}', String(usagePercent));
      message = message.replace('{threshold}', String(threshold));

      const newAlert = {
        alertId: generateId('alert'),
        timestamp: new Date().toISOString(),
        podName,
        severity,
        message,
        routedTo: randomPick(ON_CALL_TEAMS),
        acknowledged: false,
      };

      setLoggedAlerts((prev) => {
        const updated = [newAlert, ...prev];
        return updated;
      });

      return { status: 'success', alert: newAlert };
    } catch (error) {
      console.error('Failed to generate alert:', error);
      return { status: 'error', message: 'Event log failed' };
    }
  }, [podMetrics]);

  /**
   * Returns all alerts.
   * @returns {Array<Alert>} All alerts
   */
  const getAlertsFunc = useCallback(() => {
    return alerts;
  }, [alerts]);

  /**
   * Acknowledges an alert by its alertId.
   * @param {string} alertId - The alert ID to acknowledge
   * @returns {{ status: string, error?: string }}
   */
  const acknowledgeAlert = useCallback((alertId) => {
    try {
      if (!alertId || typeof alertId !== 'string') {
        return { status: 'error', message: 'Invalid alert ID' };
      }

      let found = false;

      // Check if it's a logged alert
      setLoggedAlerts((prev) => {
        const index = prev.findIndex((a) => a.alertId === alertId);
        if (index !== -1) {
          found = true;
          const updated = [...prev];
          updated[index] = { ...updated[index], acknowledged: true };
          return updated;
        }
        return prev;
      });

      // If not found in logged alerts, update in the combined alerts state directly
      // (mock alerts are read-only but we can update the combined view)
      if (!found) {
        setAlerts((prev) => {
          const index = prev.findIndex((a) => a.alertId === alertId);
          if (index !== -1) {
            found = true;
            const updated = [...prev];
            updated[index] = { ...updated[index], acknowledged: true };
            return updated;
          }
          return prev;
        });
      }

      if (!found) {
        return { status: 'error', message: 'Alert not found' };
      }

      return { status: 'success' };
    } catch (error) {
      console.error('Failed to acknowledge alert:', error);
      return { status: 'error', message: 'Acknowledge failed' };
    }
  }, []);

  /**
   * Returns alerts filtered by severity level.
   * @param {'warning'|'critical'} severity - The severity to filter by
   * @returns {Array<Alert>} Filtered alerts
   */
  const getAlertsBySeverityFunc = useCallback((severity) => {
    return alerts.filter((alert) => alert.severity === severity);
  }, [alerts]);

  /**
   * Returns alerts filtered by pod name.
   * @param {string} podName - The pod name to filter by
   * @returns {Array<Alert>} Filtered alerts
   */
  const getAlertsByPodNameFunc = useCallback((podName) => {
    return alerts.filter((alert) => alert.podName === podName);
  }, [alerts]);

  /**
   * Returns alerts filtered by acknowledged status.
   * @param {boolean} acknowledged - Whether to return acknowledged or unacknowledged alerts
   * @returns {Array<Alert>} Filtered alerts
   */
  const getAlertsByAcknowledgedFunc = useCallback((acknowledged) => {
    return alerts.filter((alert) => alert.acknowledged === acknowledged);
  }, [alerts]);

  /**
   * Returns alerts filtered by the on-call team they were routed to.
   * @param {string} teamName - The on-call team name to filter by
   * @returns {Array<Alert>} Filtered alerts
   */
  const getAlertsByTeamFunc = useCallback((teamName) => {
    return alerts.filter((alert) => alert.routedTo === teamName);
  }, [alerts]);

  /**
   * Returns a summary of alert activity.
   * @returns {{ totalAlerts: number, warningCount: number, criticalCount: number, acknowledgedCount: number, unacknowledgedCount: number }}
   */
  const getAlertSummaryFunc = useCallback(() => {
    const totalAlerts = alerts.length;
    const warningCount = alerts.filter((a) => a.severity === 'warning').length;
    const criticalCount = alerts.filter((a) => a.severity === 'critical').length;
    const acknowledgedCount = alerts.filter((a) => a.acknowledged).length;
    const unacknowledgedCount = totalAlerts - acknowledgedCount;

    return {
      totalAlerts,
      warningCount,
      criticalCount,
      acknowledgedCount,
      unacknowledgedCount,
    };
  }, [alerts]);

  /**
   * Returns the list of unique on-call team names used in alerts.
   * @returns {Array<string>} Array of team names
   */
  const getOnCallTeamsFunc = useCallback(() => {
    return [...new Set(alerts.map((alert) => alert.routedTo))];
  }, [alerts]);

  // Check for threshold breaches and generate alerts periodically
  useEffect(() => {
    const intervalMs = Math.min(REFRESH_INTERVAL_MS, 60000);

    intervalRef.current = setInterval(() => {
      setIsRefreshing(true);

      setTimeout(() => {
        try {
          // Check each pod for threshold breaches
          podMetrics.forEach((pod) => {
            const totalUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
            const totalLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
            const utilization = totalLimitMB > 0 ? (totalUsageMB / totalLimitMB) * 100 : 0;

            // Randomly simulate alerts based on thresholds (low probability to avoid flooding)
            if (utilization >= ALERT_THRESHOLDS.critical && Math.random() < 0.04) {
              generateAlert(pod.podName, 'critical');
            } else if (utilization >= ALERT_THRESHOLDS.warning && Math.random() < 0.03) {
              generateAlert(pod.podName, 'warning');
            }
          });

          // Purge old alerts
          purgeOldAlerts();

          setLastUpdated(new Date().toISOString());
        } catch (error) {
          console.error('Failed to refresh alert state:', error);
        } finally {
          setIsRefreshing(false);
        }
      }, 200);
    }, intervalMs);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [podMetrics, generateAlert, purgeOldAlerts]);

  /** @type {AlertContextValue} */
  const contextValue = {
    alerts,
    generateAlert,
    getAlerts: getAlertsFunc,
    acknowledgeAlert,
    purgeOldAlerts,
    getAlertsBySeverity: getAlertsBySeverityFunc,
    getAlertsByPodName: getAlertsByPodNameFunc,
    getAlertsByAcknowledged: getAlertsByAcknowledgedFunc,
    getAlertsByTeam: getAlertsByTeamFunc,
    getAlertSummary: getAlertSummaryFunc,
    getOnCallTeams: getOnCallTeamsFunc,
    isRefreshing,
    lastUpdated,
  };

  return (
    <AlertContext.Provider value={contextValue}>
      {children}
    </AlertContext.Provider>
  );
}

AlertProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the alert context.
 * Must be used within an AlertProvider (which must be within a MetricsProvider).
 *
 * @returns {AlertContextValue} The alert context value
 * @throws {Error} If used outside of AlertProvider
 */
export function useAlerts() {
  const context = useContext(AlertContext);
  if (context === null) {
    throw new Error('useAlerts must be used within an AlertProvider');
  }
  return context;
}