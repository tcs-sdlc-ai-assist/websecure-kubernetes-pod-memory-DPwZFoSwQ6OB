import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  mockHPAConfigs,
  mockVPAConfigs,
  mockAutoscalingEvents,
  getHPAConfigByPodName,
  getVPAConfigByPodName,
  getEventsByPodName,
  getEventsByConfigType,
  getEventsByAction,
  getAutoscalingSummary,
} from '../data/mockAutoscalingConfig.js';
import { usePodMetrics } from './MetricsContext.jsx';
import { REFRESH_INTERVAL_MS, AUTOSCALING_THRESHOLDS, RETENTION_DAYS } from '../utils/constants.js';
import { generateId } from '../utils/helpers.js';
import { subDays } from 'date-fns';

const STORAGE_KEY = 'websecure_autoscalingEvents_v1';

/**
 * @typedef {Object} AutoscalingContextValue
 * @property {Array} hpaConfigs - Current HPA configurations
 * @property {Array} vpaConfigs - Current VPA configurations
 * @property {Array} autoscalingEvents - All autoscaling events (mock + logged)
 * @property {function} simulateAutoscalingEvent - Simulates a scaling event for a pod
 * @property {function} logAutoscalingEvent - Logs a custom autoscaling event
 * @property {function} getAutoscalingEvents - Returns all autoscaling events
 * @property {function} getEventsByPodName - Returns events for a specific pod
 * @property {function} getEventsByConfigType - Returns events filtered by config type
 * @property {function} getEventsByAction - Returns events filtered by action
 * @property {function} getHPAConfigByPodName - Returns HPA config for a pod
 * @property {function} getVPAConfigByPodName - Returns VPA config for a pod
 * @property {function} getAutoscalingSummary - Returns summary of autoscaling activity
 * @property {function} purgeOldEvents - Purges events older than retention window
 * @property {boolean} isRefreshing - Whether a refresh is currently in progress
 * @property {string|null} lastUpdated - ISO timestamp of the last refresh
 */

/** @type {React.Context<AutoscalingContextValue|null>} */
const AutoscalingContext = createContext(null);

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
 * Generates a random integer between min and max (inclusive).
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random integer
 */
function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Picks a random element from an array.
 * @param {Array} arr - The array to pick from
 * @returns {*} A random element
 */
function randomPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Reads stored autoscaling events from localStorage.
 * @returns {Array} Stored events or empty array
 */
function readStoredEvents() {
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
 * Writes autoscaling events to localStorage.
 * @param {Array} events - Events to persist
 */
function writeStoredEvents(events) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // localStorage unavailable or quota exceeded
  }
}

/**
 * Purges events older than the retention window.
 * @param {Array} events - Events to filter
 * @param {number} [retentionDays=RETENTION_DAYS] - Retention window in days
 * @returns {Array} Events within the retention window
 */
function purgeExpiredEvents(events, retentionDays = RETENTION_DAYS) {
  const cutoff = subDays(new Date(), retentionDays);
  return events.filter((evt) => new Date(evt.timestamp) >= cutoff);
}

const SCALE_UP_TRIGGERS = [
  'Memory utilization exceeded {threshold}% for stabilization window',
  'Sustained memory pressure detected across pod replicas',
  'Rapid memory consumption increase triggered scale-up policy',
  'Average memory usage surpassed target utilization of {threshold}%',
];

const SCALE_DOWN_TRIGGERS = [
  'Memory utilization dropped below {threshold}% for cooldown period',
  'Sustained low memory usage detected — scaling down to save resources',
  'Average memory consumption well below target utilization',
  'Off-peak hours detected with memory usage under {threshold}%',
];

