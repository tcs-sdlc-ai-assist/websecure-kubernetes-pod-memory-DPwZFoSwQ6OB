import { mockPods } from './mockPods.js';
import { generateId } from '../utils/helpers.js';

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

const RATIONALE_TEMPLATES = [
  'P95 memory usage over the past 30 days is well below the current request. Reducing the request will free cluster resources.',
  'Memory usage consistently stays under {usagePercent}% of the current limit. Right-sizing will reduce waste without impacting reliability.',
  'Historical analysis shows peak usage at {peakMB} MB, which is significantly lower than the configured limit.',
  'This pod has been over-provisioned since deployment. Recommended values include a 20% headroom buffer above observed peak.',
  'OOM events detected — increasing the limit is recommended to prevent restarts and improve stability.',
  'Memory consumption is trending upward. A modest increase in both request and limit is advised to accommodate growth.',
  'Sidecar containers account for minimal memory. Reducing their allocation can yield meaningful savings at scale.',
  'Load testing confirms the pod operates safely at the recommended values under sustained traffic.',
  'Current request exceeds observed P99 usage by more than 2x. Downsizing will improve bin-packing efficiency.',
  'Spike analysis indicates occasional bursts up to {peakMB} MB. The recommended limit includes headroom for these bursts.',
];

const LOAD_TEST_SCENARIO_NAMES = [
  'Steady-state baseline',
  'Sustained high throughput',
  'Spike traffic burst',
  'Gradual ramp-up',
  'Cold start under load',
  'Concurrent connection saturation',
  'Memory-intensive batch processing',
  'Idle with background jobs',
];

/**
 * Generates simulated load test results for a recommendation.
 * @param {number} recommendedLimitMB - The recommended memory limit in MB
 * @returns {Array<{ scenario: string, passed: boolean, peakMemoryMB: number, durationSeconds: number, notes: string }>}
 */
function generateLoadTestResults(recommendedLimitMB) {
  const scenarioCount = randomBetween(3, 6);
  const usedScenarios = [];
  const results = [];

  for (let i = 0; i < scenarioCount; i++) {
    const available = LOAD_TEST_SCENARIO_NAMES.filter((s) => !usedScenarios.includes(s));
    if (available.length === 0) break;
    const scenario = randomPick(available);
    usedScenarios.push(scenario);

    const peakMemoryMB = parseFloat(randomFloat(recommendedLimitMB * 0.4, recommendedLimitMB * 0.95).toFixed(1));
    const passed = peakMemoryMB < recommendedLimitMB * 0.95;
    const durationSeconds = randomBetween(30, 600);

    let notes;
    if (passed) {
      notes = `Peak usage ${peakMemoryMB} MB is within safe threshold of ${recommendedLimitMB} MB limit.`;
    } else {
      notes = `Peak usage ${peakMemoryMB} MB approached the ${recommendedLimitMB} MB limit — monitor closely.`;
    }

    results.push({
      scenario,
      passed,
      peakMemoryMB,
      durationSeconds,
      notes,
    });
  }

  return results;
}

/**
 * Generates a single recommendation object for a given pod.
 * @param {{ podName: string, containers: Array<{ containerName: string, memoryUsageMB: number, memoryRequestMB: number, memoryLimitMB: number }>, status: string }} pod - The pod to generate a recommendation for
 * @returns {{ recommendationId: string, podName: string, currentRequestMB: number, currentLimitMB: number, recommendedRequestMB: number, recommendedLimitMB: number, rationale: string, savingsPercent: number, loadTestResults: Array<{ scenario: string, passed: boolean, peakMemoryMB: number, durationSeconds: number, notes: string }>, severity: string, createdAt: string }}
 */
