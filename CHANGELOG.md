# Changelog

All notable changes to the **WebSecure K8s Memory Dashboard** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-06-01

### Added

#### Authentication
- Simulated login system with username/password authentication against mock user accounts.
- Three demo roles: **admin**, **operator**, and **viewer** (credentials match the username).
- Session persistence to `localStorage` with automatic expiration after 1 hour.
- `RequireAuth` route guard that redirects unauthenticated users to `/login`.
- Simulated Access Control banner displayed on all authenticated pages.

#### Dashboard Overview
- Overview page with summary metric cards: total pods, average memory utilization, active alerts, and scaling events.
- Secondary metric cards: total memory usage, total memory limit, estimated savings, and recommendation count.
- Pod Health Summary section with healthy, warning, and critical pod counts.
- Quick navigation links to all major dashboard sections.
- Recent Alerts and Recent Scaling Events panels with live data.

#### Pod Memory Monitoring
- Pod metrics table displaying all pods with columns: Pod Name, Container, Memory Usage (MB), Request (MB), Limit (MB), Utilization %, and Status Badge.
- Sortable, searchable, and filterable table with pagination via the reusable `DataTable` component.
- Pod detail panel with expandable container-level metrics, memory gauge chart, and historical usage chart.
- `MemoryUsageChart` (line/area chart) for time-series memory trends with warning and critical threshold reference lines.
- `PodMemoryBarChart` for comparing memory usage vs. requests vs. limits across all pods.
- `MemoryGaugeChart` (radial bar chart) for single-pod utilization visualization.
- Chart mode toggle between absolute MB values and percentage view.
- Brush zoom control on time-series charts for data exploration.

#### Right-Sizing Recommendations
- Recommendation cards displaying current vs. recommended memory request and limit values.
- Savings percentage badge with color-coded indicators (green for savings, red for increase needed).
- Rationale text explaining each recommendation.
- Simulated load test results with pass/fail indicators per scenario.
- Summary statistics: total pods analyzed, estimated savings, current total request, and recommended total request.
- Filter by pod name and severity; sort by savings percentage, pod name, or severity.
- Simulated "Apply Recommendation" button with success feedback.
- Comparison bar charts: current request vs. recommended request, current limit vs. recommended limit.

#### Autoscaling Configuration
- HPA (Horizontal Pod Autoscaler) configuration panel with editable fields: target memory utilization, min/max replicas, scale-up/down policies, and stabilization window.
- VPA (Vertical Pod Autoscaler) configuration viewer with editable update mode, min/max allowed memory, and read-only recommendation values (target, lower bound, upper bound, uncapped target).
- Tab navigation between HPA and VPA configurations with search filtering.
- Scaling Simulator for triggering simulated autoscaling events by selecting a pod and adjusting memory load.
- "Simulate Spike" button for quick high-load simulation.
- Predicted scaling action indicator based on current load slider position.
- Recent simulation events table within the simulator.
- Autoscaling event log table with columns: timestamp, pod name, config type, action, trigger, previous/new values, memory utilization, and status.
- Date range filtering and dropdown filters for action, config type, and status.

#### Alerting
- Alert threshold configuration panel with adjustable warning and critical threshold sliders.
- Threshold visualization bar showing healthy, warning, and critical zones.
- On-call team routing configuration for warning and critical alert severities.
- Alerts table with columns: timestamp, pod name, severity, message, routed-to team, and acknowledged status.
- Acknowledge button for unacknowledged alerts.
- Alert summary cards: total alerts, warning count, critical count, and unacknowledged count.
- Date range filtering and dropdown filters for severity, team, and acknowledgement status.
- Automatic alert generation based on pod memory threshold breaches (low probability to avoid flooding).

#### Unified Event Log
- Combined chronological log of alert events and autoscaling events.
- Type filter tabs: All Events, Alerts only, Autoscaling only.
- Date range filter with preset buttons (Last 24h, 7 days, 30 days).
- Export-to-CSV button generating a downloadable CSV file from the filtered view.
- Summary metric cards: total events, alert events, autoscaling events, and filtered view count.

