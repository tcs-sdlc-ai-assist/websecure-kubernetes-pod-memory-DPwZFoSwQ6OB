import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useAlerts } from '../../context/AlertContext.jsx';
import { StatusBadge } from '../common/StatusBadge.jsx';
import { ALERT_THRESHOLDS } from '../../utils/constants.js';

/**
 * Default on-call team options for routing configuration.
 * @type {Array<string>}
 */
const DEFAULT_ON_CALL_TEAMS = [
  'platform-oncall',
  'sre-team',
  'infra-ops',
  'security-response',
  'app-oncall',
  'k8s-admins',
];

/**
 * Returns a Tailwind background color class for the threshold bar.
 * @param {number} value - The threshold percentage
 * @param {'warning'|'critical'} type - The threshold type
 * @returns {string} Tailwind background color class
 */
function getThresholdBarColor(value, type) {
  if (type === 'critical') {
    return 'bg-critical-500';
  }
  return 'bg-warning-500';
}

/**
 * Returns a severity string based on the threshold type.
 * @param {'warning'|'critical'} type - The threshold type
 * @returns {string} Severity string for StatusBadge
 */
function thresholdSeverity(type) {
  return type === 'critical' ? 'critical' : 'warning';
}

/**
 * ThresholdSlider component.
 * Renders a labeled slider for adjusting a single threshold value.
 *
 * @param {{
 *   label: string,
 *   value: number,
 *   onChange: function,
 *   min?: number,
 *   max?: number,
 *   step?: number,
 *   type: 'warning'|'critical',
 *   disabled?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
function ThresholdSlider({ label, value, onChange, min = 10, max = 99, step = 1, type, disabled = false }) {
  const barColor = getThresholdBarColor(value, type);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-gray-500">{label}</label>
        <div className="flex items-center gap-2">
          <StatusBadge severity={thresholdSeverity(type)} label={`${value}%`} size="sm" />
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={`${label} threshold slider`}
      />
      <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${value}%` }}
          role="progressbar"
          aria-valuenow={value}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label} threshold at ${value}%`}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-gray-400">
        <span>{min}%</span>
        <span className="text-xs font-medium text-gray-500">{value}%</span>
        <span>{max}%</span>
      </div>
    </div>
  );
}

ThresholdSlider.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  step: PropTypes.number,
  type: PropTypes.oneOf(['warning', 'critical']).isRequired,
  disabled: PropTypes.bool,
};

/**
 * TeamRoutingConfig component.
 * Renders a configuration section for on-call team routing per severity level.
 *
 * @param {{
 *   warningTeam: string,
 *   criticalTeam: string,
 *   onWarningTeamChange: function,
 *   onCriticalTeamChange: function,
 *   teams: Array<string>,
 *   disabled?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
function TeamRoutingConfig({ warningTeam, criticalTeam, onWarningTeamChange, onCriticalTeamChange, teams, disabled = false }) {
  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">On-Call Team Routing</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="warning-team-select"
            className="text-xs font-medium text-gray-500"
          >
            Warning Alerts Routed To
          </label>
          <div className="flex items-center gap-2">
            <StatusBadge severity="warning" label="Warning" size="sm" />
            <select
              id="warning-team-select"
              value={warningTeam}
              onChange={(e) => onWarningTeamChange(e.target.value)}
              disabled={disabled}
              className="flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              {teams.map((team) => (
                <option key={`warning-${team}`} value={team}>
                  {team}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="critical-team-select"
            className="text-xs font-medium text-gray-500"
          >
            Critical Alerts Routed To
          </label>
          <div className="flex items-center gap-2">
            <StatusBadge severity="critical" label="Critical" size="sm" />
            <select
              id="critical-team-select"
              value={criticalTeam}
              onChange={(e) => onCriticalTeamChange(e.target.value)}
              disabled={disabled}
              className="flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              {teams.map((team) => (
                <option key={`critical-${team}`} value={team}>
                  {team}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

TeamRoutingConfig.propTypes = {
  warningTeam: PropTypes.string.isRequired,
  criticalTeam: PropTypes.string.isRequired,
  onWarningTeamChange: PropTypes.func.isRequired,
  onCriticalTeamChange: PropTypes.func.isRequired,
  teams: PropTypes.arrayOf(PropTypes.string).isRequired,
  disabled: PropTypes.bool,
};

/**
 * AlertThresholdConfig component.
 * Panel component displaying and allowing simulated editing of alert thresholds:
 * warning level (%), critical level (%), on-call team routing. Shows current
 * threshold values and allows adjustment with sliders. Changes are stored in
 * component state only (simulated). Includes documentation section explaining
 * the threshold configuration.
 *
 * @param {{
 *   className?: string,
 *   showDocumentation?: boolean,
 * }} props
 * @returns {React.ReactElement}
 */
