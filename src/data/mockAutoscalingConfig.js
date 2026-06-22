import { mockPods } from './mockPods.js';
import { generateId } from '../utils/helpers.js';
import { AUTOSCALING_THRESHOLDS } from '../utils/constants.js';
import { subHours, subMinutes, subDays } from 'date-fns';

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

const SCALE_UP_REASONS = [
  'Memory utilization exceeded {threshold}% for stabilization window',
  'Sustained memory pressure detected across pod replicas',
  'Rapid memory consumption increase triggered scale-up policy',
  'Average memory usage surpassed target utilization of {threshold}%',
  'Memory usage trend indicates imminent resource exhaustion',
  'Burst traffic caused memory utilization spike above {threshold}%',
];

const SCALE_DOWN_REASONS = [
  'Memory utilization dropped below {threshold}% for cooldown period',
  'Sustained low memory usage detected — scaling down to save resources',
  'Average memory consumption well below target utilization',
  'Off-peak hours detected with memory usage under {threshold}%',
  'Resource optimization: memory usage stable below scale-down threshold',
  'Idle replicas detected with minimal memory footprint',
];

/**
 * @typedef {Object} ScalePolicy
 * @property {string} type - The scaling policy type ('Pods' | 'Percent')
 * @property {number} value - The scaling value
 * @property {number} periodSeconds - The period in seconds for the policy
 */

/**
 * @typedef {Object} HPAConfig
 * @property {string} configId - Unique identifier for the HPA config
 * @property {string} name - Name of the HPA resource
 * @property {string} namespace - Kubernetes namespace
 * @property {number} targetMemoryUtilization - Target memory utilization percentage
 * @property {number} minReplicas - Minimum number of replicas
 * @property {number} maxReplicas - Maximum number of replicas
 * @property {number} currentReplicas - Current number of replicas
 * @property {ScalePolicy} scaleUpPolicy - Policy for scaling up
 * @property {ScalePolicy} scaleDownPolicy - Policy for scaling down
 * @property {number} stabilizationWindowSeconds - Stabilization window in seconds
 * @property {string} createdAt - ISO timestamp of creation
 * @property {string} lastScaleTime - ISO timestamp of last scaling event
 */

/**
 * @typedef {Object} VPAConfig
 * @property {string} configId - Unique identifier for the VPA config
 * @property {string} name - Name of the VPA resource
 * @property {string} namespace - Kubernetes namespace
 * @property {string} updateMode - VPA update mode ('Auto' | 'Initial' | 'Off' | 'Recreate')
 * @property {number} minAllowedMemoryMB - Minimum allowed memory in MB
 * @property {number} maxAllowedMemoryMB - Maximum allowed memory in MB
 * @property {number} targetMemoryMB - Target memory recommendation in MB
 * @property {number} lowerBoundMemoryMB - Lower bound memory recommendation in MB
 * @property {number} upperBoundMemoryMB - Upper bound memory recommendation in MB
 * @property {number} uncappedTargetMemoryMB - Uncapped target memory in MB
 * @property {string} createdAt - ISO timestamp of creation
 * @property {string} lastUpdated - ISO timestamp of last update
 */

/**
 * @typedef {Object} AutoscalingEvent
 * @property {string} eventId - Unique identifier for the event
 * @property {string} configId - Associated autoscaling config ID
 * @property {string} configType - Type of autoscaling config ('HPA' | 'VPA')
 * @property {string} podName - Name of the associated pod
 * @property {string} action - The scaling action ('scale-up' | 'scale-down' | 'recommendation-update')
 * @property {string} trigger - Description of what triggered the event
 * @property {number} previousValue - Previous replica count or memory value
 * @property {number} newValue - New replica count or memory value
 * @property {number} memoryUtilizationPercent - Memory utilization at time of event
 * @property {string} timestamp - ISO timestamp of the event
 * @property {string} status - Event status ('completed' | 'pending' | 'failed')
 */

