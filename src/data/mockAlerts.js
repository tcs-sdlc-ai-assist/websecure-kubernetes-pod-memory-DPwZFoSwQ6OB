import { mockPods } from './mockPods.js';
import { generateId } from '../utils/helpers.js';
import { ALERT_THRESHOLDS, RETENTION_DAYS } from '../utils/constants.js';
import { subDays, subHours, subMinutes } from 'date-fns';

/**
 * Generates a random number between min and max (inclusive).
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random number between min and max
 */
function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates a random float between min and max with specified decimal places.
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @param {number} [decimals=1] - Number of decimal places
 * @returns {number} Random float between min and max
 */
function randomFloat(min, max, decimals = 1) {
  const value = Math.random() * (max - min) + min;
  return parseFloat(value.toFixed(decimals));
}

/**
 * Picks a random element from an array.
 * @param {Array} arr - The array to pick from
 * @returns {*} A random element
 */
function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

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
  'Container memory usage trending upward on {podName}, currently at {usagePercent}% of limit.',
];

const CRITICAL_MESSAGE_TEMPLATES = [
  'CRITICAL: Pod {podName} memory usage at {usagePercent}%, exceeding the {threshold}% critical threshold. OOM kill imminent.',
  'Pod {podName} is critically low on memory — {usagePercent}% utilization. Immediate action required.',
  'Memory exhaustion alert: {podName} at {usagePercent}% of limit. Risk of OOMKilled state.',
  'CRITICAL: {podName} memory consumption spiked to {usagePercent}%. Autoscaler may not respond in time.',
  'Pod {podName} has breached the critical memory threshold ({threshold}%) with current usage at {usagePercent}%.',
  'Emergency: {podName} memory at {usagePercent}% — container restart expected if usage continues to climb.',
];

const OOM_MESSAGE_TEMPLATES = [
  'OOMKilled: Pod {podName} was terminated due to memory exhaustion. Container used {usageMB} MB of {limitMB} MB limit.',
  'Pod {podName} experienced an OOM kill event. Peak memory usage reached {usageMB} MB against a {limitMB} MB limit.',
  'Out of memory: {podName} was killed by the kernel OOM killer. Restart count incremented.',
  'OOMKilled event on {podName} — memory limit of {limitMB} MB exceeded. Consider increasing limits or optimizing usage.',
  'Container in pod {podName} was OOMKilled after consuming {usageMB} MB. Review memory allocation and usage patterns.',
];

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
 * Generates a warning alert for a given pod.
 * @param {string} podName - The pod name
 * @param {Date} timestamp - The alert timestamp
 * @returns {Alert}
 */
function generateWarningAlert(podName, timestamp) {
  const usagePercent = randomFloat(ALERT_THRESHOLDS.warning, ALERT_THRESHOLDS.critical - 1);
  const threshold = ALERT_THRESHOLDS.warning;

  let message = randomPick(WARNING_MESSAGE_TEMPLATES);
  message = message.replace('{podName}', podName);
  message = message.replace('{usagePercent}', String(usagePercent));
  message = message.replace('{threshold}', String(threshold));

  return {
    alertId: generateId('alert'),
    timestamp: timestamp.toISOString(),
    podName,
    severity: 'warning',
    message,
    routedTo: randomPick(ON_CALL_TEAMS),
    acknowledged: Math.random() < 0.6,
  };
}

/**
 * Generates a critical alert for a given pod.
 * @param {string} podName - The pod name
 * @param {Date} timestamp - The alert timestamp
 * @returns {Alert}
 */
function generateCriticalAlert(podName, timestamp) {
  const usagePercent = randomFloat(ALERT_THRESHOLDS.critical, 99);
  const threshold = ALERT_THRESHOLDS.critical;

  let message = randomPick(CRITICAL_MESSAGE_TEMPLATES);
  message = message.replace('{podName}', podName);
  message = message.replace('{usagePercent}', String(usagePercent));
  message = message.replace('{threshold}', String(threshold));

  return {
    alertId: generateId('alert'),
    timestamp: timestamp.toISOString(),
    podName,
    severity: 'critical',
    message,
    routedTo: randomPick(ON_CALL_TEAMS),
    acknowledged: Math.random() < 0.35,
  };
}

/**
 * Generates an OOM kill alert for a given pod.
 * @param {{ podName: string, containers: Array<{ containerName: string, memoryUsageMB: number, memoryRequestMB: number, memoryLimitMB: number }> }} pod - The pod object
 * @param {Date} timestamp - The alert timestamp
 * @returns {Alert}
 */
function generateOOMAlert(pod, timestamp) {
  const totalLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
  const usageMB = Math.round(totalLimitMB * randomFloat(0.95, 1.0));

  let message = randomPick(OOM_MESSAGE_TEMPLATES);
  message = message.replace('{podName}', pod.podName);
  message = message.replace('{usageMB}', String(usageMB));
  message = message.replace('{limitMB}', String(totalLimitMB));

  return {
    alertId: generateId('alert'),
    timestamp: timestamp.toISOString(),
    podName: pod.podName,
    severity: 'critical',
    message,
    routedTo: randomPick(ON_CALL_TEAMS),
    acknowledged: Math.random() < 0.4,
  };
}

/**
 * Generates a random timestamp within the retention window.
 * @param {number} maxDaysAgo - Maximum number of days in the past
 * @returns {Date}
 */
