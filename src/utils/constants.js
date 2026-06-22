/**
 * Application-wide constants and configuration values
 * for the WebSecure K8s Memory Dashboard.
 */

/** @type {number} Refresh interval in milliseconds for polling data */
export const REFRESH_INTERVAL_MS = Number(
  import.meta.env.VITE_REFRESH_INTERVAL_MS ?? 60000
);

/** @type {number} Number of days to retain historical data */
export const RETENTION_DAYS = Number(
  import.meta.env.VITE_RETENTION_DAYS ?? 30
);

/** @type {number} Number of mock pods to generate */
export const MOCK_POD_COUNT = Number(
  import.meta.env.VITE_MOCK_POD_COUNT ?? 12
);

/**
 * Alert thresholds for memory usage (percentage)
 * @type {{ warning: number, critical: number }}
 */
export const ALERT_THRESHOLDS = {
  warning: 75,
  critical: 90,
};

/**
 * Autoscaling thresholds for memory usage (percentage)
 * @type {{ scaleUp: number, scaleDown: number, cooldownMs: number }}
 */
export const AUTOSCALING_THRESHOLDS = {
  scaleUp: 80,
  scaleDown: 40,
  cooldownMs: 300000,
};

/**
 * Mock users for simulated login
 * @type {Array<{ id: string, username: string, role: string, avatar: string }>}
 */
export const MOCK_USERS = [
  { id: 'user-1', username: 'admin', role: 'admin', avatar: 'https://ui-avatars.com/api/?name=Admin&background=4c6ef5&color=fff' },
  { id: 'user-2', username: 'operator', role: 'operator', avatar: 'https://ui-avatars.com/api/?name=Operator&background=40c057&color=fff' },
  { id: 'user-3', username: 'viewer', role: 'viewer', avatar: 'https://ui-avatars.com/api/?name=Viewer&background=fab005&color=fff' },
];

/**
 * Keys used for localStorage persistence
 * @type {Record<string, string>}
 */
export const LOCAL_STORAGE_KEYS = {
  authUser: 'ws_auth_user',
  theme: 'ws_theme',
  alertSettings: 'ws_alert_settings',
  dashboardLayout: 'ws_dashboard_layout',
  retentionDays: 'ws_retention_days',
};

/**
 * Status color mappings using Tailwind color classes
 * @type {Record<string, { bg: string, text: string, border: string, dot: string }>}
 */
export const STATUS_COLORS = {
  healthy: {
    bg: 'bg-success-50',
    text: 'text-success-700',
    border: 'border-success-300',
    dot: 'bg-success-500',
  },
  warning: {
    bg: 'bg-warning-50',
    text: 'text-warning-700',
    border: 'border-warning-300',
    dot: 'bg-warning-500',
  },
  critical: {
    bg: 'bg-critical-50',
    text: 'text-critical-700',
    border: 'border-critical-300',
    dot: 'bg-critical-500',
  },
  unknown: {
    bg: 'bg-gray-50',
    text: 'text-gray-700',
    border: 'border-gray-300',
    dot: 'bg-gray-500',
  },
};

/**
 * Severity levels ordered from lowest to highest
 * @type {Array<{ key: string, label: string, priority: number }>}
 */
export const SEVERITY_LEVELS = [
  { key: 'info', label: 'Info', priority: 0 },
  { key: 'low', label: 'Low', priority: 1 },
  { key: 'warning', label: 'Warning', priority: 2 },
  { key: 'high', label: 'High', priority: 3 },
  { key: 'critical', label: 'Critical', priority: 4 },
];

/**
 * Application page routes
 * @type {Record<string, string>}
 */
export const PAGE_ROUTES = {
  home: '/',
  dashboard: '/dashboard',
  podDetail: '/pods/:podId',
  alerts: '/alerts',
  settings: '/settings',
  login: '/login',
};