/**
 * Generates an HPA configuration for a given pod prefix.
 * @param {string} podPrefix - The pod name prefix to associate with
 * @param {number} index - Index for deterministic variation
 * @returns {HPAConfig}
 */
function generateHPAConfig(podPrefix, index) {
  const minReplicas = randomBetween(1, 3);
  const maxReplicas = randomBetween(minReplicas + 2, minReplicas + 10);
  const currentReplicas = randomBetween(minReplicas, maxReplicas);
  const targetMemoryUtilization = randomPick([60, 65, 70, 75, 80]);

  const scaleUpPolicyType = randomPick(['Pods', 'Percent']);
  const scaleDownPolicyType = randomPick(['Pods', 'Percent']);

  const scaleUpPolicy = {
    type: scaleUpPolicyType,
    value: scaleUpPolicyType === 'Pods' ? randomBetween(1, 4) : randomPick([50, 100, 200]),
    periodSeconds: randomPick([15, 30, 60, 120]),
  };

  const scaleDownPolicy = {
    type: scaleDownPolicyType,
    value: scaleDownPolicyType === 'Pods' ? randomBetween(1, 2) : randomPick([10, 25, 50]),
    periodSeconds: randomPick([60, 120, 300, 600]),
  };

  const stabilizationWindowSeconds = randomPick([0, 60, 120, 300, 600]);
  const createdDaysAgo = randomBetween(7, 90);
  const lastScaleHoursAgo = randomBetween(1, 72);

  return {
    configId: generateId('hpa'),
    name: `${podPrefix}-hpa`,
    namespace: 'websecure-prod',
    targetMemoryUtilization,
    minReplicas,
    maxReplicas,
    currentReplicas,
    scaleUpPolicy,
    scaleDownPolicy,
    stabilizationWindowSeconds,
    createdAt: subDays(new Date(), createdDaysAgo).toISOString(),
    lastScaleTime: subHours(new Date(), lastScaleHoursAgo).toISOString(),
  };
}

/**
 * Generates a VPA configuration for a given pod prefix.
 * @param {string} podPrefix - The pod name prefix to associate with
 * @param {number} index - Index for deterministic variation
 * @returns {VPAConfig}
 */
function generateVPAConfig(podPrefix, index) {
  const minAllowedMemoryMB = randomPick([64, 128, 256]);
  const maxAllowedMemoryMB = randomPick([2048, 4096, 8192]);
  const targetMemoryMB = randomBetween(
    Math.round(minAllowedMemoryMB * 1.5),
    Math.round(maxAllowedMemoryMB * 0.6)
  );
  const lowerBoundMemoryMB = Math.round(targetMemoryMB * randomFloat(0.7, 0.9));
  const upperBoundMemoryMB = Math.round(targetMemoryMB * randomFloat(1.1, 1.4));
  const uncappedTargetMemoryMB = Math.round(targetMemoryMB * randomFloat(0.9, 1.2));

  const updateMode = randomPick(['Auto', 'Initial', 'Off', 'Recreate']);
  const createdDaysAgo = randomBetween(7, 90);

  return {
    configId: generateId('vpa'),
    name: `${podPrefix}-vpa`,
    namespace: 'websecure-prod',
    updateMode,
    minAllowedMemoryMB,
    maxAllowedMemoryMB,
    targetMemoryMB,
    lowerBoundMemoryMB,
    upperBoundMemoryMB,
    uncappedTargetMemoryMB,
    createdAt: subDays(new Date(), createdDaysAgo).toISOString(),
    lastUpdated: subMinutes(new Date(), randomBetween(10, 1440)).toISOString(),
  };
}

/**
 * Generates autoscaling event history for a given HPA config and pod.
 * @param {HPAConfig} hpaConfig - The HPA configuration
 * @param {string} podName - The pod name
 * @param {number} eventCount - Number of events to generate
 * @returns {Array<AutoscalingEvent>}
 */
