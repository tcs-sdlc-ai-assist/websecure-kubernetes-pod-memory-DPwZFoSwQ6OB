import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  mockRecommendations,
  getRecommendationsBySeverity,
  getRecommendationsBySavings,
  calculateTotalSavings,
  getRecommendationByPodName,
} from '../data/mockRecommendations.js';
import { usePodMetrics } from './MetricsContext.jsx';
import { REFRESH_INTERVAL_MS } from '../utils/constants.js';

/**
 * @typedef {Object} Recommendation
 * @property {string} recommendationId - Unique identifier for the recommendation
 * @property {string} podName - Name of the pod
 * @property {number} currentRequestMB - Current memory request in MB
 * @property {number} currentLimitMB - Current memory limit in MB
 * @property {number} recommendedRequestMB - Recommended memory request in MB
 * @property {number} recommendedLimitMB - Recommended memory limit in MB
 * @property {string} rationale - Explanation for the recommendation
 * @property {number} savingsPercent - Estimated savings percentage
 * @property {Array<{ scenario: string, passed: boolean, peakMemoryMB: number, durationSeconds: number, notes: string }>} loadTestResults - Simulated load test results
 * @property {string} severity - Severity level of the recommendation
 * @property {string} createdAt - ISO timestamp of creation
 */

/**
 * @typedef {Object} RecommendationContextValue
 * @property {Array<Recommendation>} recommendations - Current recommendations
 * @property {function} getRecommendations - Returns the current recommendations array
 * @property {function} refreshRecommendations - Manually triggers a recommendations refresh
 * @property {function} getRecommendationsBySeverity - Returns recommendations filtered by severity
 * @property {function} getRecommendationsBySavings - Returns recommendations sorted by savings
 * @property {function} calculateTotalSavings - Returns total savings summary
 * @property {function} getRecommendationByPodName - Returns recommendation for a specific pod
 * @property {boolean} isRefreshing - Whether a refresh is currently in progress
 * @property {string|null} lastUpdated - ISO timestamp of the last refresh
 */

/** @type {React.Context<RecommendationContextValue|null>} */
const RecommendationContext = createContext(null);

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
 * Recomputes recommendations based on current pod metrics.
 * Applies variance to recommended values to simulate dynamic analysis.
 * @param {Array<Recommendation>} currentRecommendations - Current recommendations
 * @param {Array} podMetrics - Current pod metrics from MetricsContext
 * @returns {Array<Recommendation>} Updated recommendations
 */
function recomputeRecommendations(currentRecommendations, podMetrics) {
  return currentRecommendations.map((rec) => {
    const pod = podMetrics.find((p) => p.podName === rec.podName);

    if (!pod) {
      return rec;
    }

    const currentUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
    const currentRequestMB = pod.containers.reduce((sum, c) => sum + c.memoryRequestMB, 0);
    const currentLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);

    const varianceFactor = randomFloat(-0.03, 0.03);
    let recommendedRequestMB = Math.round(rec.recommendedRequestMB * (1 + varianceFactor));
    let recommendedLimitMB = Math.round(rec.recommendedLimitMB * (1 + varianceFactor));

    recommendedRequestMB = Math.max(recommendedRequestMB, 32);
    recommendedLimitMB = Math.max(recommendedLimitMB, recommendedRequestMB);

    const savedMB = currentRequestMB - recommendedRequestMB;
    const savingsPercent = currentRequestMB > 0
      ? parseFloat(((savedMB / currentRequestMB) * 100).toFixed(1))
      : 0;

    return {
      ...rec,
      currentRequestMB,
      currentLimitMB,
      recommendedRequestMB,
      recommendedLimitMB,
      savingsPercent,
      createdAt: new Date().toISOString(),
    };
  });
}

