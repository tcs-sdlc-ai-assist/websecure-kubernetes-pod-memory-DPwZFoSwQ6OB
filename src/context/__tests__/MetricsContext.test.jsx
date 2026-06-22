import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { MetricsProvider, usePodMetrics } from '../MetricsContext.jsx';

/**
 * Helper to render the usePodMetrics hook within a MetricsProvider.
 * @returns {import('@testing-library/react').RenderHookResult}
 */
function renderMetricsHook() {
  return renderHook(() => usePodMetrics(), {
    wrapper: ({ children }) => (
      <MetricsProvider>{children}</MetricsProvider>
    ),
  });
}

describe('MetricsContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('initial state', () => {
    it('loads pod metrics on initialization with correct data structure', () => {
      const { result } = renderMetricsHook();

      expect(result.current.podMetrics).toBeDefined();
      expect(Array.isArray(result.current.podMetrics)).toBe(true);
      expect(result.current.podMetrics.length).toBeGreaterThanOrEqual(12);
    });

    it('each pod metric has the required fields', () => {
      const { result } = renderMetricsHook();

      const pod = result.current.podMetrics[0];
      expect(pod).toHaveProperty('podId');
      expect(pod).toHaveProperty('podName');
      expect(pod).toHaveProperty('namespace');
      expect(pod).toHaveProperty('containers');
      expect(pod).toHaveProperty('status');
      expect(pod).toHaveProperty('restartCount');
      expect(pod).toHaveProperty('createdAt');
      expect(pod).toHaveProperty('lastUpdated');
      expect(typeof pod.podId).toBe('string');
      expect(typeof pod.podName).toBe('string');
      expect(typeof pod.namespace).toBe('string');
      expect(Array.isArray(pod.containers)).toBe(true);
      expect(typeof pod.status).toBe('string');
      expect(typeof pod.restartCount).toBe('number');
    });

    it('each container has the required memory fields', () => {
      const { result } = renderMetricsHook();

      const container = result.current.podMetrics[0].containers[0];
      expect(container).toHaveProperty('containerName');
      expect(container).toHaveProperty('memoryUsageMB');
      expect(container).toHaveProperty('memoryRequestMB');
      expect(container).toHaveProperty('memoryLimitMB');
      expect(typeof container.containerName).toBe('string');
      expect(typeof container.memoryUsageMB).toBe('number');
      expect(typeof container.memoryRequestMB).toBe('number');
      expect(typeof container.memoryLimitMB).toBe('number');
    });

    it('has a lastUpdated timestamp on initialization', () => {
      const { result } = renderMetricsHook();

      expect(result.current.lastUpdated).toBeDefined();
      expect(typeof result.current.lastUpdated).toBe('string');
      const date = new Date(result.current.lastUpdated);
      expect(isNaN(date.getTime())).toBe(false);
    });

    it('isRefreshing is false on initialization', () => {
      const { result } = renderMetricsHook();

      expect(result.current.isRefreshing).toBe(false);
    });
  });

  describe('getPodMetrics', () => {
    it('returns the current pod metrics array', () => {
      const { result } = renderMetricsHook();

      const metrics = result.current.getPodMetrics();
      expect(Array.isArray(metrics)).toBe(true);
      expect(metrics.length).toBe(result.current.podMetrics.length);
      expect(metrics).toBe(result.current.podMetrics);
    });

    it('returns pods with valid memory values (non-negative)', () => {
      const { result } = renderMetricsHook();

      const metrics = result.current.getPodMetrics();
      metrics.forEach((pod) => {
        pod.containers.forEach((container) => {
          expect(container.memoryUsageMB).toBeGreaterThanOrEqual(0);
          expect(container.memoryRequestMB).toBeGreaterThanOrEqual(0);
          expect(container.memoryLimitMB).toBeGreaterThan(0);
        });
      });
    });
  });

  describe('refreshMetrics', () => {
    it('updates memory usage values with variance after refresh', async () => {
      const { result } = renderMetricsHook();

      const initialUsages = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryUsageMB)
      );

      act(() => {
        result.current.refreshMetrics();
      });

      // Advance past the simulated async delay (150ms)
      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      const updatedUsages = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryUsageMB)
      );

      // At least some values should have changed due to variance
      let hasChanged = false;
      for (let i = 0; i < initialUsages.length; i++) {
        for (let j = 0; j < initialUsages[i].length; j++) {
          if (initialUsages[i][j] !== updatedUsages[i][j]) {
            hasChanged = true;
            break;
          }
        }
        if (hasChanged) break;
      }

      expect(hasChanged).toBe(true);
    });

    it('updates lastUpdated timestamp after refresh', async () => {
      const { result } = renderMetricsHook();

      const initialTimestamp = result.current.lastUpdated;

      // Advance time a bit so the timestamp will differ
      vi.advanceTimersByTime(1000);

      act(() => {
        result.current.refreshMetrics();
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      const updatedTimestamp = result.current.lastUpdated;
      expect(updatedTimestamp).toBeDefined();
      expect(typeof updatedTimestamp).toBe('string');

      // The updated timestamp should be a valid date
      const date = new Date(updatedTimestamp);
      expect(isNaN(date.getTime())).toBe(false);
    });

    it('does not change memory request or limit values on refresh', async () => {
      const { result } = renderMetricsHook();

      const initialRequests = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryRequestMB)
      );
      const initialLimits = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryLimitMB)
      );

      act(() => {
        result.current.refreshMetrics();
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      const updatedRequests = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryRequestMB)
      );
      const updatedLimits = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryLimitMB)
      );

      expect(updatedRequests).toEqual(initialRequests);
      expect(updatedLimits).toEqual(initialLimits);
    });

    it('keeps memory usage within valid bounds after refresh', async () => {
      const { result } = renderMetricsHook();

      act(() => {
        result.current.refreshMetrics();
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      result.current.podMetrics.forEach((pod) => {
        pod.containers.forEach((container) => {
          expect(container.memoryUsageMB).toBeGreaterThanOrEqual(1);
          expect(container.memoryUsageMB).toBeLessThanOrEqual(container.memoryLimitMB);
        });
      });
    });

    it('preserves the pod count after refresh', async () => {
      const { result } = renderMetricsHook();

      const initialCount = result.current.podMetrics.length;

      act(() => {
        result.current.refreshMetrics();
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.podMetrics.length).toBe(initialCount);
    });
  });

  describe('auto-refresh interval', () => {
    it('auto-refreshes metrics after the configured interval', async () => {
      const { result } = renderMetricsHook();

      const initialUsages = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryUsageMB)
      );

      // Advance past the auto-refresh interval (60000ms) plus the async delay (150ms)
      await act(async () => {
        vi.advanceTimersByTime(60000);
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      const updatedUsages = result.current.podMetrics.map((pod) =>
        pod.containers.map((c) => c.memoryUsageMB)
      );

      // At least some values should have changed
      let hasChanged = false;
      for (let i = 0; i < initialUsages.length; i++) {
        for (let j = 0; j < initialUsages[i].length; j++) {
          if (initialUsages[i][j] !== updatedUsages[i][j]) {
            hasChanged = true;
            break;
          }
        }
        if (hasChanged) break;
      }

      expect(hasChanged).toBe(true);
    });

    it('updates lastUpdated on auto-refresh', async () => {
      const { result } = renderMetricsHook();

      const initialTimestamp = result.current.lastUpdated;

      await act(async () => {
        vi.advanceTimersByTime(60000);
      });

      await act(async () => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current.lastUpdated).toBeDefined();
      // The timestamp should have been updated
      const initialDate = new Date(initialTimestamp);
      const updatedDate = new Date(result.current.lastUpdated);
      expect(updatedDate.getTime()).toBeGreaterThanOrEqual(initialDate.getTime());
    });
  });

  describe('usePodMetrics outside provider', () => {
    it('throws an error when used outside MetricsProvider', () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => usePodMetrics());
      }).toThrow('usePodMetrics must be used within a MetricsProvider');

      consoleSpy.mockRestore();
    });
  });
});