function generateHPAEvents(hpaConfig, podName, eventCount) {
  const events = [];
  let currentReplicas = hpaConfig.currentReplicas;

  for (let i = 0; i < eventCount; i++) {
    const hoursAgo = randomBetween(1, 30 * 24);
    const isScaleUp = Math.random() > 0.45;
    const action = isScaleUp ? 'scale-up' : 'scale-down';

    let previousValue = currentReplicas;
    let newValue;

    if (isScaleUp) {
      const increment = randomBetween(1, 3);
      newValue = Math.min(previousValue + increment, hpaConfig.maxReplicas);
    } else {
      const decrement = randomBetween(1, 2);
      newValue = Math.max(previousValue - decrement, hpaConfig.minReplicas);
    }

    const memoryUtilizationPercent = isScaleUp
      ? randomFloat(AUTOSCALING_THRESHOLDS.scaleUp, 98)
      : randomFloat(15, AUTOSCALING_THRESHOLDS.scaleDown);

    const triggerTemplates = isScaleUp ? SCALE_UP_REASONS : SCALE_DOWN_REASONS;
    let trigger = randomPick(triggerTemplates);
    const threshold = isScaleUp
      ? AUTOSCALING_THRESHOLDS.scaleUp
      : AUTOSCALING_THRESHOLDS.scaleDown;
    trigger = trigger.replace('{threshold}', String(threshold));

    const status = Math.random() < 0.9 ? 'completed' : randomPick(['pending', 'failed']);

    events.push({
      eventId: generateId('evt'),
      configId: hpaConfig.configId,
      configType: 'HPA',
      podName,
      action,
      trigger,
      previousValue,
      newValue,
      memoryUtilizationPercent,
      timestamp: subHours(new Date(), hoursAgo).toISOString(),
      status,
    });

    if (status === 'completed') {
      currentReplicas = newValue;
    }
  }

  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return events;
}

/**
 * Generates autoscaling event history for a given VPA config and pod.
 * @param {VPAConfig} vpaConfig - The VPA configuration
 * @param {string} podName - The pod name
 * @param {number} eventCount - Number of events to generate
 * @returns {Array<AutoscalingEvent>}
 */
function generateVPAEvents(vpaConfig, podName, eventCount) {
  const events = [];

  for (let i = 0; i < eventCount; i++) {
    const hoursAgo = randomBetween(1, 30 * 24);
    const previousValue = randomBetween(vpaConfig.minAllowedMemoryMB, vpaConfig.maxAllowedMemoryMB);
    const newValue = randomBetween(vpaConfig.minAllowedMemoryMB, vpaConfig.maxAllowedMemoryMB);
    const memoryUtilizationPercent = randomFloat(20, 95);

    const action = 'recommendation-update';
    const trigger = newValue > previousValue
      ? `VPA recommends increasing memory from ${previousValue} MB to ${newValue} MB based on observed usage patterns`
      : `VPA recommends decreasing memory from ${previousValue} MB to ${newValue} MB to optimize resource allocation`;

    const status = Math.random() < 0.85 ? 'completed' : randomPick(['pending', 'failed']);

    events.push({
      eventId: generateId('evt'),
      configId: vpaConfig.configId,
      configType: 'VPA',
      podName,
      action,
      trigger,
      previousValue,
      newValue,
      memoryUtilizationPercent,
      timestamp: subHours(new Date(), hoursAgo).toISOString(),
      status,
    });
  }

  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return events;
}

/**
 * Extracts a pod name prefix from a full pod name (removes the random suffix).
 * @param {string} podName - Full pod name (e.g., 'websecure-api-a1b2c')
 * @returns {string} Pod name prefix (e.g., 'websecure-api')
 */
function extractPodPrefix(podName) {
  const parts = podName.split('-');
  // Remove the last segment (random suffix)
  return parts.slice(0, -1).join('-');
}

/**
 * Array of HPA (Horizontal Pod Autoscaler) configurations for mock pods.
 * @type {Array<HPAConfig>}
 */
export const mockHPAConfigs = mockPods.map((pod, index) => {
  const prefix = extractPodPrefix(pod.podName);
  return generateHPAConfig(prefix, index);
});

