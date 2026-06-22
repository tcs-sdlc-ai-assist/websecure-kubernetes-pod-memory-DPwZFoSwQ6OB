import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useAutoscaling } from '../../context/AutoscalingContext.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { formatTimestamp } from '../../utils/helpers.js';
import { AUTOSCALING_THRESHOLDS } from '../../utils/constants.js';

/**
 * Clamps a numeric value between min and max.
 * @param {number} value - The value to clamp
 * @param {number} min - Minimum allowed value
 * @param {number} max - Maximum allowed value
 * @returns {number} Clamped value
 */
function clampValue(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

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
  return `${value.toFixed(0)} MB`;
}

/**
 * HPAConfigEditor component.
 * Renders an editable form for a single HPA configuration.
 *
 * @param {{
 *   config: Object,
 *   onSave: function,
 *   className?: string,
 * }} props
 * @returns {React.ReactElement}
 */
function HPAConfigEditor({ config, onSave, className = '' }) {
  const [isEditing, setIsEditing] = useState(false);
  const [targetMemoryUtilization, setTargetMemoryUtilization] = useState(config.targetMemoryUtilization);
  const [minReplicas, setMinReplicas] = useState(config.minReplicas);
  const [maxReplicas, setMaxReplicas] = useState(config.maxReplicas);
  const [scaleUpPolicyType, setScaleUpPolicyType] = useState(config.scaleUpPolicy.type);
  const [scaleUpPolicyValue, setScaleUpPolicyValue] = useState(config.scaleUpPolicy.value);
  const [scaleUpPolicyPeriod, setScaleUpPolicyPeriod] = useState(config.scaleUpPolicy.periodSeconds);
  const [scaleDownPolicyType, setScaleDownPolicyType] = useState(config.scaleDownPolicy.type);
  const [scaleDownPolicyValue, setScaleDownPolicyValue] = useState(config.scaleDownPolicy.value);
  const [scaleDownPolicyPeriod, setScaleDownPolicyPeriod] = useState(config.scaleDownPolicy.periodSeconds);
  const [stabilizationWindow, setStabilizationWindow] = useState(config.stabilizationWindowSeconds);
  const [error, setError] = useState(null);

  /**
   * Resets form fields to the current config values.
   */
  const resetForm = useCallback(() => {
    setTargetMemoryUtilization(config.targetMemoryUtilization);
    setMinReplicas(config.minReplicas);
    setMaxReplicas(config.maxReplicas);
    setScaleUpPolicyType(config.scaleUpPolicy.type);
    setScaleUpPolicyValue(config.scaleUpPolicy.value);
    setScaleUpPolicyPeriod(config.scaleUpPolicy.periodSeconds);
    setScaleDownPolicyType(config.scaleDownPolicy.type);
    setScaleDownPolicyValue(config.scaleDownPolicy.value);
    setScaleDownPolicyPeriod(config.scaleDownPolicy.periodSeconds);
    setStabilizationWindow(config.stabilizationWindowSeconds);
    setError(null);
  }, [config]);

  /**
   * Handles entering edit mode.
   */
  const handleEdit = useCallback(() => {
    resetForm();
    setIsEditing(true);
  }, [resetForm]);

  /**
   * Handles cancelling edit mode.
   */
  const handleCancel = useCallback(() => {
    resetForm();
    setIsEditing(false);
  }, [resetForm]);

  /**
   * Validates and saves the edited configuration.
   */
  const handleSave = useCallback(() => {
    setError(null);

    const clampedTarget = clampValue(targetMemoryUtilization, 10, 100);
    const clampedMin = clampValue(minReplicas, 1, 100);
    const clampedMax = clampValue(maxReplicas, 1, 100);

    if (clampedMin > clampedMax) {
      setError('Minimum replicas cannot exceed maximum replicas');
      return;
    }

    if (clampedTarget < 10 || clampedTarget > 100) {
      setError('Target memory utilization must be between 10% and 100%');
      return;
    }

    const updatedConfig = {
      ...config,
      targetMemoryUtilization: clampedTarget,
      minReplicas: clampedMin,
      maxReplicas: clampedMax,
      currentReplicas: clampValue(config.currentReplicas, clampedMin, clampedMax),
      scaleUpPolicy: {
        type: scaleUpPolicyType,
        value: Math.max(1, scaleUpPolicyValue),
        periodSeconds: Math.max(1, scaleUpPolicyPeriod),
      },
      scaleDownPolicy: {
        type: scaleDownPolicyType,
        value: Math.max(1, scaleDownPolicyValue),
        periodSeconds: Math.max(1, scaleDownPolicyPeriod),
      },
      stabilizationWindowSeconds: Math.max(0, stabilizationWindow),
    };

    onSave(updatedConfig);
    setIsEditing(false);
  }, [
    config,
    targetMemoryUtilization,
    minReplicas,
    maxReplicas,
    scaleUpPolicyType,
    scaleUpPolicyValue,
    scaleUpPolicyPeriod,
    scaleDownPolicyType,
    scaleDownPolicyValue,
    scaleDownPolicyPeriod,
    stabilizationWindow,
    onSave,
  ]);

  /**
   * Determines the utilization status for the current replicas vs target.
   * @type {string}
   */
  const utilizationStatus = useMemo(() => {
    if (config.currentReplicas >= config.maxReplicas) return 'critical';
    if (config.currentReplicas > Math.ceil((config.maxReplicas + config.minReplicas) / 2)) return 'warning';
    return 'info';
  }, [config]);

  return (
    <div className={`rounded-lg border border-gray-200 overflow-hidden ${className}`.trim()}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-2 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900 truncate">{config.name}</span>
            <span className="text-xs text-gray-500">{config.namespace} · HPA</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <StatusBadge severity={utilizationStatus} label={`${config.currentReplicas} replicas`} size="sm" />
          {!isEditing ? (
            <button
              type="button"
              onClick={handleEdit}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
              Edit
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center rounded-md bg-brand-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
              >
                Save
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Error */}
        {error && (
          <div className="rounded-md bg-critical-50 border border-critical-300 px-3 py-2">
            <p className="text-xs text-critical-700">{error}</p>
          </div>
        )}

        {/* Target Utilization & Replicas */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Target Memory Utilization</label>
            {isEditing ? (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={targetMemoryUtilization}
                  onChange={(e) => setTargetMemoryUtilization(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-500">%</span>
              </div>
            ) : (
              <span className="text-sm font-medium text-gray-900">{config.targetMemoryUtilization}%</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Min Replicas</label>
            {isEditing ? (
              <input
                type="number"
                min={1}
                max={100}
                value={minReplicas}
                onChange={(e) => setMinReplicas(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            ) : (
              <span className="text-sm font-medium text-gray-900">{config.minReplicas}</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Max Replicas</label>
            {isEditing ? (
              <input
                type="number"
                min={1}
                max={100}
                value={maxReplicas}
                onChange={(e) => setMaxReplicas(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            ) : (
              <span className="text-sm font-medium text-gray-900">{config.maxReplicas}</span>
            )}
          </div>
        </div>

        {/* Current Replicas & Stabilization */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Current Replicas</label>
            <span className="text-sm font-medium text-gray-900">{config.currentReplicas}</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Stabilization Window</label>
            {isEditing ? (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={3600}
                  value={stabilizationWindow}
                  onChange={(e) => setStabilizationWindow(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">sec</span>
              </div>
            ) : (
              <span className="text-sm font-medium text-gray-900">{config.stabilizationWindowSeconds}s</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Last Scale Time</label>
            <span className="text-sm font-medium text-gray-900">
              {config.lastScaleTime ? formatTimestamp(config.lastScaleTime, 'MM/dd HH:mm') : '—'}
            </span>
          </div>
        </div>

        {/* Scale-Up Policy */}
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Scale-Up Policy</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Type</label>
              {isEditing ? (
                <select
                  value={scaleUpPolicyType}
                  onChange={(e) => setScaleUpPolicyType(e.target.value)}
                  className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="Pods">Pods</option>
                  <option value="Percent">Percent</option>
                </select>
              ) : (
                <span className="text-sm font-medium text-gray-900">{config.scaleUpPolicy.type}</span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Value</label>
              {isEditing ? (
                <input
                  type="number"
                  min={1}
                  value={scaleUpPolicyValue}
                  onChange={(e) => setScaleUpPolicyValue(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              ) : (
                <span className="text-sm font-medium text-gray-900">
                  {config.scaleUpPolicy.value}{config.scaleUpPolicy.type === 'Percent' ? '%' : ''}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Period</label>
              {isEditing ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={scaleUpPolicyPeriod}
                    onChange={(e) => setScaleUpPolicyPeriod(Number(e.target.value))}
                    className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <span className="text-xs text-gray-500 whitespace-nowrap">sec</span>
                </div>
              ) : (
                <span className="text-sm font-medium text-gray-900">{config.scaleUpPolicy.periodSeconds}s</span>
              )}
            </div>
          </div>
        </div>

        {/* Scale-Down Policy */}
        <div>
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Scale-Down Policy</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Type</label>
              {isEditing ? (
                <select
                  value={scaleDownPolicyType}
                  onChange={(e) => setScaleDownPolicyType(e.target.value)}
                  className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="Pods">Pods</option>
                  <option value="Percent">Percent</option>
                </select>
              ) : (
                <span className="text-sm font-medium text-gray-900">{config.scaleDownPolicy.type}</span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Value</label>
              {isEditing ? (
                <input
                  type="number"
                  min={1}
                  value={scaleDownPolicyValue}
                  onChange={(e) => setScaleDownPolicyValue(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              ) : (
                <span className="text-sm font-medium text-gray-900">
                  {config.scaleDownPolicy.value}{config.scaleDownPolicy.type === 'Percent' ? '%' : ''}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-gray-500">Period</label>
              {isEditing ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={scaleDownPolicyPeriod}
                    onChange={(e) => setScaleDownPolicyPeriod(Number(e.target.value))}
                    className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                  <span className="text-xs text-gray-500 whitespace-nowrap">sec</span>
                </div>
              ) : (
                <span className="text-sm font-medium text-gray-900">{config.scaleDownPolicy.periodSeconds}s</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

HPAConfigEditor.propTypes = {
  config: PropTypes.object.isRequired,
  onSave: PropTypes.func.isRequired,
  className: PropTypes.string,
};

/**
 * VPAConfigViewer component.
 * Renders a read-only view of a single VPA configuration with simulated edit support.
 *
 * @param {{
 *   config: Object,
 *   onSave: function,
 *   className?: string,
 * }} props
 * @returns {React.ReactElement}
 */
function VPAConfigViewer({ config, onSave, className = '' }) {
  const [isEditing, setIsEditing] = useState(false);
  const [updateMode, setUpdateMode] = useState(config.updateMode);
  const [minAllowedMemoryMB, setMinAllowedMemoryMB] = useState(config.minAllowedMemoryMB);
  const [maxAllowedMemoryMB, setMaxAllowedMemoryMB] = useState(config.maxAllowedMemoryMB);
  const [error, setError] = useState(null);

  /**
   * Resets form fields to the current config values.
   */
  const resetForm = useCallback(() => {
    setUpdateMode(config.updateMode);
    setMinAllowedMemoryMB(config.minAllowedMemoryMB);
    setMaxAllowedMemoryMB(config.maxAllowedMemoryMB);
    setError(null);
  }, [config]);

  /**
   * Handles entering edit mode.
   */
  const handleEdit = useCallback(() => {
    resetForm();
    setIsEditing(true);
  }, [resetForm]);

  /**
   * Handles cancelling edit mode.
   */
  const handleCancel = useCallback(() => {
    resetForm();
    setIsEditing(false);
  }, [resetForm]);

  /**
   * Validates and saves the edited configuration.
   */
  const handleSave = useCallback(() => {
    setError(null);

    if (minAllowedMemoryMB >= maxAllowedMemoryMB) {
      setError('Minimum allowed memory must be less than maximum allowed memory');
      return;
    }

    if (minAllowedMemoryMB < 16) {
      setError('Minimum allowed memory must be at least 16 MB');
      return;
    }

    const updatedConfig = {
      ...config,
      updateMode,
      minAllowedMemoryMB: Math.max(16, minAllowedMemoryMB),
      maxAllowedMemoryMB: Math.max(minAllowedMemoryMB + 1, maxAllowedMemoryMB),
      lastUpdated: new Date().toISOString(),
    };

    onSave(updatedConfig);
    setIsEditing(false);
  }, [config, updateMode, minAllowedMemoryMB, maxAllowedMemoryMB, onSave]);

  /**
   * Determines the update mode badge severity.
   * @type {string}
   */
  const modeSeverity = useMemo(() => {
    switch (config.updateMode) {
      case 'Auto':
        return 'info';
      case 'Initial':
        return 'low';
      case 'Off':
        return 'warning';
      case 'Recreate':
        return 'high';
      default:
        return 'info';
    }
  }, [config.updateMode]);

  return (
    <div className={`rounded-lg border border-gray-200 overflow-hidden ${className}`.trim()}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center gap-2 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-success-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
          </svg>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-gray-900 truncate">{config.name}</span>
            <span className="text-xs text-gray-500">{config.namespace} · VPA</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <StatusBadge severity={modeSeverity} label={config.updateMode} size="sm" />
          {!isEditing ? (
            <button
              type="button"
              onClick={handleEdit}
              className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
              Edit
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center rounded-md bg-brand-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors"
              >
                Save
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Error */}
        {error && (
          <div className="rounded-md bg-critical-50 border border-critical-300 px-3 py-2">
            <p className="text-xs text-critical-700">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Update Mode</label>
            {isEditing ? (
              <select
                value={updateMode}
                onChange={(e) => setUpdateMode(e.target.value)}
                className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="Auto">Auto</option>
                <option value="Initial">Initial</option>
                <option value="Off">Off</option>
                <option value="Recreate">Recreate</option>
              </select>
            ) : (
              <span className="text-sm font-medium text-gray-900">{config.updateMode}</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Min Allowed Memory</label>
            {isEditing ? (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={16}
                  value={minAllowedMemoryMB}
                  onChange={(e) => setMinAllowedMemoryMB(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">MB</span>
              </div>
            ) : (
              <span className="text-sm font-medium text-gray-900">{formatMemory(config.minAllowedMemoryMB)}</span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Max Allowed Memory</label>
            {isEditing ? (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={minAllowedMemoryMB + 1}
                  value={maxAllowedMemoryMB}
                  onChange={(e) => setMaxAllowedMemoryMB(Number(e.target.value))}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                <span className="text-xs text-gray-500 whitespace-nowrap">MB</span>
              </div>
            ) : (
              <span className="text-sm font-medium text-gray-900">{formatMemory(config.maxAllowedMemoryMB)}</span>
            )}
          </div>
        </div>

        {/* Recommendations */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Target Memory</label>
            <span className="text-sm font-medium text-gray-900">{formatMemory(config.targetMemoryMB)}</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Lower Bound</label>
            <span className="text-sm font-medium text-gray-900">{formatMemory(config.lowerBoundMemoryMB)}</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Upper Bound</label>
            <span className="text-sm font-medium text-gray-900">{formatMemory(config.upperBoundMemoryMB)}</span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Uncapped Target</label>
            <span className="text-sm font-medium text-gray-900">{formatMemory(config.uncappedTargetMemoryMB)}</span>
          </div>
        </div>

        {/* Timestamps */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Created</label>
            <span className="text-sm font-medium text-gray-900">
              {config.createdAt ? formatTimestamp(config.createdAt, 'yyyy-MM-dd HH:mm') : '—'}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Last Updated</label>
            <span className="text-sm font-medium text-gray-900">
              {config.lastUpdated ? formatTimestamp(config.lastUpdated, 'yyyy-MM-dd HH:mm') : '—'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

VPAConfigViewer.propTypes = {
  config: PropTypes.object.isRequired,
  onSave: PropTypes.func.isRequired,
  className: PropTypes.string,
};

/**
 * AutoscalingConfigPanel component.
 * Panel component displaying and allowing simulated editing of HPA/VPA configuration:
 * target memory utilization %, min/max replicas, scale-up/down policies.
 * Changes are stored in context state. Includes documentation section explaining
 * the autoscaling configuration.
 *
 * @param {{
 *   className?: string,
 *   showDocumentation?: boolean,
 *   defaultTab?: 'hpa'|'vpa',
 * }} props
 * @returns {React.ReactElement}
 */
export function AutoscalingConfigPanel({
  className = '',
  showDocumentation = true,
  defaultTab = 'hpa',
}) {
  const {
    hpaConfigs,
    vpaConfigs,
    simulateAutoscalingEvent,
    logAutoscalingEvent,
  } = useAutoscaling();

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [saveMessage, setSaveMessage] = useState(null);

  /**
   * Filtered HPA configs based on search query.
   * @type {Array<Object>}
   */
  const filteredHPAConfigs = useMemo(() => {
    const lowerQuery = searchQuery.toLowerCase().trim();
    if (!lowerQuery) return hpaConfigs;
    return hpaConfigs.filter((c) =>
      c.name.toLowerCase().includes(lowerQuery) ||
      c.namespace.toLowerCase().includes(lowerQuery)
    );
  }, [hpaConfigs, searchQuery]);

  /**
   * Filtered VPA configs based on search query.
   * @type {Array<Object>}
   */
  const filteredVPAConfigs = useMemo(() => {
    const lowerQuery = searchQuery.toLowerCase().trim();
    if (!lowerQuery) return vpaConfigs;
    return vpaConfigs.filter((c) =>
      c.name.toLowerCase().includes(lowerQuery) ||
      c.namespace.toLowerCase().includes(lowerQuery)
    );
  }, [vpaConfigs, searchQuery]);

  /**
   * Handles saving an HPA configuration update.
   * Logs a simulated autoscaling event for the change.
   * @param {Object} updatedConfig - The updated HPA config
   */
  const handleHPASave = useCallback((updatedConfig) => {
    logAutoscalingEvent({
      configId: updatedConfig.configId,
      configType: 'HPA',
      podName: updatedConfig.name.replace('-hpa', ''),
      action: 'recommendation-update',
      trigger: 'Manual configuration update via dashboard',
      previousValue: 0,
      newValue: updatedConfig.targetMemoryUtilization,
      memoryUtilizationPercent: updatedConfig.targetMemoryUtilization,
      timestamp: new Date().toISOString(),
      status: 'completed',
    });

    setSaveMessage(`HPA configuration "${updatedConfig.name}" updated successfully (simulated)`);
    setTimeout(() => setSaveMessage(null), 4000);
  }, [logAutoscalingEvent]);

  /**
   * Handles saving a VPA configuration update.
   * Logs a simulated autoscaling event for the change.
   * @param {Object} updatedConfig - The updated VPA config
   */
  const handleVPASave = useCallback((updatedConfig) => {
    logAutoscalingEvent({
      configId: updatedConfig.configId,
      configType: 'VPA',
      podName: updatedConfig.name.replace('-vpa', ''),
      action: 'recommendation-update',
      trigger: 'Manual configuration update via dashboard',
      previousValue: 0,
      newValue: updatedConfig.targetMemoryMB,
      memoryUtilizationPercent: 0,
      timestamp: new Date().toISOString(),
      status: 'completed',
    });

    setSaveMessage(`VPA configuration "${updatedConfig.name}" updated successfully (simulated)`);
    setTimeout(() => setSaveMessage(null), 4000);
  }, [logAutoscalingEvent]);

  /**
   * Handles search input change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleSearchChange = useCallback((e) => {
    setSearchQuery(e.target.value);
  }, []);

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {/* Save Success Message */}
      {saveMessage && (
        <div className="rounded-md bg-success-50 border border-success-300 px-4 py-3">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-success-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-success-700">{saveMessage}</p>
          </div>
        </div>
      )}

      {/* Tab Navigation & Search */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-200">
          {/* Tabs */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('hpa')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                activeTab === 'hpa'
                  ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                  : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              HPA ({hpaConfigs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vpa')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                activeTab === 'vpa'
                  ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                  : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
              </svg>
              VPA ({vpaConfigs.length})
            </button>
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search configurations…"
              aria-label="Search autoscaling configurations"
              className="w-full rounded-md border border-gray-300 pl-9 pr-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        {/* Config List */}
        <div className="p-4 space-y-4">
          {activeTab === 'hpa' && (
            <>
              {filteredHPAConfigs.length === 0 ? (
                <div className="flex items-center justify-center h-24 text-sm text-gray-500">
                  {searchQuery ? 'No HPA configurations match the search' : 'No HPA configurations available'}
                </div>
              ) : (
                filteredHPAConfigs.map((config) => (
                  <HPAConfigEditor
                    key={config.configId}
                    config={config}
                    onSave={handleHPASave}
                  />
                ))
              )}
            </>
          )}

          {activeTab === 'vpa' && (
            <>
              {filteredVPAConfigs.length === 0 ? (
                <div className="flex items-center justify-center h-24 text-sm text-gray-500">
                  {searchQuery ? 'No VPA configurations match the search' : 'No VPA configurations available'}
                </div>
              ) : (
                filteredVPAConfigs.map((config) => (
                  <VPAConfigViewer
                    key={config.configId}
                    config={config}
                    onSave={handleVPASave}
                  />
                ))
              )}
            </>
          )}
        </div>
      </div>

      {/* Documentation Section */}
      {showDocumentation && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <h3 className="text-sm font-semibold text-gray-700">Autoscaling Configuration Guide</h3>
            </div>
          </div>
          <div className="p-5 space-y-5 text-sm text-gray-700 leading-relaxed">
            {/* HPA Documentation */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Horizontal Pod Autoscaler (HPA)
              </h4>
              <p className="mb-2">
                The HPA automatically scales the number of pod replicas based on observed memory utilization.
                When memory usage exceeds the <strong>target memory utilization</strong> threshold, the HPA
                increases replicas up to the configured <strong>max replicas</strong>. When usage drops, it
                scales down to the <strong>min replicas</strong>.
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Target Memory Utilization:</strong> The desired average memory usage percentage across all replicas.
                  Current scale-up threshold is {AUTOSCALING_THRESHOLDS.scaleUp}% and scale-down threshold is {AUTOSCALING_THRESHOLDS.scaleDown}%.
                </li>
                <li>
                  <strong>Min/Max Replicas:</strong> The bounds for the number of replicas the HPA can manage.
                </li>
                <li>
                  <strong>Scale-Up Policy:</strong> Controls how aggressively the HPA scales up. &quot;Pods&quot; adds a fixed number of replicas; &quot;Percent&quot; adds a percentage of current replicas.
                </li>
                <li>
                  <strong>Scale-Down Policy:</strong> Controls how conservatively the HPA scales down to avoid flapping.
                </li>
                <li>
                  <strong>Stabilization Window:</strong> The time (in seconds) the HPA waits after a scaling event before evaluating again, preventing rapid oscillation.
                </li>
              </ul>
            </div>

            {/* VPA Documentation */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Vertical Pod Autoscaler (VPA)
              </h4>
              <p className="mb-2">
                The VPA automatically adjusts the memory requests and limits for containers based on historical
                usage patterns. It provides recommendations for right-sizing pods to optimize resource allocation.
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Update Mode:</strong> Controls how the VPA applies recommendations.
                  &quot;Auto&quot; applies changes automatically, &quot;Initial&quot; only sets values at pod creation,
                  &quot;Off&quot; only provides recommendations without applying, and &quot;Recreate&quot; recreates pods to apply changes.
                </li>
                <li>
                  <strong>Min/Max Allowed Memory:</strong> The bounds for memory recommendations the VPA can suggest.
                </li>
                <li>
                  <strong>Target Memory:</strong> The VPA&apos;s recommended memory allocation based on observed usage.
                </li>
                <li>
                  <strong>Lower/Upper Bound:</strong> The confidence interval for the memory recommendation.
                </li>
                <li>
                  <strong>Uncapped Target:</strong> The recommendation without min/max constraints applied.
                </li>
              </ul>
            </div>

            {/* Simulation Note */}
            <div className="rounded-md bg-warning-50 border border-warning-300 px-4 py-3">
              <div className="flex items-start gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-warning-600 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="text-xs font-semibold text-warning-800">Simulation Mode</p>
                  <p className="text-xs text-warning-700 mt-0.5">
                    All configuration changes are simulated and stored in browser state only.
                    No actual Kubernetes resources are modified. Changes will be logged as
                    autoscaling events and will reset when the page is refreshed.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

AutoscalingConfigPanel.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Whether to show the documentation section */
  showDocumentation: PropTypes.bool,
  /** Default active tab ('hpa' or 'vpa') */
  defaultTab: PropTypes.oneOf(['hpa', 'vpa']),
};

export default AutoscalingConfigPanel;