function generateRecommendation(pod) {
  const currentRequestMB = pod.containers.reduce((sum, c) => sum + c.memoryRequestMB, 0);
  const currentLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
  const currentUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);

  const isOverProvisioned = currentUsageMB < currentRequestMB * 0.6;
  const isUnderProvisioned = pod.status === 'OOMKilled' || pod.status === 'CrashLoopBackOff';

  let recommendedRequestMB;
  let recommendedLimitMB;
  let savingsPercent;
  let severity;

  if (isUnderProvisioned) {
    const headroom = randomFloat(1.2, 1.5);
    recommendedRequestMB = Math.round(currentUsageMB * headroom);
    recommendedLimitMB = Math.round(recommendedRequestMB * randomFloat(1.3, 1.8));
    savingsPercent = parseFloat((-1 * randomFloat(5, 30)).toFixed(1));
    severity = 'critical';
  } else if (isOverProvisioned) {
    const headroom = randomFloat(1.15, 1.3);
    recommendedRequestMB = Math.round(currentUsageMB * headroom);
    recommendedLimitMB = Math.round(recommendedRequestMB * randomFloat(1.3, 1.6));
    const saved = ((currentRequestMB - recommendedRequestMB) / currentRequestMB) * 100;
    savingsPercent = parseFloat(Math.max(0, saved).toFixed(1));
    severity = savingsPercent > 30 ? 'high' : 'warning';
  } else {
    const adjustment = randomFloat(0.85, 1.05);
    recommendedRequestMB = Math.round(currentRequestMB * adjustment);
    recommendedLimitMB = Math.round(currentLimitMB * randomFloat(0.85, 1.05));
    const saved = ((currentRequestMB - recommendedRequestMB) / currentRequestMB) * 100;
    savingsPercent = parseFloat(saved.toFixed(1));
    severity = Math.abs(savingsPercent) < 5 ? 'info' : 'low';
  }

  recommendedRequestMB = Math.max(recommendedRequestMB, 32);
  recommendedLimitMB = Math.max(recommendedLimitMB, recommendedRequestMB);

  const peakMB = Math.round(currentUsageMB * randomFloat(1.0, 1.15));
  const usagePercent = Math.round((currentUsageMB / currentLimitMB) * 100);

  let rationale = randomPick(RATIONALE_TEMPLATES);
  rationale = rationale.replace('{peakMB}', String(peakMB));
  rationale = rationale.replace('{usagePercent}', String(usagePercent));

  const loadTestResults = generateLoadTestResults(recommendedLimitMB);

  const createdAt = new Date(
    Date.now() - randomBetween(0, 7 * 24 * 60 * 60 * 1000)
  ).toISOString();

  return {
    recommendationId: generateId('rec'),
    podName: pod.podName,
    currentRequestMB,
    currentLimitMB,
    recommendedRequestMB,
    recommendedLimitMB,
    rationale,
    savingsPercent,
    loadTestResults,
    severity,
    createdAt,
  };
}

/**
 * Array of mock right-sizing recommendation objects for all pods.
 * Each recommendation includes current and recommended memory values,
 * a rationale string, savings percentage, and simulated load test results.
 * @type {Array<{ recommendationId: string, podName: string, currentRequestMB: number, currentLimitMB: number, recommendedRequestMB: number, recommendedLimitMB: number, rationale: string, savingsPercent: number, loadTestResults: Array<{ scenario: string, passed: boolean, peakMemoryMB: number, durationSeconds: number, notes: string }>, severity: string, createdAt: string }>}
 */
export const mockRecommendations = mockPods.map((pod) => generateRecommendation(pod));

/**
 * Returns recommendations filtered by severity level.
 * @param {string} severity - The severity to filter by ('info' | 'low' | 'warning' | 'high' | 'critical')
 * @returns {Array} Filtered recommendations
 */
export function getRecommendationsBySeverity(severity) {
  return mockRecommendations.filter((rec) => rec.severity === severity);
}

/**
 * Returns recommendations sorted by savings percent in descending order.
 * @returns {Array} Sorted recommendations (highest savings first)
 */
export function getRecommendationsBySavings() {
  return [...mockRecommendations].sort((a, b) => b.savingsPercent - a.savingsPercent);
}

/**
 * Returns the total estimated memory savings in MB if all recommendations are applied.
 * @returns {{ totalCurrentRequestMB: number, totalRecommendedRequestMB: number, totalSavedMB: number, overallSavingsPercent: number }}
 */
export function calculateTotalSavings() {
  const totalCurrentRequestMB = mockRecommendations.reduce(
    (sum, rec) => sum + rec.currentRequestMB,
    0
  );
  const totalRecommendedRequestMB = mockRecommendations.reduce(
    (sum, rec) => sum + rec.recommendedRequestMB,
    0
  );
  const totalSavedMB = totalCurrentRequestMB - totalRecommendedRequestMB;
  const overallSavingsPercent =
    totalCurrentRequestMB > 0
      ? parseFloat(((totalSavedMB / totalCurrentRequestMB) * 100).toFixed(1))
      : 0;

  return {
    totalCurrentRequestMB,
    totalRecommendedRequestMB,
    totalSavedMB,
    overallSavingsPercent,
  };
}

/**
 * Returns a recommendation for a specific pod by name.
 * @param {string} podName - The pod name to look up
 * @returns {object|undefined} The recommendation object, or undefined if not found
 */
export function getRecommendationByPodName(podName) {
  return mockRecommendations.find((rec) => rec.podName === podName);
}