/**
 * Array of VPA (Vertical Pod Autoscaler) configurations for mock pods.
 * @type {Array<VPAConfig>}
 */
export const mockVPAConfigs = mockPods.map((pod, index) => {
  const prefix = extractPodPrefix(pod.podName);
  return generateVPAConfig(prefix, index);
});

/**
 * Array of autoscaling events generated from HPA and VPA configurations.
 * Sorted by timestamp in descending order (most recent first).
 * @type {Array<AutoscalingEvent>}
 */
export const mockAutoscalingEvents = (() => {
  const allEvents = [];

  mockPods.forEach((pod, index) => {
    const hpaConfig = mockHPAConfigs[index];
    const vpaConfig = mockVPAConfigs[index];

    const hpaEventCount = randomBetween(3, 10);
    const vpaEventCount = randomBetween(2, 6);

    const hpaEvents = generateHPAEvents(hpaConfig, pod.podName, hpaEventCount);
    const vpaEvents = generateVPAEvents(vpaConfig, pod.podName, vpaEventCount);

    allEvents.push(...hpaEvents, ...vpaEvents);
  });

  allEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return allEvents;
})();

/**
 * Returns the HPA configuration for a specific pod by pod name.
 * @param {string} podName - The pod name to look up
 * @returns {HPAConfig|undefined} The HPA config, or undefined if not found
 */
export function getHPAConfigByPodName(podName) {
  const index = mockPods.findIndex((p) => p.podName === podName);
  if (index === -1) return undefined;
  return mockHPAConfigs[index];
}

/**
 * Returns the VPA configuration for a specific pod by pod name.
 * @param {string} podName - The pod name to look up
 * @returns {VPAConfig|undefined} The VPA config, or undefined if not found
 */
export function getVPAConfigByPodName(podName) {
  const index = mockPods.findIndex((p) => p.podName === podName);
  if (index === -1) return undefined;
  return mockVPAConfigs[index];
}

/**
 * Returns autoscaling events filtered by config type.
 * @param {'HPA'|'VPA'} configType - The config type to filter by
 * @returns {Array<AutoscalingEvent>} Filtered events
 */
export function getEventsByConfigType(configType) {
  return mockAutoscalingEvents.filter((evt) => evt.configType === configType);
}

/**
 * Returns autoscaling events filtered by action type.
 * @param {'scale-up'|'scale-down'|'recommendation-update'} action - The action to filter by
 * @returns {Array<AutoscalingEvent>} Filtered events
 */
export function getEventsByAction(action) {
  return mockAutoscalingEvents.filter((evt) => evt.action === action);
}

/**
 * Returns autoscaling events for a specific pod by pod name.
 * @param {string} podName - The pod name to look up
 * @returns {Array<AutoscalingEvent>} Events for the specified pod
 */
export function getEventsByPodName(podName) {
  return mockAutoscalingEvents.filter((evt) => evt.podName === podName);
}

/**
 * Returns a summary of autoscaling activity across all pods.
 * @returns {{ totalEvents: number, scaleUpCount: number, scaleDownCount: number, recommendationUpdateCount: number, failedCount: number, completedCount: number, pendingCount: number }}
 */
export function getAutoscalingSummary() {
  const totalEvents = mockAutoscalingEvents.length;
  const scaleUpCount = mockAutoscalingEvents.filter((e) => e.action === 'scale-up').length;
  const scaleDownCount = mockAutoscalingEvents.filter((e) => e.action === 'scale-down').length;
  const recommendationUpdateCount = mockAutoscalingEvents.filter((e) => e.action === 'recommendation-update').length;
  const failedCount = mockAutoscalingEvents.filter((e) => e.status === 'failed').length;
  const completedCount = mockAutoscalingEvents.filter((e) => e.status === 'completed').length;
  const pendingCount = mockAutoscalingEvents.filter((e) => e.status === 'pending').length;

  return {
    totalEvents,
    scaleUpCount,
    scaleDownCount,
    recommendationUpdateCount,
    failedCount,
    completedCount,
    pendingCount,
  };
}