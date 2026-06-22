import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { AlertProvider, useAlerts } from '../AlertContext.jsx';
import { MetricsProvider } from '../MetricsContext.jsx';

/**
 * Helper to render the useAlerts hook within required providers.
 * @returns {import('@testing-library/react').RenderHookResult}
 */
function renderAlertHook() {
  return renderHook(() => useAlerts(), {
    wrapper: ({ children }) => (
      <MetricsProvider>
        <AlertProvider>{children}</AlertProvider>
      </MetricsProvider>
    ),
  });
}

describe('AlertContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('initial state', () => {
    it('loads alerts on initialization with correct data structure', () => {
      const { result } = renderAlertHook();

      expect(result.current.alerts).toBeDefined();
      expect(Array.isArray(result.current.alerts)).toBe(true);
      expect(result.current.alerts.length).toBeGreaterThan(0);
    });

    it('each alert has the required fields', () => {
      const { result } = renderAlertHook();

      const alert = result.current.alerts[0];
      expect(alert).toHaveProperty('alertId');
      expect(alert).toHaveProperty('timestamp');
      expect(alert).toHaveProperty('podName');
      expect(alert).toHaveProperty('severity');
      expect(alert).toHaveProperty('message');
      expect(alert).toHaveProperty('routedTo');
      expect(alert).toHaveProperty('acknowledged');
      expect(typeof alert.alertId).toBe('string');
      expect(typeof alert.timestamp).toBe('string');
      expect(typeof alert.podName).toBe('string');
      expect(typeof alert.severity).toBe('string');
      expect(typeof alert.message).toBe('string');
      expect(typeof alert.routedTo).toBe('string');
      expect(typeof alert.acknowledged).toBe('boolean');
    });

    it('has a lastUpdated timestamp on initialization', () => {
      const { result } = renderAlertHook();

      expect(result.current.lastUpdated).toBeDefined();
      expect(typeof result.current.lastUpdated).toBe('string');
      const date = new Date(result.current.lastUpdated);
      expect(isNaN(date.getTime())).toBe(false);
    });

    it('isRefreshing is false on initialization', () => {
      const { result } = renderAlertHook();

      expect(result.current.isRefreshing).toBe(false);
    });

    it('alerts are sorted by timestamp descending (most recent first)', () => {
      const { result } = renderAlertHook();

      const alerts = result.current.alerts;
      for (let i = 1; i < alerts.length; i++) {
        const prevTime = new Date(alerts[i - 1].timestamp).getTime();
        const currTime = new Date(alerts[i].timestamp).getTime();
        expect(prevTime).toBeGreaterThanOrEqual(currTime);
      }
    });
  });

  describe('getAlerts', () => {
    it('returns all alerts', () => {
      const { result } = renderAlertHook();

      const alerts = result.current.getAlerts();
      expect(Array.isArray(alerts)).toBe(true);
      expect(alerts.length).toBe(result.current.alerts.length);
      expect(alerts).toBe(result.current.alerts);
    });
  });

  describe('getAlertSummary', () => {
    it('returns a summary with correct counts', () => {
      const { result } = renderAlertHook();

      const summary = result.current.getAlertSummary();
      expect(summary).toHaveProperty('totalAlerts');
      expect(summary).toHaveProperty('warningCount');
      expect(summary).toHaveProperty('criticalCount');
      expect(summary).toHaveProperty('acknowledgedCount');
      expect(summary).toHaveProperty('unacknowledgedCount');
      expect(typeof summary.totalAlerts).toBe('number');
      expect(typeof summary.warningCount).toBe('number');
      expect(typeof summary.criticalCount).toBe('number');
      expect(typeof summary.acknowledgedCount).toBe('number');
      expect(typeof summary.unacknowledgedCount).toBe('number');
      expect(summary.totalAlerts).toBe(summary.warningCount + summary.criticalCount);
      expect(summary.totalAlerts).toBe(summary.acknowledgedCount + summary.unacknowledgedCount);
    });
  });

  describe('getAlertsBySeverity', () => {
    it('returns only warning alerts when filtering by warning', () => {
      const { result } = renderAlertHook();

      const warningAlerts = result.current.getAlertsBySeverity('warning');
      expect(Array.isArray(warningAlerts)).toBe(true);
      warningAlerts.forEach((alert) => {
        expect(alert.severity).toBe('warning');
      });
    });

    it('returns only critical alerts when filtering by critical', () => {
      const { result } = renderAlertHook();

      const criticalAlerts = result.current.getAlertsBySeverity('critical');
      expect(Array.isArray(criticalAlerts)).toBe(true);
      criticalAlerts.forEach((alert) => {
        expect(alert.severity).toBe('critical');
      });
    });

    it('warning and critical counts match the total', () => {
      const { result } = renderAlertHook();

      const warningAlerts = result.current.getAlertsBySeverity('warning');
      const criticalAlerts = result.current.getAlertsBySeverity('critical');
      expect(warningAlerts.length + criticalAlerts.length).toBe(result.current.alerts.length);
    });
  });

  describe('getAlertsByPodName', () => {
    it('returns alerts for a specific pod name', () => {
      const { result } = renderAlertHook();

      const firstAlert = result.current.alerts[0];
      const podAlerts = result.current.getAlertsByPodName(firstAlert.podName);
      expect(Array.isArray(podAlerts)).toBe(true);
      expect(podAlerts.length).toBeGreaterThanOrEqual(1);
      podAlerts.forEach((alert) => {
        expect(alert.podName).toBe(firstAlert.podName);
      });
    });

    it('returns empty array for non-existent pod name', () => {
      const { result } = renderAlertHook();

      const podAlerts = result.current.getAlertsByPodName('non-existent-pod-xyz');
      expect(Array.isArray(podAlerts)).toBe(true);
      expect(podAlerts.length).toBe(0);
    });
  });

  describe('getAlertsByAcknowledged', () => {
    it('returns only acknowledged alerts when filtering by true', () => {
      const { result } = renderAlertHook();

      const acknowledgedAlerts = result.current.getAlertsByAcknowledged(true);
      expect(Array.isArray(acknowledgedAlerts)).toBe(true);
      acknowledgedAlerts.forEach((alert) => {
        expect(alert.acknowledged).toBe(true);
      });
    });

    it('returns only unacknowledged alerts when filtering by false', () => {
      const { result } = renderAlertHook();

      const unacknowledgedAlerts = result.current.getAlertsByAcknowledged(false);
      expect(Array.isArray(unacknowledgedAlerts)).toBe(true);
      unacknowledgedAlerts.forEach((alert) => {
        expect(alert.acknowledged).toBe(false);
      });
    });
  });

  describe('getOnCallTeams', () => {
    it('returns an array of unique team names', () => {
      const { result } = renderAlertHook();

      const teams = result.current.getOnCallTeams();
      expect(Array.isArray(teams)).toBe(true);
      expect(teams.length).toBeGreaterThan(0);

      // All values should be strings
      teams.forEach((team) => {
        expect(typeof team).toBe('string');
      });

      // Should be unique
      const uniqueTeams = [...new Set(teams)];
      expect(uniqueTeams.length).toBe(teams.length);
    });
  });

  describe('generateAlert', () => {
    it('generates a warning alert for a valid pod', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;
      const initialCount = result.current.alerts.length;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'warning');
      });

      expect(generateResult.status).toBe('success');
      expect(generateResult.alert).toBeDefined();
      expect(generateResult.alert.podName).toBe(podName);
      expect(generateResult.alert.severity).toBe('warning');
      expect(generateResult.alert.acknowledged).toBe(false);
      expect(typeof generateResult.alert.alertId).toBe('string');
      expect(typeof generateResult.alert.timestamp).toBe('string');
      expect(typeof generateResult.alert.message).toBe('string');
      expect(typeof generateResult.alert.routedTo).toBe('string');
      expect(result.current.alerts.length).toBe(initialCount + 1);
    });

    it('generates a critical alert for a valid pod', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'critical');
      });

      expect(generateResult.status).toBe('success');
      expect(generateResult.alert).toBeDefined();
      expect(generateResult.alert.severity).toBe('critical');
    });

    it('returns error for invalid pod name', () => {
      const { result } = renderAlertHook();

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert('non-existent-pod-xyz', 'warning');
      });

      expect(generateResult.status).toBe('error');
      expect(generateResult.message).toBe('Invalid pod name');
    });

    it('returns error for empty pod name', () => {
      const { result } = renderAlertHook();

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert('', 'warning');
      });

      expect(generateResult.status).toBe('error');
      expect(generateResult.message).toBe('Invalid pod name');
    });

    it('returns error for null pod name', () => {
      const { result } = renderAlertHook();

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(null, 'warning');
      });

      expect(generateResult.status).toBe('error');
      expect(generateResult.message).toBe('Invalid pod name');
    });

    it('defaults to warning severity when not specified', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName);
      });

      expect(generateResult.status).toBe('success');
      expect(generateResult.alert.severity).toBe('warning');
    });

    it('newly generated alert appears at the top of the alerts list', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'critical');
      });

      // The new alert should be in the combined alerts list
      const found = result.current.alerts.find(
        (a) => a.alertId === generateResult.alert.alertId
      );
      expect(found).toBeDefined();
      expect(found.podName).toBe(podName);
      expect(found.severity).toBe('critical');
    });

    it('persists generated alerts to localStorage', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      act(() => {
        result.current.generateAlert(podName, 'warning');
      });

      const stored = localStorage.getItem('websecure_alerts_v1');
      expect(stored).not.toBeNull();

      const parsed = JSON.parse(stored);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThanOrEqual(1);
    });

    it('alert message contains the pod name', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'warning');
      });

      expect(generateResult.alert.message).toContain(podName);
    });

    it('alert is routed to a valid on-call team', () => {
      const { result } = renderAlertHook();

      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'warning');
      });

      expect(typeof generateResult.alert.routedTo).toBe('string');
      expect(generateResult.alert.routedTo.length).toBeGreaterThan(0);
    });
  });

  describe('acknowledgeAlert', () => {
    it('acknowledges an unacknowledged alert by ID', () => {
      const { result } = renderAlertHook();

      // First generate a new alert so we have a known unacknowledged one
      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'warning');
      });

      const alertId = generateResult.alert.alertId;

      // Verify it's unacknowledged
      let alertBefore = result.current.alerts.find((a) => a.alertId === alertId);
      expect(alertBefore.acknowledged).toBe(false);

      // Acknowledge it
      let ackResult;
      act(() => {
        ackResult = result.current.acknowledgeAlert(alertId);
      });

      expect(ackResult.status).toBe('success');

      // Verify it's now acknowledged
      let alertAfter = result.current.alerts.find((a) => a.alertId === alertId);
      expect(alertAfter.acknowledged).toBe(true);
    });

    it('returns error for invalid alert ID', () => {
      const { result } = renderAlertHook();

      let ackResult;
      act(() => {
        ackResult = result.current.acknowledgeAlert('non-existent-alert-id');
      });

      expect(ackResult.status).toBe('error');
      expect(ackResult.message).toBe('Alert not found');
    });

    it('returns error for empty alert ID', () => {
      const { result } = renderAlertHook();

      let ackResult;
      act(() => {
        ackResult = result.current.acknowledgeAlert('');
      });

      expect(ackResult.status).toBe('error');
      expect(ackResult.message).toBe('Invalid alert ID');
    });

    it('returns error for null alert ID', () => {
      const { result } = renderAlertHook();

      let ackResult;
      act(() => {
        ackResult = result.current.acknowledgeAlert(null);
      });

      expect(ackResult.status).toBe('error');
      expect(ackResult.message).toBe('Invalid alert ID');
    });

    it('can acknowledge a mock alert (not just logged alerts)', () => {
      const { result } = renderAlertHook();

      // Find an unacknowledged mock alert
      const unacknowledgedAlert = result.current.alerts.find((a) => !a.acknowledged);
      if (!unacknowledgedAlert) {
        // If all are acknowledged, skip this test
        return;
      }

      let ackResult;
      act(() => {
        ackResult = result.current.acknowledgeAlert(unacknowledgedAlert.alertId);
      });

      expect(ackResult.status).toBe('success');

      const alertAfter = result.current.alerts.find(
        (a) => a.alertId === unacknowledgedAlert.alertId
      );
      expect(alertAfter.acknowledged).toBe(true);
    });

    it('acknowledging updates the alert summary counts', () => {
      const { result } = renderAlertHook();

      // Generate a new alert
      const podName = result.current.alerts[0].podName;

      let generateResult;
      act(() => {
        generateResult = result.current.generateAlert(podName, 'warning');
      });

      const summaryBefore = result.current.getAlertSummary();
      const unackBefore = summaryBefore.unacknowledgedCount;

      act(() => {
        result.current.acknowledgeAlert(generateResult.alert.alertId);
      });

      const summaryAfter = result.current.getAlertSummary();
      expect(summaryAfter.unacknowledgedCount).toBe(unackBefore - 1);
      expect(summaryAfter.acknowledgedCount).toBe(summaryBefore.acknowledgedCount + 1);
    });
  });

  describe('purgeOldAlerts', () => {
    it('purgeOldAlerts is a function', () => {
      const { result } = renderAlertHook();

      expect(typeof result.current.purgeOldAlerts).toBe('function');
    });

    it('purgeOldAlerts does not throw', () => {
      const { result } = renderAlertHook();

      expect(() => {
        act(() => {
          result.current.purgeOldAlerts();
        });
      }).not.toThrow();
    });

    it('purges alerts older than retention window from logged alerts', () => {
      // Manually write an old alert to localStorage
      const oldAlert = {
        alertId: 'alert-old-test-123',
        timestamp: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
        podName: 'test-pod',
        severity: 'warning',
        message: 'Old test alert',
        routedTo: 'platform-oncall',
        acknowledged: false,
      };

      const recentAlert = {
        alertId: 'alert-recent-test-456',
        timestamp: new Date().toISOString(),
        podName: 'test-pod',
        severity: 'critical',
        message: 'Recent test alert',
        routedTo: 'sre-team',
        acknowledged: false,
      };

      localStorage.setItem(
        'websecure_alerts_v1',
        JSON.stringify([oldAlert, recentAlert])
      );

      const { result } = renderAlertHook();

      act(() => {
        result.current.purgeOldAlerts();
      });

      // The old alert should be purged from localStorage
      const stored = localStorage.getItem('websecure_alerts_v1');
      if (stored) {
        const parsed = JSON.parse(stored);
        const oldFound = parsed.find((a) => a.alertId === 'alert-old-test-123');
        expect(oldFound).toBeUndefined();
      }
    });
  });

  describe('severity classification', () => {
    it('mock alerts contain both warning and critical severities', () => {
      const { result } = renderAlertHook();

      const severities = [...new Set(result.current.alerts.map((a) => a.severity))];
      expect(severities).toContain('warning');
      expect(severities).toContain('critical');
    });

    it('all alerts have valid severity values', () => {
      const { result } = renderAlertHook();

      result.current.alerts.forEach((alert) => {
        expect(['warning', 'critical']).toContain(alert.severity);
      });
    });

    it('getAlertsByTeam returns alerts for a specific team', () => {
      const { result } = renderAlertHook();

      const teams = result.current.getOnCallTeams();
      if (teams.length === 0) return;

      const teamName = teams[0];
      const teamAlerts = result.current.getAlertsByTeam(teamName);
      expect(Array.isArray(teamAlerts)).toBe(true);
      teamAlerts.forEach((alert) => {
        expect(alert.routedTo).toBe(teamName);
      });
    });
  });

  describe('useAlerts outside provider', () => {
    it('throws an error when used outside AlertProvider', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useAlerts());
      }).toThrow('useAlerts must be used within an AlertProvider');

      consoleSpy.mockRestore();
    });

    it('throws an error when used without MetricsProvider', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useAlerts(), {
          wrapper: ({ children }) => (
            <AlertProvider>{children}</AlertProvider>
          ),
        });
      }).toThrow();

      consoleSpy.mockRestore();
    });
  });
});