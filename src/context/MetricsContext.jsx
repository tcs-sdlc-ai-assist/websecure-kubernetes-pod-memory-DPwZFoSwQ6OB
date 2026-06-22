import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import PropTypes from 'prop-types';
import { mockPods } from '../data/mockPods.js';
import { REFRESH_INTERVAL_MS } from '../utils/constants.js';

/**
 * @typedef {Object} PodMetric
 * @property {string} podId - Unique pod identifier
 * @property {string} podName - Name of the pod
 * @property {string} namespace - Kubernetes namespace
 * @property {Array<{ containerName: string, memoryUsageMB: number, memoryRequestMB: number, memoryLimitMB: number }>} containers - Container metrics
 * @property {string} status - Pod status
 * @property {number} restartCount - Number of restarts
 * @property {string} createdAt - ISO timestamp of creation
 * @property {string} lastUpdated - ISO timestamp of last update
 */

/**
 * @typedef {Object} MetricsContextValue
 * @property {Array<PodMetric>} podMetrics - Current pod metrics
 * @property {function} getPodMetrics - Returns the current pod metrics array
 * @property {function} refreshMetrics - Manually triggers a metrics refresh with random variance
 * @property {string|null} lastUpdated - ISO timestamp of the last refresh
 * @property {boolean} isRefreshing - Whether a refresh is currently in progress
 */

/** @type {React.Context<MetricsContextValue|null>} */
const MetricsContext = createContext(null);

/**
 * Generates a random float between min and max.
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random float
 */
function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * Applies random variance to a pod's container memory usage to simulate real-time changes.
 * @param {PodMetric} pod - The pod to apply variance to
 * @returns {PodMetric} A new pod object with varied memory usage
 */
function applyVariance(pod) {
  const containers = pod.containers.map((container) => {
    const varianceFactor = randomFloat(-0.05, 0.05);
    let newUsage = container.memoryUsageMB * (1 + varianceFactor);

    // Clamp usage between 1 and the memory limit
    newUsage = Math.max(1, Math.min(newUsage, container.memoryLimitMB * 0.99));
    newUsage = parseFloat(newUsage.toFixed(1));

    return {
      ...container,
      memoryUsageMB: newUsage,
    };
  });

  return {
    ...pod,
    containers,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Initializes pod metrics from mock data.
 * @returns {Array<PodMetric>} Initial pod metrics
 */
function initializeMetrics() {
  return mockPods.map((pod) => ({
    podId: pod.podId,
    podName: pod.podName,
    namespace: pod.namespace,
    containers: pod.containers.map((c) => ({ ...c })),
    status: pod.status,
    restartCount: pod.restartCount,
    createdAt: pod.createdAt,
    lastUpdated: pod.lastUpdated,
  }));
}

/**
 * MetricsProvider component.
 * Provides pod metrics context for the application with simulated real-time updates.
 * Loads mock pod data into state, applies random variance on refresh, and sets up
 * an auto-refresh interval.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function MetricsProvider({ children }) {
  const [podMetrics, setPodMetrics] = useState(() => initializeMetrics());
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toISOString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const intervalRef = useRef(null);

  /**
   * Refreshes pod metrics by applying random variance to simulate real-time changes.
   * Sets isRefreshing to true during the refresh operation.
   */
  const refreshMetrics = useCallback(() => {
    setIsRefreshing(true);

    // Simulate a brief async delay for realism
    setTimeout(() => {
      try {
        setPodMetrics((prevMetrics) =>
          prevMetrics.map((pod) => applyVariance(pod))
        );
        setLastUpdated(new Date().toISOString());
      } catch (error) {
        console.error('Failed to refresh metrics:', error);
      } finally {
        setIsRefreshing(false);
      }
    }, 150);
  }, []);

  /**
   * Returns the current pod metrics array.
   * @returns {Array<PodMetric>} Current pod metrics
   */
  const getPodMetrics = useCallback(() => {
    return podMetrics;
  }, [podMetrics]);

  // Set up auto-refresh interval
  useEffect(() => {
    const intervalMs = Math.min(REFRESH_INTERVAL_MS, 60000);

    intervalRef.current = setInterval(() => {
      refreshMetrics();
    }, intervalMs);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [refreshMetrics]);

  /** @type {MetricsContextValue} */
  const contextValue = {
    podMetrics,
    getPodMetrics,
    refreshMetrics,
    lastUpdated,
    isRefreshing,
  };

  return (
    <MetricsContext.Provider value={contextValue}>
      {children}
    </MetricsContext.Provider>
  );
}

MetricsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the pod metrics context.
 * Must be used within a MetricsProvider.
 *
 * @returns {MetricsContextValue} The metrics context value
 * @throws {Error} If used outside of MetricsProvider
 */
export function usePodMetrics() {
  const context = useContext(MetricsContext);
  if (context === null) {
    throw new Error('usePodMetrics must be used within a MetricsProvider');
  }
  return context;
}