function randomTimestamp(maxDaysAgo) {
  const daysAgo = randomBetween(0, maxDaysAgo);
  const hoursAgo = randomBetween(0, 23);
  const minutesAgo = randomBetween(0, 59);

  let date = subDays(new Date(), daysAgo);
  date = subHours(date, hoursAgo);
  date = subMinutes(date, minutesAgo);
  return date;
}

/**
 * Array of mock alert objects spanning the retention window.
 * Includes warning alerts, critical alerts, and OOM kill events.
 * Sorted by timestamp in descending order (most recent first).
 * @type {Array<Alert>}
 */
export const mockAlerts = (() => {
  const alerts = [];

  // Generate alerts for each pod
  mockPods.forEach((pod) => {
    const isOOMPod = pod.status === 'OOMKilled';
    const isCrashPod = pod.status === 'CrashLoopBackOff';

    // Every pod gets at least 1-3 warning alerts
    const warningCount = randomBetween(1, 3);
    for (let i = 0; i < warningCount; i++) {
      const ts = randomTimestamp(RETENTION_DAYS);
      alerts.push(generateWarningAlert(pod.podName, ts));
    }

    // Most pods get 0-2 critical alerts; problematic pods get more
    const criticalCount = isOOMPod || isCrashPod
      ? randomBetween(2, 5)
      : randomBetween(0, 2);
    for (let i = 0; i < criticalCount; i++) {
      const ts = randomTimestamp(RETENTION_DAYS);
      alerts.push(generateCriticalAlert(pod.podName, ts));
    }

    // OOM pods get OOM-specific alerts
    if (isOOMPod) {
      const oomCount = randomBetween(1, 3);
      for (let i = 0; i < oomCount; i++) {
        const ts = randomTimestamp(RETENTION_DAYS);
        alerts.push(generateOOMAlert(pod, ts));
      }
    }

    // CrashLoopBackOff pods may also have OOM events
    if (isCrashPod && Math.random() < 0.5) {
      const ts = randomTimestamp(RETENTION_DAYS);
      alerts.push(generateOOMAlert(pod, ts));
    }
  });

  // Add some extra alerts at the boundaries of the retention window for retention testing
  const boundaryPod = mockPods[0];

  // Alert exactly at the retention boundary (30 days ago)
  const boundaryTimestamp = subDays(new Date(), RETENTION_DAYS);
  alerts.push(generateWarningAlert(boundaryPod.podName, boundaryTimestamp));

  // Alert just beyond the retention boundary (31 days ago)
  const beyondBoundaryTimestamp = subDays(new Date(), RETENTION_DAYS + 1);
  alerts.push(generateWarningAlert(boundaryPod.podName, beyondBoundaryTimestamp));

  // Very recent alert (within the last few minutes)
  const recentTimestamp = subMinutes(new Date(), randomBetween(1, 10));
  alerts.push(generateCriticalAlert(boundaryPod.podName, recentTimestamp));

  // Sort by timestamp descending (most recent first)
  alerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return alerts;
})();

/**
 * Returns alerts filtered by severity level.
 * @param {'warning'|'critical'} severity - The severity to filter by
 * @returns {Array<Alert>} Filtered alerts
 */
export function getAlertsBySeverity(severity) {
  return mockAlerts.filter((alert) => alert.severity === severity);
}

/**
 * Returns alerts filtered by pod name.
 * @param {string} podName - The pod name to filter by
 * @returns {Array<Alert>} Filtered alerts
 */
export function getAlertsByPodName(podName) {
  return mockAlerts.filter((alert) => alert.podName === podName);
}

/**
 * Returns alerts filtered by acknowledged status.
 * @param {boolean} acknowledged - Whether to return acknowledged or unacknowledged alerts
 * @returns {Array<Alert>} Filtered alerts
 */
export function getAlertsByAcknowledged(acknowledged) {
  return mockAlerts.filter((alert) => alert.acknowledged === acknowledged);
}

/**
 * Returns alerts filtered by the on-call team they were routed to.
 * @param {string} teamName - The on-call team name to filter by
 * @returns {Array<Alert>} Filtered alerts
 */
export function getAlertsByTeam(teamName) {
  return mockAlerts.filter((alert) => alert.routedTo === teamName);
}

/**
 * Returns alerts that fall within the retention window.
 * @param {number} [retentionDays=RETENTION_DAYS] - Number of days for the retention window
 * @returns {Array<Alert>} Alerts within the retention window
 */
export function getAlertsWithinRetention(retentionDays = RETENTION_DAYS) {
  const cutoff = subDays(new Date(), retentionDays);
  return mockAlerts.filter((alert) => new Date(alert.timestamp) >= cutoff);
}

/**
 * Returns a summary of alert activity.
 * @returns {{ totalAlerts: number, warningCount: number, criticalCount: number, acknowledgedCount: number, unacknowledgedCount: number }}
 */
export function getAlertSummary() {
  const totalAlerts = mockAlerts.length;
  const warningCount = mockAlerts.filter((a) => a.severity === 'warning').length;
  const criticalCount = mockAlerts.filter((a) => a.severity === 'critical').length;
  const acknowledgedCount = mockAlerts.filter((a) => a.acknowledged).length;
  const unacknowledgedCount = totalAlerts - acknowledgedCount;

  return {
    totalAlerts,
    warningCount,
    criticalCount,
    acknowledgedCount,
    unacknowledgedCount,
  };
}

/**
 * Returns the list of unique on-call team names used in alerts.
 * @returns {Array<string>} Array of team names
 */
export function getOnCallTeams() {
  return [...new Set(mockAlerts.map((alert) => alert.routedTo))];
}