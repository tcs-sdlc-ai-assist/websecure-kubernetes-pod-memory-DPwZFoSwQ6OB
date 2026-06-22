import { MOCK_POD_COUNT, RETENTION_DAYS } from '../utils/constants.js';
import { generateId } from '../utils/helpers.js';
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

const POD_NAME_PREFIXES = [
  'websecure-api',
  'websecure-auth',
  'websecure-gateway',
  'websecure-scanner',
  'websecure-worker',
  'websecure-scheduler',
  'websecure-cache',
  'websecure-logger',
  'websecure-monitor',
  'websecure-proxy',
  'websecure-ingress',
  'websecure-notifier',
  'websecure-aggregator',
  'websecure-collector',
];

const CONTAINER_NAMES = [
  'app',
  'sidecar-proxy',
  'log-forwarder',
  'metrics-exporter',
  'init-config',
  'tls-terminator',
];

const POD_STATUSES = ['Running', 'Running', 'Running', 'Running', 'Pending', 'CrashLoopBackOff', 'OOMKilled'];

/**
 * Generates a single container object with memory metrics.
 * @param {string} containerName - Name of the container
 * @param {object} [options] - Optional overrides
 * @param {number} [options.memoryRequestMB] - Memory request in MB
 * @param {number} [options.memoryLimitMB] - Memory limit in MB
 * @param {number} [options.usageRatio] - Ratio of usage to limit (0-1)
 * @returns {{ containerName: string, memoryUsageMB: number, memoryRequestMB: number, memoryLimitMB: number }}
 */
function generateContainer(containerName, options = {}) {
  const memoryLimitMB = options.memoryLimitMB ?? randomPick([256, 512, 1024, 2048, 4096]);
  const memoryRequestMB = options.memoryRequestMB ?? Math.floor(memoryLimitMB * randomFloat(0.25, 0.75));
  const usageRatio = options.usageRatio ?? randomFloat(0.15, 0.98);
  const memoryUsageMB = parseFloat((memoryLimitMB * usageRatio).toFixed(1));

  return {
    containerName,
    memoryUsageMB,
    memoryRequestMB,
    memoryLimitMB,
  };
}

/**
 * Generates a single mock pod object with containers and metadata.
 * @param {number} index - Index of the pod for deterministic naming
 * @returns {{ podId: string, podName: string, namespace: string, containers: Array, status: string, restartCount: number, createdAt: string, lastUpdated: string }}
 */
function generatePod(index) {
  const prefix = POD_NAME_PREFIXES[index % POD_NAME_PREFIXES.length];
  const suffix = Math.random().toString(36).substring(2, 7);
  const podName = `${prefix}-${suffix}`;
  const podId = generateId('pod');

  const status = randomPick(POD_STATUSES);
  const restartCount = status === 'CrashLoopBackOff' ? randomBetween(5, 50) : status === 'OOMKilled' ? randomBetween(1, 10) : randomBetween(0, 3);

  const containerCount = randomBetween(1, 3);
  const usedContainerNames = [];
  const containers = [];

  for (let c = 0; c < containerCount; c++) {
    let name;
    if (c === 0) {
      name = 'app';
    } else {
      const available = CONTAINER_NAMES.filter((n) => n !== 'app' && !usedContainerNames.includes(n));
      name = randomPick(available);
    }
    usedContainerNames.push(name);

    const usageRatio = status === 'OOMKilled'
      ? randomFloat(0.92, 1.0)
      : status === 'CrashLoopBackOff'
        ? randomFloat(0.80, 0.99)
        : undefined;

    containers.push(generateContainer(name, { usageRatio }));
  }

  const createdDaysAgo = randomBetween(1, RETENTION_DAYS);
  const createdAt = subDays(new Date(), createdDaysAgo).toISOString();
  const lastUpdated = subMinutes(new Date(), randomBetween(1, 120)).toISOString();

  return {
    podId,
    podName,
    namespace: 'websecure-prod',
    containers,
    status,
    restartCount,
    createdAt,
    lastUpdated,
  };
}