/**
 * AutoscalingProvider component.
 * Provides autoscaling context for the application with simulated scaling events,
 * HPA/VPA configuration state, and event logging to localStorage.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
export function AutoscalingProvider({ children }) {
  const [hpaConfigs, setHpaConfigs] = useState(() => [...mockHPAConfigs]);
  const [vpaConfigs, setVpaConfigs] = useState(() => [...mockVPAConfigs]);
  const [loggedEvents, setLoggedEvents] = useState(() => readStoredEvents());
  const [autoscalingEvents, setAutoscalingEvents] = useState(() => {
    const stored = readStoredEvents();
    const combined = [...mockAutoscalingEvents, ...stored];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return combined;
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toISOString());
  const intervalRef = useRef(null);
  const { podMetrics } = usePodMetrics();

  // Sync logged events to localStorage whenever they change
  useEffect(() => {
    writeStoredEvents(loggedEvents);
  }, [loggedEvents]);

  // Rebuild combined events when loggedEvents change
  useEffect(() => {
    const combined = [...mockAutoscalingEvents, ...loggedEvents];
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    setAutoscalingEvents(combined);
  }, [loggedEvents]);

  /**
   * Purges events older than the retention window from logged events.
   */
  const purgeOldEvents = useCallback(() => {
    setLoggedEvents((prev) => {
      const purged = purgeExpiredEvents(prev, RETENTION_DAYS);
      if (purged.length !== prev.length) {
        return purged;
      }
      return prev;
    });
  }, []);

  /**
   * Logs a custom autoscaling event.
   * @param {Object} event - The event to log
   * @returns {{ status: string, error?: string }}
   */
  const logAutoscalingEvent = useCallback((event) => {
    try {
      if (!event || typeof event !== 'object') {
        return { status: 'error', message: 'Invalid event object' };
      }

      if (!event.podName || typeof event.podName !== 'string') {
        return { status: 'error', message: 'Invalid pod name' };
      }

      const newEvent = {
        eventId: event.eventId || generateId('evt'),
        configId: event.configId || '',
        configType: event.configType || 'HPA',
        podName: event.podName,
        action: event.action || 'scale-up',
        trigger: event.trigger || 'Manual simulation',
        previousValue: event.previousValue ?? 0,
        newValue: event.newValue ?? 0,
        memoryUtilizationPercent: event.memoryUtilizationPercent ?? 0,
        timestamp: event.timestamp || new Date().toISOString(),
        status: event.status || 'completed',
      };

      setLoggedEvents((prev) => {
        const updated = [newEvent, ...prev];
        return updated;
      });

      return { status: 'success' };
    } catch (error) {
      console.error('Failed to log autoscaling event:', error);
      return { status: 'error', message: 'Event log failed' };
    }
  }, []);

  /**
   * Simulates an autoscaling event for a given pod based on current memory metrics.
   * @param {string} podName - The pod name to simulate scaling for
   * @param {string} [eventType='scale-up'] - The type of scaling event ('scale-up' | 'scale-down')
   * @returns {{ status: string, event?: Object, error?: string }}
   */
  const simulateAutoscalingEvent = useCallback((podName, eventType = 'scale-up') => {
    try {
      if (!podName || typeof podName !== 'string') {
        return { status: 'error', message: 'Invalid pod name' };
      }

      const pod = podMetrics.find((p) => p.podName === podName);
      if (!pod) {
        return { status: 'error', message: 'Invalid pod name' };
      }

      const hpaConfig = hpaConfigs.find((c) => {
        const podPrefix = podName.split('-').slice(0, -1).join('-');
        return c.name === `${podPrefix}-hpa`;
      });

      if (!hpaConfig) {
        return { status: 'error', message: 'No HPA config found for pod' };
      }

      const totalUsageMB = pod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
      const totalLimitMB = pod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
      const memoryUtilizationPercent = totalLimitMB > 0
        ? parseFloat(((totalUsageMB / totalLimitMB) * 100).toFixed(1))
        : 0;

      const isScaleUp = eventType === 'scale-up';
      let previousValue = hpaConfig.currentReplicas;
      let newValue;

      if (isScaleUp) {
        const increment = randomBetween(1, 3);
        newValue = Math.min(previousValue + increment, hpaConfig.maxReplicas);
      } else {
        const decrement = randomBetween(1, 2);
        newValue = Math.max(previousValue - decrement, hpaConfig.minReplicas);
      }

      const threshold = isScaleUp
        ? AUTOSCALING_THRESHOLDS.scaleUp
        : AUTOSCALING_THRESHOLDS.scaleDown;

      const triggerTemplates = isScaleUp ? SCALE_UP_TRIGGERS : SCALE_DOWN_TRIGGERS;
      let trigger = randomPick(triggerTemplates);
      trigger = trigger.replace('{threshold}', String(threshold));

      const newEvent = {
        eventId: generateId('evt'),
        configId: hpaConfig.configId,
        configType: 'HPA',
        podName,
        action: eventType,
        trigger,
        previousValue,
        newValue,
        memoryUtilizationPercent,
        timestamp: new Date().toISOString(),
        status: 'completed',
      };

      // Update HPA config current replicas
      setHpaConfigs((prev) =>
        prev.map((c) =>
          c.configId === hpaConfig.configId
            ? { ...c, currentReplicas: newValue, lastScaleTime: new Date().toISOString() }
            : c
        )
      );

      // Log the event
      logAutoscalingEvent(newEvent);

      return { status: 'success', event: newEvent };
    } catch (error) {
      console.error('Failed to simulate autoscaling event:', error);
      return { status: 'error', message: 'Event log failed' };
    }
  }, [podMetrics, hpaConfigs, logAutoscalingEvent]);

  /**
   * Returns all autoscaling events.
   * @returns {Array} All autoscaling events
   */
  const getAutoscalingEventsFunc = useCallback(() => {
    return autoscalingEvents;
  }, [autoscalingEvents]);

  /**
   * Returns autoscaling events for a specific pod.
   * @param {string} podName - The pod name to look up
   * @returns {Array} Events for the specified pod
   */
  const getEventsByPodNameFunc = useCallback((podName) => {
    return autoscalingEvents.filter((evt) => evt.podName === podName);
  }, [autoscalingEvents]);

  /**
   * Returns autoscaling events filtered by config type.
   * @param {'HPA'|'VPA'} configType - The config type to filter by
   * @returns {Array} Filtered events
   */
  const getEventsByConfigTypeFunc = useCallback((configType) => {
    return autoscalingEvents.filter((evt) => evt.configType === configType);
  }, [autoscalingEvents]);

  /**
   * Returns autoscaling events filtered by action type.
   * @param {'scale-up'|'scale-down'|'recommendation-update'} action - The action to filter by
   * @returns {Array} Filtered events
   */
  const getEventsByActionFunc = useCallback((action) => {
    return autoscalingEvents.filter((evt) => evt.action === action);
  }, [autoscalingEvents]);

  /**
   * Returns HPA config for a specific pod.
   * @param {string} podName - The pod name to look up
   * @returns {Object|undefined} The HPA config
   */
  const getHPAConfigByPodNameFunc = useCallback((podName) => {
    const podPrefix = podName.split('-').slice(0, -1).join('-');
    return hpaConfigs.find((c) => c.name === `${podPrefix}-hpa`);
  }, [hpaConfigs]);

  /**
   * Returns VPA config for a specific pod.
   * @param {string} podName - The pod name to look up
   * @returns {Object|undefined} The VPA config
   */
  const getVPAConfigByPodNameFunc = useCallback((podName) => {
    const podPrefix = podName.split('-').slice(0, -1).join('-');
    return vpaConfigs.find((c) => c.name === `${podPrefix}-vpa`);
  }, [vpaConfigs]);

  /**
   * Returns a summary of autoscaling activity.
   * @returns {{ totalEvents: number, scaleUpCount: number, scaleDownCount: number, recommendationUpdateCount: number, failedCount: number, completedCount: number, pendingCount: number }}
   */
  const getAutoscalingSummaryFunc = useCallback(() => {
    const events = autoscalingEvents;
    const totalEvents = events.length;
    const scaleUpCount = events.filter((e) => e.action === 'scale-up').length;
    const scaleDownCount = events.filter((e) => e.action === 'scale-down').length;
    const recommendationUpdateCount = events.filter((e) => e.action === 'recommendation-update').length;
    const failedCount = events.filter((e) => e.status === 'failed').length;
    const completedCount = events.filter((e) => e.status === 'completed').length;
    const pendingCount = events.filter((e) => e.status === 'pending').length;

    return {
      totalEvents,
      scaleUpCount,
      scaleDownCount,
      recommendationUpdateCount,
      failedCount,
      completedCount,
      pendingCount,
    };
  }, [autoscalingEvents]);

  // Check for threshold breaches and simulate events periodically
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

            // Randomly simulate events based on thresholds (low probability to avoid flooding)
            if (utilization >= AUTOSCALING_THRESHOLDS.scaleUp && Math.random() < 0.05) {
              simulateAutoscalingEvent(pod.podName, 'scale-up');
            } else if (utilization <= AUTOSCALING_THRESHOLDS.scaleDown && Math.random() < 0.03) {
              simulateAutoscalingEvent(pod.podName, 'scale-down');
            }
          });

          // Purge old events
          purgeOldEvents();

          setLastUpdated(new Date().toISOString());
        } catch (error) {
          console.error('Failed to refresh autoscaling state:', error);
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
  }, [podMetrics, simulateAutoscalingEvent, purgeOldEvents]);

  /** @type {AutoscalingContextValue} */
  const contextValue = {
    hpaConfigs,
    vpaConfigs,
    autoscalingEvents,
    simulateAutoscalingEvent,
    logAutoscalingEvent,
    getAutoscalingEvents: getAutoscalingEventsFunc,
    getEventsByPodName: getEventsByPodNameFunc,
    getEventsByConfigType: getEventsByConfigTypeFunc,
    getEventsByAction: getEventsByActionFunc,
    getHPAConfigByPodName: getHPAConfigByPodNameFunc,
    getVPAConfigByPodName: getVPAConfigByPodNameFunc,
    getAutoscalingSummary: getAutoscalingSummaryFunc,
    purgeOldEvents,
    isRefreshing,
    lastUpdated,
  };

  return (
    <AutoscalingContext.Provider value={contextValue}>
      {children}
    </AutoscalingContext.Provider>
  );
}

AutoscalingProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/**
 * Custom hook to access the autoscaling context.
 * Must be used within an AutoscalingProvider (which must be within a MetricsProvider).
 *
 * @returns {AutoscalingContextValue} The autoscaling context value
 * @throws {Error} If used outside of AutoscalingProvider
 */
export function useAutoscaling() {
  const context = useContext(AutoscalingContext);
  if (context === null) {
    throw new Error('useAutoscaling must be used within an AutoscalingProvider');
  }
  return context;
}