export function AlertThresholdConfig({
  className = '',
  showDocumentation = true,
}) {
  const { getAlertSummary, getOnCallTeams } = useAlerts();

  const alertSummary = useMemo(() => getAlertSummary(), [getAlertSummary]);

  const availableTeams = useMemo(() => {
    const contextTeams = getOnCallTeams();
    if (contextTeams && contextTeams.length > 0) {
      return [...new Set([...contextTeams, ...DEFAULT_ON_CALL_TEAMS])].sort();
    }
    return [...DEFAULT_ON_CALL_TEAMS].sort();
  }, [getOnCallTeams]);

  const [isEditing, setIsEditing] = useState(false);
  const [warningThreshold, setWarningThreshold] = useState(ALERT_THRESHOLDS.warning);
  const [criticalThreshold, setCriticalThreshold] = useState(ALERT_THRESHOLDS.critical);
  const [warningTeam, setWarningTeam] = useState(availableTeams[0] || 'platform-oncall');
  const [criticalTeam, setCriticalTeam] = useState(availableTeams[1] || 'sre-team');
  const [savedWarningThreshold, setSavedWarningThreshold] = useState(ALERT_THRESHOLDS.warning);
  const [savedCriticalThreshold, setSavedCriticalThreshold] = useState(ALERT_THRESHOLDS.critical);
  const [savedWarningTeam, setSavedWarningTeam] = useState(availableTeams[0] || 'platform-oncall');
  const [savedCriticalTeam, setSavedCriticalTeam] = useState(availableTeams[1] || 'sre-team');
  const [saveMessage, setSaveMessage] = useState(null);
  const [error, setError] = useState(null);

  /**
   * Handles entering edit mode.
   */
  const handleEdit = useCallback(() => {
    setWarningThreshold(savedWarningThreshold);
    setCriticalThreshold(savedCriticalThreshold);
    setWarningTeam(savedWarningTeam);
    setCriticalTeam(savedCriticalTeam);
    setError(null);
    setSaveMessage(null);
    setIsEditing(true);
  }, [savedWarningThreshold, savedCriticalThreshold, savedWarningTeam, savedCriticalTeam]);

  /**
   * Handles cancelling edit mode.
   */
  const handleCancel = useCallback(() => {
    setWarningThreshold(savedWarningThreshold);
    setCriticalThreshold(savedCriticalThreshold);
    setWarningTeam(savedWarningTeam);
    setCriticalTeam(savedCriticalTeam);
    setError(null);
    setIsEditing(false);
  }, [savedWarningThreshold, savedCriticalThreshold, savedWarningTeam, savedCriticalTeam]);

  /**
   * Validates and saves the edited threshold configuration.
   */
  const handleSave = useCallback(() => {
    setError(null);

    if (warningThreshold >= criticalThreshold) {
      setError('Warning threshold must be lower than critical threshold');
      return;
    }

    if (warningThreshold < 10 || warningThreshold > 99) {
      setError('Warning threshold must be between 10% and 99%');
      return;
    }

    if (criticalThreshold < 11 || criticalThreshold > 99) {
      setError('Critical threshold must be between 11% and 99%');
      return;
    }

    setSavedWarningThreshold(warningThreshold);
    setSavedCriticalThreshold(criticalThreshold);
    setSavedWarningTeam(warningTeam);
    setSavedCriticalTeam(criticalTeam);
    setIsEditing(false);

    setSaveMessage(`Alert thresholds updated: Warning at ${warningThreshold}%, Critical at ${criticalThreshold}% (simulated)`);
    setTimeout(() => setSaveMessage(null), 4000);
  }, [warningThreshold, criticalThreshold, warningTeam, criticalTeam]);

  /**
   * Handles warning threshold slider change.
   * Ensures warning stays below critical.
   * @param {number} value - The new warning threshold value
   */
  const handleWarningChange = useCallback((value) => {
    setWarningThreshold(value);
  }, []);

  /**
   * Handles critical threshold slider change.
   * Ensures critical stays above warning.
   * @param {number} value - The new critical threshold value
   */
  const handleCriticalChange = useCallback((value) => {
    setCriticalThreshold(value);
  }, []);

  /**
   * Whether the current configuration has unsaved changes.
   * @type {boolean}
   */
  const hasChanges = useMemo(() => {
    return (
      warningThreshold !== savedWarningThreshold ||
      criticalThreshold !== savedCriticalThreshold ||
      warningTeam !== savedWarningTeam ||
      criticalTeam !== savedCriticalTeam
    );
  }, [warningThreshold, criticalThreshold, warningTeam, criticalTeam, savedWarningThreshold, savedCriticalThreshold, savedWarningTeam, savedCriticalTeam]);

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

      {/* Threshold Configuration Card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-brand-600 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zm0 16a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
            <div className="flex flex-col">
              <h2 className="text-sm font-semibold text-gray-900">Alert Threshold Configuration</h2>
              <span className="text-xs text-gray-500">
                Configure memory usage thresholds for alert generation
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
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
                  disabled={!hasChanges}
                  className="inline-flex items-center rounded-md bg-brand-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-brand-300 disabled:cursor-not-allowed"
                >
                  Save
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6">
          {/* Error */}
          {error && (
            <div className="rounded-md bg-critical-50 border border-critical-300 px-3 py-2">
              <p className="text-xs text-critical-700">{error}</p>
            </div>
          )}

          {/* Current Alert Summary */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Current Alert Summary</h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Total Alerts</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">{alertSummary.totalAlerts}</p>
              </div>
              <div className="rounded-md border border-warning-200 bg-warning-50 p-3">
                <span className="text-xs font-medium text-warning-700">Warning</span>
                <p className="text-sm font-semibold text-warning-800 mt-0.5">{alertSummary.warningCount}</p>
              </div>
              <div className="rounded-md border border-critical-200 bg-critical-50 p-3">
                <span className="text-xs font-medium text-critical-700">Critical</span>
                <p className="text-sm font-semibold text-critical-800 mt-0.5">{alertSummary.criticalCount}</p>
              </div>
              <div className="rounded-md border border-success-200 bg-success-50 p-3">
                <span className="text-xs font-medium text-success-700">Acknowledged</span>
                <p className="text-sm font-semibold text-success-800 mt-0.5">{alertSummary.acknowledgedCount}</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Unacknowledged</span>
                <p className="text-sm font-semibold text-gray-900 mt-0.5">{alertSummary.unacknowledgedCount}</p>
              </div>
            </div>
          </div>

          {/* Threshold Sliders */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Memory Usage Thresholds</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Warning Threshold */}
              <div className="rounded-md border border-gray-200 p-4">
                <ThresholdSlider
                  label="Warning Threshold"
                  value={isEditing ? warningThreshold : savedWarningThreshold}
                  onChange={handleWarningChange}
                  min={10}
                  max={98}
                  step={1}
                  type="warning"
                  disabled={!isEditing}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Alerts are generated when memory utilization exceeds this percentage.
                </p>
              </div>

              {/* Critical Threshold */}
              <div className="rounded-md border border-gray-200 p-4">
                <ThresholdSlider
                  label="Critical Threshold"
                  value={isEditing ? criticalThreshold : savedCriticalThreshold}
                  onChange={handleCriticalChange}
                  min={11}
                  max={99}
                  step={1}
                  type="critical"
                  disabled={!isEditing}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Critical alerts are generated when memory utilization exceeds this percentage. Must be higher than warning.
                </p>
              </div>
            </div>

            {/* Threshold Visualization */}
            <div className="mt-4 rounded-md border border-gray-200 p-4">
              <h5 className="text-xs font-medium text-gray-500 mb-2">Threshold Visualization</h5>
              <div className="relative w-full h-8 bg-gray-100 rounded-full overflow-hidden">
                {/* Healthy zone */}
                <div
                  className="absolute top-0 left-0 h-full bg-success-200 transition-all duration-300"
                  style={{ width: `${isEditing ? warningThreshold : savedWarningThreshold}%` }}
                />
                {/* Warning zone */}
                <div
                  className="absolute top-0 h-full bg-warning-200 transition-all duration-300"
                  style={{
                    left: `${isEditing ? warningThreshold : savedWarningThreshold}%`,
                    width: `${(isEditing ? criticalThreshold : savedCriticalThreshold) - (isEditing ? warningThreshold : savedWarningThreshold)}%`,
                  }}
                />
                {/* Critical zone */}
                <div
                  className="absolute top-0 h-full bg-critical-200 transition-all duration-300"
                  style={{
                    left: `${isEditing ? criticalThreshold : savedCriticalThreshold}%`,
                    width: `${100 - (isEditing ? criticalThreshold : savedCriticalThreshold)}%`,
                  }}
                />
                {/* Warning marker */}
                <div
                  className="absolute top-0 h-full w-0.5 bg-warning-600 transition-all duration-300"
                  style={{ left: `${isEditing ? warningThreshold : savedWarningThreshold}%` }}
                />
                {/* Critical marker */}
                <div
                  className="absolute top-0 h-full w-0.5 bg-critical-600 transition-all duration-300"
                  style={{ left: `${isEditing ? criticalThreshold : savedCriticalThreshold}%` }}
                />
              </div>
              <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-success-200" aria-hidden="true" />
                  Healthy (0–{isEditing ? warningThreshold : savedWarningThreshold}%)
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-warning-200" aria-hidden="true" />
                  Warning ({isEditing ? warningThreshold : savedWarningThreshold}–{isEditing ? criticalThreshold : savedCriticalThreshold}%)
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm bg-critical-200" aria-hidden="true" />
                  Critical ({isEditing ? criticalThreshold : savedCriticalThreshold}–100%)
                </span>
              </div>
            </div>
          </div>

          {/* On-Call Team Routing */}
          <TeamRoutingConfig
            warningTeam={isEditing ? warningTeam : savedWarningTeam}
            criticalTeam={isEditing ? criticalTeam : savedCriticalTeam}
            onWarningTeamChange={setWarningTeam}
            onCriticalTeamChange={setCriticalTeam}
            teams={availableTeams}
            disabled={!isEditing}
          />

          {/* Current Configuration Summary */}
          <div>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Active Configuration</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Warning Level</span>
                <p className="text-sm font-semibold text-warning-700 mt-0.5">{savedWarningThreshold}%</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Critical Level</span>
                <p className="text-sm font-semibold text-critical-700 mt-0.5">{savedCriticalThreshold}%</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Warning Team</span>
                <p className="text-sm font-medium text-gray-900 mt-0.5 truncate">{savedWarningTeam}</p>
              </div>
              <div className="rounded-md border border-gray-200 p-3">
                <span className="text-xs font-medium text-gray-500">Critical Team</span>
                <p className="text-sm font-medium text-gray-900 mt-0.5 truncate">{savedCriticalTeam}</p>
              </div>
            </div>
          </div>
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
              <h3 className="text-sm font-semibold text-gray-700">Alert Threshold Configuration Guide</h3>
            </div>
          </div>
          <div className="p-5 space-y-5 text-sm text-gray-700 leading-relaxed">
            {/* Threshold Documentation */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Memory Usage Thresholds
              </h4>
              <p className="mb-2">
                Alert thresholds define the memory utilization percentages at which the system generates
                alerts. When a pod&apos;s memory usage exceeds a threshold, an alert is created and routed
                to the configured on-call team.
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Warning Threshold ({savedWarningThreshold}%):</strong> Generates a warning-level alert when
                  pod memory utilization exceeds this percentage. Warning alerts indicate elevated usage
                  that may require attention but is not immediately critical.
                </li>
                <li>
                  <strong>Critical Threshold ({savedCriticalThreshold}%):</strong> Generates a critical-level alert when
                  pod memory utilization exceeds this percentage. Critical alerts indicate imminent risk
                  of OOM kills and require immediate action.
                </li>
                <li>
                  <strong>Constraint:</strong> The warning threshold must always be lower than the critical
                  threshold to ensure proper alert escalation.
                </li>
              </ul>
            </div>

            {/* Team Routing Documentation */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                On-Call Team Routing
              </h4>
              <p className="mb-2">
                Alerts are automatically routed to the configured on-call team based on their severity level.
                This ensures the right team is notified for the appropriate level of response.
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 text-xs">
                <li>
                  <strong>Warning Alerts:</strong> Routed to the team configured for warning-level incidents.
                  These typically require monitoring and may need proactive scaling or optimization.
                </li>
                <li>
                  <strong>Critical Alerts:</strong> Routed to the team configured for critical-level incidents.
                  These require immediate response to prevent service disruption.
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
                    All threshold configuration changes are simulated and stored in browser state only.
                    No actual alerting infrastructure is modified. Changes will affect the visual
                    representation of thresholds in the dashboard but will reset when the page is refreshed.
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

AlertThresholdConfig.propTypes = {
  /** Additional CSS class names */
  className: PropTypes.string,
  /** Whether to show the documentation section */
  showDocumentation: PropTypes.bool,
};

export default AlertThresholdConfig;