/**
 * Array of mock pod objects for the dashboard.
 * @type {Array<{ podId: string, podName: string, namespace: string, containers: Array<{ containerName: string, memoryUsageMB: number, memoryRequestMB: number, memoryLimitMB: number }>, status: string, restartCount: number, createdAt: string, lastUpdated: string }>}
 */
export const mockPods = Array.from({ length: Math.max(MOCK_POD_COUNT, 12) }, (_, i) => generatePod(i));

/**
 * Generates historical time-series memory data points for a given pod,
 * suitable for rendering trend charts.
 * @param {string} podId - The pod ID to generate data for
 * @param {object} [options] - Configuration options
 * @param {number} [options.days=30] - Number of days of historical data
 * @param {number} [options.pointsPerDay=24] - Number of data points per day
 * @param {number} [options.baseUsageMB] - Base memory usage in MB
 * @param {number} [options.limitMB] - Memory limit in MB
 * @returns {Array<{ timestamp: string, podId: string, memoryUsageMB: number, memoryLimitMB: number, memoryRequestMB: number, usagePercent: number }>}
 */
export function generateTimeSeriesData(podId, options = {}) {
  const pod = mockPods.find((p) => p.podId === podId);

  const totalContainerLimit = pod
    ? pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0)
    : 2048;
  const totalContainerRequest = pod
    ? pod.containers.reduce((sum, c) => sum + c.memoryRequestMB, 0)
    : 512;
  const totalContainerUsage = pod
    ? pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0)
    : 1024;

  const days = options.days ?? RETENTION_DAYS;
  const pointsPerDay = options.pointsPerDay ?? 24;
  const limitMB = options.limitMB ?? totalContainerLimit;
  const requestMB = totalContainerRequest;
  const baseUsageMB = options.baseUsageMB ?? totalContainerUsage * 0.5;

  const totalPoints = days * pointsPerDay;
  const hoursInterval = 24 / pointsPerDay;
  const dataPoints = [];

  const now = new Date();
  let trendDirection = randomFloat(-0.5, 0.5);
  let currentUsage = baseUsageMB;

  for (let i = totalPoints - 1; i >= 0; i--) {
    const timestamp = subHours(now, i * hoursInterval).toISOString();

    // Simulate gradual drift with some noise
    const noise = randomFloat(-baseUsageMB * 0.08, baseUsageMB * 0.08);
    const drift = trendDirection * (baseUsageMB * 0.002);
    currentUsage = currentUsage + drift + noise;

    // Occasionally shift trend direction
    if (Math.random() < 0.05) {
      trendDirection = randomFloat(-0.5, 0.5);
    }

    // Simulate occasional spikes
    let spike = 0;
    if (Math.random() < 0.03) {
      spike = randomFloat(baseUsageMB * 0.2, baseUsageMB * 0.5);
    }

    const memoryUsageMB = parseFloat(
      Math.max(baseUsageMB * 0.2, Math.min(limitMB * 0.98, currentUsage + spike)).toFixed(1)
    );

    const usagePercent = parseFloat(((memoryUsageMB / limitMB) * 100).toFixed(1));

    dataPoints.push({
      timestamp,
      podId: podId,
      memoryUsageMB,
      memoryLimitMB: limitMB,
      memoryRequestMB: requestMB,
      usagePercent,
    });
  }

  return dataPoints;
}

/**
 * Generates time-series data for all mock pods.
 * @param {object} [options] - Options passed to generateTimeSeriesData
 * @returns {Record<string, Array<{ timestamp: string, podId: string, memoryUsageMB: number, memoryLimitMB: number, memoryRequestMB: number, usagePercent: number }>>}
 */
export function generateAllPodsTimeSeries(options = {}) {
  const result = {};
  for (const pod of mockPods) {
    result[pod.podId] = generateTimeSeriesData(pod.podId, options);
  }
  return result;
}