/**
 * RecommendationProvider component.
 * Provides recommendation context for the application with simulated dynamic updates.
 * Loads mock recommendations, recomputes based on current pod metrics, and sets up
 * an auto-refresh interval.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function RecommendationProvider({ children }) {
  const [recommendations, setRecommendations] = useState(() => [...mockRecommendations]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toISOString());
  const intervalRef = useRef(null);
  const { podMetrics } = usePodMetrics();

  /**
   * Refreshes recommendations by recomputing based on current pod metrics.
   * Sets isRefreshing to true during the refresh operation.
   */
  const refreshRecommendations = useCallback(() => {
    setIsRefreshing(true);

    setTimeout(() => {
      try {
        setRecommendations((prevRecs) =>
          recomputeRecommendations(prevRecs, podMetrics)
        );
        setLastUpdated(new Date().toISOString());
      } catch (error) {
        console.error('Failed to refresh recommendations:', error);
      } finally {
        setIsRefreshing(false);
      }
    }, 100);
  }, [podMetrics]);

  /**
   * Returns the current recommendations array.
   * @returns {Array<Recommendation>} Current recommendations
   */
  const getRecommendationsFunc = useCallback(() => {
    return recommendations;
  }, [recommendations]);

  /**
   * Returns recommendations filtered by severity level.
   * @param {string} severity - The severity to filter by
   * @returns {Array<Recommendation>} Filtered recommendations
   */
  const getRecommendationsBySeverityFunc = useCallback((severity) => {
    return recommendations.filter((rec) => rec.severity === severity);
  }, [recommendations]);

  /**
   * Returns recommendations sorted by savings percent in descending order.
   * @returns {Array<Recommendation>} Sorted recommendations
   */
  const getRecommendationsBySavingsFunc = useCallback(() => {
    return [...recommendations].sort((a, b) => b.savingsPercent - a.savingsPercent);
  }, [recommendations]);

  /**
   * Returns the total estimated memory savings if all recommendations are applied.
   * @returns {{ totalCurrentRequestMB: number, totalRecommendedRequestMB: number, totalSavedMB: number, overallSavingsPercent: number }}
   */
  const calculateTotalSavingsFunc = useCallback(() => {
    const totalCurrentRequestMB = recommendations.reduce(
      (sum, rec) => sum + rec.currentRequestMB,
      0
    );
    const totalRecommendedRequestMB = recommendations.reduce(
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
  }, [recommendations]);

  /**
   * Returns a recommendation for a specific pod by name.
   * @param {string} podName - The pod name to look up
   * @returns {Recommendation|undefined} The recommendation object, or undefined if not found
   */
  const getRecommendationByPodNameFunc = useCallback((podName) => {
    return recommendations.find((rec) => rec.podName === podName);
  }, [recommendations]);

  // Set up auto-refresh interval
  useEffect(() => {
    const intervalMs = Math.min(REFRESH_INTERVAL_MS, 60000);

    intervalRef.current = setInterval(() => {
      refreshRecommendations();
    }, intervalMs);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [refreshRecommendations]);

  /** @type {RecommendationContextValue} */
  const contextValue = {
    recommendations,
    getRecommendations: getRecommendationsFunc,
    refreshRecommendations,
    getRecommendationsBySeverity: getRecommendationsBySeverityFunc,
    getRecommendationsBySavings: getRecommendationsBySavingsFunc,
    calculateTotalSavings: calculateTotalSavingsFunc,
    getRecommendationByPodName: getRecommendationByPodNameFunc,
    isRefreshing,
    lastUpdated,
  };

  return (
    <RecommendationContext.Provider value={contextValue}>
      {children}
    </RecommendationContext.Provider>
  );
}

RecommendationProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the recommendation context.
 * Must be used within a RecommendationProvider (which must be within a MetricsProvider).
 *
 * @returns {RecommendationContextValue} The recommendation context value
 * @throws {Error} If used outside of RecommendationProvider
 */
export function useRecommendations() {
  const context = useContext(RecommendationContext);
  if (context === null) {
    throw new Error('useRecommendations must be used within a RecommendationProvider');
  }
  return context;
}