#### Data Retention Policy
- Retention policy panel displaying the configured retention window (30 days), auto-purge interval, and last purge timestamp.
- Retained data types documentation: pod metrics, alerts, autoscaling events, and recommendations.
- Manual purge actions: Purge All, Purge Alerts Only, Purge Events Only.
- Storage details showing `localStorage` keys and item counts.
- Historical data browser with date range filtering and unified table of alerts and autoscaling events.
- Retained data volume cards showing pod metrics, alerts, and autoscaling event counts.
- Automatic periodic purge of data older than the retention window.

#### Layout & Navigation
- Sidebar navigation with links to all dashboard sections: Overview, Memory Monitoring, Recommendations, Autoscaling, Alerts, Event Log, and Retention Policy.
- Active route highlighting in the sidebar.
- Header with application title, last refresh timestamp, manual refresh button, and user session info.
- Simulation banner (dismissible) indicating all data is mock/demo only.
- Responsive layout with sidebar and scrollable main content area.

#### Reusable Components
- `DataTable` — sortable, searchable, paginated table with dropdown filters and row click support.
- `DateRangeFilter` — date range picker with start/end inputs and preset buttons, plus `filterByDateRange` utility.
- `MetricCard` — card displaying a metric value with label, unit, trend indicator, and optional threshold bar.
- `StatusBadge` — color-coded badge based on severity string or memory usage percentage.
- `SimulationBanner` — dismissible banner with `localStorage` persistence for dismiss state.

#### Mock Data Fixtures
- `mockPods` — 12+ simulated Kubernetes pods with randomized container memory metrics, statuses (Running, Pending, CrashLoopBackOff, OOMKilled), and restart counts.
- `generateTimeSeriesData` — historical time-series memory data generator for trend charts with configurable days, points per day, and simulated spikes.
- `mockAlerts` — warning, critical, and OOM kill alerts spanning the retention window with randomized timestamps, message templates, on-call team routing, and acknowledgement states.
- `mockRecommendations` — right-sizing recommendations for all pods with current/recommended values, rationale templates, savings percentages, severity levels, and simulated load test results.
- `mockHPAConfigs` / `mockVPAConfigs` — HPA and VPA autoscaler configurations for all pods.
- `mockAutoscalingEvents` — scale-up, scale-down, and recommendation-update events with randomized triggers and statuses.

#### Context Providers
- `SimulatedLoginProvider` (AuthContext) — simulated authentication with login, logout, session persistence, and auto-expiration.
- `MetricsProvider` (MetricsContext) — pod metrics state with random variance on refresh and auto-refresh interval.
- `RecommendationProvider` (RecommendationContext) — dynamic recommendation recomputation based on current pod metrics.
- `AutoscalingProvider` (AutoscalingContext) — HPA/VPA config state, event simulation, event logging, and `localStorage` persistence.
- `AlertProvider` (AlertContext) — alert generation, acknowledgement, threshold monitoring, and `localStorage` persistence.
- `RetentionProvider` (RetentionContext) — data retention purge functions for alerts and autoscaling events with periodic auto-purge.

#### Utilities
- `formatBytes` — human-readable byte formatting.
- `formatTimestamp` — date-fns based timestamp formatting.
- `calculatePercentage` — percentage calculation with clamping.
- `generateId` — unique identifier generation with configurable prefix.
- `clamp` — numeric value clamping.
- `isWithinRetentionWindow` — retention window date check.
- `getStatusColor` — threshold-based color class resolution.
- `debounce` — function debouncing with cancel support.

#### Configuration
- Tailwind CSS with custom color palette: `brand`, `warning`, `critical`, and `success` color scales.
- Vite development server on port 3000.
- Environment variable support via `.env` for app title, refresh interval, mock pod count, and retention days.
- Vercel deployment configuration with SPA rewrites.
- Vitest test configuration with jsdom environment and `@testing-library/jest-dom` setup.

#### Testing
- `AuthContext.test.jsx` — tests for login, logout, session persistence, expiration, and error handling.
- `MetricsContext.test.jsx` — tests for initial state, refresh variance, auto-refresh interval, and value bounds.
- `AlertContext.test.jsx` — tests for alert generation, acknowledgement, filtering, purging, and summary.
- `LoginPage.test.jsx` — tests for form rendering, successful login, invalid credentials, and form validation.
- `OverviewPage.test.jsx` — tests for metric card rendering, summary data, navigation links, chart containers, and recent activity sections.