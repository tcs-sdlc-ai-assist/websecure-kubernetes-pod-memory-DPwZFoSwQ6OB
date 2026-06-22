import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { usePodMetrics } from '../../context/MetricsContext.jsx';
import { useAutoscaling } from '../../context/AutoscalingContext.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { MetricCard } from '../common/MetricCard.jsx';
import { calculatePercentage, formatTimestamp } from '../../utils/helpers.js';
import { AUTOSCALING_THRESHOLDS, ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Formats a memory value in MB for display.
 * @param {number} value - Memory value in MB
 * @returns {string} Formatted memory string
 */
function formatMemory(value) {
  if (typeof value !== 'number' || isNaN(value)) return '—';
  if (value >= 1024) {
    return `${(value / 1024).toFixed(2)} GB`;
  }
  return `${value.toFixed(1)} MB`;
}

/**
 * Returns a severity string based on utilization percentage.
 * @param {number} utilization - Memory utilization percentage (0-100)
 * @returns {string} Severity string
 */
function utilizationToSeverity(utilization) {
  if (typeof utilization !== 'number' || isNaN(utilization)) return 'info';
  if (utilization >= ALERT_THRESHOLDS.critical) return 'critical';
  if (utilization >= ALERT_THRESHOLDS.warning) return 'warning';
  return 'info';
}

/**
 * ScalingSimulator component.
 * Interactive component that allows users to trigger a simulated autoscaling event
 * by selecting a pod and adjusting memory load. Shows the resulting scaling action
 * and logs the event. Includes a 'Simulate Spike' button.
 *
 * @param {{
 *   className?: string,
 *   defaultEventType?: 'scale-up'|'scale-down',
 * }} props
 * @returns {React.ReactElement}
 */
export function ScalingSimulator({ className = '', defaultEventType = 'scale-up' }) {
  const { podMetrics } = usePodMetrics();
  const {
    simulateAutoscalingEvent,
    getHPAConfigByPodName,
    autoscalingEvents,
  } = useAutoscaling();

  const [selectedPodName, setSelectedPodName] = useState('');
  const [eventType, setEventType] = useState(defaultEventType);
  const [memoryLoadPercent, setMemoryLoadPercent] = useState(85);
  const [isSimulating, setIsSimulating] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [recentEvents, setRecentEvents] = useState([]);
  const [error, setError] = useState(null);

  /**
   * Sorted pod names for the dropdown.
   * @type {Array<string>}
   */
  const podNames = useMemo(() => {
    return podMetrics
      .map((p) => p.podName)
      .sort((a, b) => a.localeCompare(b));
  }, [podMetrics]);

  /**
   * The currently selected pod metric object.
   * @type {Object|undefined}
   */
  const selectedPod = useMemo(() => {
    if (!selectedPodName) return undefined;
    return podMetrics.find((p) => p.podName === selectedPodName);
  }, [podMetrics, selectedPodName]);

  /**
   * The HPA config for the selected pod.
   * @type {Object|undefined}
   */
  const selectedHPA = useMemo(() => {
    if (!selectedPodName) return undefined;
    return getHPAConfigByPodName(selectedPodName);
  }, [selectedPodName, getHPAConfigByPodName]);

  /**
   * Current utilization of the selected pod.
   * @type {number}
   */
  const currentUtilization = useMemo(() => {
    if (!selectedPod) return 0;
    const totalUsageMB = selectedPod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
    const totalLimitMB = selectedPod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
    return totalLimitMB > 0 ? calculatePercentage(totalUsageMB, totalLimitMB) : 0;
  }, [selectedPod]);

  /**
   * Total memory usage of the selected pod in MB.
   * @type {number}
   */
  const totalUsageMB = useMemo(() => {
    if (!selectedPod) return 0;
    return selectedPod.containers.reduce((sum, c) => sum + c.memoryUsageMB, 0);
  }, [selectedPod]);

  /**
   * Total memory limit of the selected pod in MB.
   * @type {number}
   */
  const totalLimitMB = useMemo(() => {
    if (!selectedPod) return 0;
    return selectedPod.containers.reduce((sum, c) => sum + c.memoryLimitMB, 0);
  }, [selectedPod]);

  /**
   * Simulated memory usage based on the load slider.
   * @type {number}
   */
  const simulatedUsageMB = useMemo(() => {
    if (totalLimitMB <= 0) return 0;
    return parseFloat(((totalLimitMB * memoryLoadPercent) / 100).toFixed(1));
  }, [totalLimitMB, memoryLoadPercent]);

  /**
   * Predicted scaling action based on the simulated load.
   * @type {string}
   */
  const predictedAction = useMemo(() => {
    if (memoryLoadPercent >= AUTOSCALING_THRESHOLDS.scaleUp) return 'scale-up';
    if (memoryLoadPercent <= AUTOSCALING_THRESHOLDS.scaleDown) return 'scale-down';
    return 'none';
  }, [memoryLoadPercent]);

  /**
   * Recent simulation events (last 5).
   * @type {Array<Object>}
   */
  const recentSimulationEvents = useMemo(() => {
    return recentEvents.slice(0, 5);
  }, [recentEvents]);

  /**
   * Handles pod selection change.
   * @param {React.ChangeEvent<HTMLSelectElement>} e - The change event
   */
  const handlePodChange = useCallback((e) => {
    setSelectedPodName(e.target.value);
    setLastResult(null);
    setError(null);
  }, []);

  /**
   * Handles event type change.
   * @param {React.ChangeEvent<HTMLSelectElement>} e - The change event
   */
  const handleEventTypeChange = useCallback((e) => {
    setEventType(e.target.value);
  }, []);

  /**
   * Handles memory load slider change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleMemoryLoadChange = useCallback((e) => {
    setMemoryLoadPercent(Number(e.target.value));
  }, []);

  /**
   * Handles the simulate button click.
   * Triggers a simulated autoscaling event for the selected pod.
   */
  const handleSimulate = useCallback(() => {
    if (!selectedPodName) {
      setError('Please select a pod to simulate');
      return;
    }

    setIsSimulating(true);
    setError(null);
    setLastResult(null);

    // Simulate a brief delay for realism
    setTimeout(() => {
      try {
        const result = simulateAutoscalingEvent(selectedPodName, eventType);

        if (result.status === 'success' && result.event) {
          setLastResult(result.event);
          setRecentEvents((prev) => [result.event, ...prev].slice(0, 10));
        } else {
          setError(result.message || 'Simulation failed');
        }
      } catch (err) {
        console.error('Simulation error:', err);
        setError('An unexpected error occurred during simulation');
      } finally {
        setIsSimulating(false);
      }
    }, 300);
  }, [selectedPodName, eventType, simulateAutoscalingEvent]);

  /**
   * Handles the "Simulate Spike" button click.
   * Sets the memory load to a high value and triggers a scale-up event.
   */
  const handleSimulateSpike = useCallback(() => {
    if (!selectedPodName) {
      setError('Please select a pod to simulate a spike');
      return;
    }

    setMemoryLoadPercent(95);
    setEventType('scale-up');
    setIsSimulating(true);
    setError(null);
    setLastResult(null);

    setTimeout(() => {
      try {
        const result = simulateAutoscalingEvent(selectedPodName, 'scale-up');

        if (result.status === 'success' && result.event) {
          setLastResult(result.event);
          setRecentEvents((prev) => [result.event, ...prev].slice(0, 10));
        } else {
          setError(result.message || 'Spike simulation failed');
        }
      } catch (err) {
        console.error('Spike simulation error:', err);
        setError('An unexpected error occurred during spike simulation');
      } finally {
        setIsSimulating(false);
      }
    }, 400);
  }, [selectedPodName, simulateAutoscalingEvent]);

  /**
   * Clears the last result and error state.
   */
  const handleClearResult = useCallback(() => {
    setLastResult(null);
    setError(null);
  }, []);

  /**
   * Returns the color class for the memory load bar.
   * @param {number} percent - The memory load percentage
   * @returns {string} Tailwind background color class
   */
  const getLoadBarColor = useCallback((percent) => {
    if (percent >= ALERT_THRESHOLDS.critical) return 'bg-critical-500';
    if (percent >= ALERT_THRESHOLDS.warning) return 'bg-warning-500';
    return 'bg-success-500';
  }, []);

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {/* Simulator Card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-brand-600 flex-shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                clipRule="evenodd"
              />
            </svg>
            <div className="flex flex-col">
              <h2 className="text-sm font-semibold text-gray-900">Scaling Simulator</h2>
              <span className="text-xs text-gray-500">
                Trigger simulated autoscaling events for testing
              </span>
            </div>
          </div>
          <StatusBadge severity="warning" label="Simulation" size="sm" />
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Error */}
          {error && (
            <div className="rounded-md bg-critical-50 border border-critical-300 px-4 py-3">
              <div className="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 text-critical-600 flex-shrink-0"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
                <p className="text-sm text-critical-700">{error}</p>
              </div>
            </div>
          )}

          {/* Pod Selection & Event Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="simulator-pod-select"
                className="text-xs font-medium text-gray-500"
              >
                Select Pod
              </label>
              <select
                id="simulator-pod-select"
                value={selectedPodName}
                onChange={handlePodChange}
                className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="">— Choose a pod —</option>
                {podNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="simulator-event-type"
                className="text-xs font-medium text-gray-500"
              >
                Event Type
              </label>
              <select
                id="simulator-event-type"
                value={eventType}
                onChange={handleEventTypeChange}
                className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="scale-up">Scale Up</option>
                <option value="scale-down">Scale Down</option>
              </select>
            </div>
          </div>

          {/* Memory Load Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="simulator-memory-load"
                className="text-xs font-medium text-gray-500"
              >
                Simulated Memory Load
              </label>
              <span className="text-sm font-semibold text-gray-900">
                {memoryLoadPercent}%
              </span>
            </div>
            <input
              id="simulator-memory-load"
              type="range"
              min={5}
              max={99}
              step={1}
              value={memoryLoadPercent}
              onChange={handleMemoryLoadChange}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-brand-600"
            />
            <div className="flex items-center justify-between text-xs text-gray-400">
              <span>5%</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-warning-500" aria-hidden="true" />
                  Scale-down ≤{AUTOSCALING_THRESHOLDS.scaleDown}%
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 rounded-full bg-critical-500" aria-hidden="true" />
                  Scale-up ≥{AUTOSCALING_THRESHOLDS.scaleUp}%
                </span>
              </div>
              <span>99%</span>
            </div>

            {/* Load Bar Visualization */}
            <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${getLoadBarColor(memoryLoadPercent)}`}
                style={{ width: `${memoryLoadPercent}%` }}
                role="progressbar"
                aria-valuenow={memoryLoadPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Simulated memory load at ${memoryLoadPercent}%`}
              />
            </div>
          </div>

          {/* Pod Info Summary (when a pod is selected) */}
          {selectedPod && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Current Usage</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {formatMemory(totalUsageMB)}
                </p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Memory Limit</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {formatMemory(totalLimitMB)}
                </p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Current Utilization</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {currentUtilization.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Simulated Usage</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">
                  {formatMemory(simulatedUsageMB)}
                </p>
              </div>
            </div>
          )}

          {/* HPA Info (when a pod is selected) */}
          {selectedHPA && (
            <div className="rounded-md border border-gray-200 p-3">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                HPA Configuration
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-xs text-gray-400">Current Replicas</span>
                  <p className="font-medium text-gray-900">{selectedHPA.currentReplicas}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-400">Min Replicas</span>
                  <p className="font-medium text-gray-900">{selectedHPA.minReplicas}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-400">Max Replicas</span>
                  <p className="font-medium text-gray-900">{selectedHPA.maxReplicas}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-400">Target Utilization</span>
                  <p className="font-medium text-gray-900">{selectedHPA.targetMemoryUtilization}%</p>
                </div>
              </div>
            </div>
          )}

          {/* Predicted Action */}
          {selectedPodName && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-gray-500">Predicted action:</span>
              {predictedAction === 'scale-up' && (
                <StatusBadge severity="warning" label="Scale Up" size="sm" />
              )}
              {predictedAction === 'scale-down' && (
                <StatusBadge severity="info" label="Scale Down" size="sm" />
              )}
              {predictedAction === 'none' && (
                <StatusBadge severity="low" label="No Scaling" size="sm" />
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={handleSimulate}
              disabled={isSimulating || !selectedPodName}
              className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-brand-300 disabled:cursor-not-allowed"
            >
              {isSimulating ? (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Simulating…
                </>
              ) : (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Simulate Event
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSimulateSpike}
              disabled={isSimulating || !selectedPodName}
              className="inline-flex items-center gap-2 rounded-md border border-critical-300 bg-critical-50 px-4 py-2 text-sm font-medium text-critical-700 shadow-sm hover:bg-critical-100 focus:outline-none focus:ring-2 focus:ring-critical-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:border-gray-300 disabled:cursor-not-allowed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                  clipRule="evenodd"
                />
              </svg>
              Simulate Spike
            </button>

            {lastResult && (
              <button
                type="button"
                onClick={handleClearResult}
                className="text-xs font-medium text-gray-500 hover:text-gray-700 focus:outline-none focus:underline transition-colors"
              >
                Clear result
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Last Simulation Result */}
      {lastResult && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-success-50">
            <div className="flex items-center gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 text-success-600 flex-shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="text-sm font-semibold text-success-800">
                Simulation Completed
              </span>
            </div>
            <StatusBadge
              severity={lastResult.action === 'scale-up' ? 'warning' : 'info'}
              label={lastResult.action === 'scale-up' ? 'Scale Up' : 'Scale Down'}
              size="sm"
            />
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500">Pod</span>
                <span className="text-sm font-medium text-gray-900 truncate">
                  {lastResult.podName}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500">Replicas</span>
                <span className="text-sm font-medium text-gray-900">
                  {lastResult.previousValue} → {lastResult.newValue}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500">Memory Utilization</span>
                <span className="text-sm font-medium text-gray-900">
                  {lastResult.memoryUtilizationPercent.toFixed(1)}%
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-gray-500">Timestamp</span>
                <span className="text-sm font-medium text-gray-900">
                  {formatTimestamp(lastResult.timestamp, 'HH:mm:ss')}
                </span>
              </div>
            </div>
            {lastResult.trigger && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <span className="text-xs font-medium text-gray-500">Trigger</span>
                <p className="text-sm text-gray-700 mt-0.5">{lastResult.trigger}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Simulation Events */}
      {recentSimulationEvents.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-200 bg-gray-50">
            <h3 className="text-sm font-semibold text-gray-700">
              Recent Simulation Events ({recentSimulationEvents.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Time
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Pod
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Replicas
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Memory %
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentSimulationEvents.map((evt) => (
                  <tr key={evt.eventId} className="bg-white hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                      {formatTimestamp(evt.timestamp, 'HH:mm:ss')}
                    </td>
                    <td className="px-4 py-2 text-sm font-medium text-gray-900 whitespace-nowrap truncate max-w-[180px]">
                      {evt.podName}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <StatusBadge
                        severity={evt.action === 'scale-up' ? 'warning' : 'info'}
                        label={evt.action === 'scale-up' ? 'Scale Up' : 'Scale Down'}
                        size="sm"
                      />
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                      {evt.previousValue} → {evt.newValue}
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-700 whitespace-nowrap">
                      {evt.memoryUtilizationPercent.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <StatusBadge
                        severity={evt.status === 'completed' ? 'info' : evt.status === 'failed' ? 'critical' : 'warning'}
                        label={evt.status.charAt(0).toUpperCase() + evt.status.slice(1)}
                        size="sm"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Simulation Note */}
      <div className="rounded-md bg-warning-50 border border-warning-300 px-4 py-3">
        <div className="flex items-start gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 text-warning-600 flex-shrink-0 mt-0.5"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <div>
            <p className="text-xs font-semibold text-warning-800">Simulation Mode</p>
            <p className="text-xs text-warning-700 mt-0.5">
              All scaling events are simulated and stored in browser state only.
              No actual Kubernetes resources are modified. Events are logged to the
              autoscaling event history and will reset when the page is refreshed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

ScalingSimulator.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Default event type for the simulator */
  defaultEventType: PropTypes.oneOf(['scale-up', 'scale-down']),
};

export default ScalingSimulator;