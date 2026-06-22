# WebSecure K8s Memory Dashboard

A comprehensive Kubernetes pod memory monitoring dashboard built with React, Vite, and Tailwind CSS. All data is simulated using mock fixtures — no backend or Kubernetes cluster required.

## Features

### Authentication
- Simulated login system with three demo roles: **admin**, **operator**, and **viewer**
- Session persistence to `localStorage` with automatic expiration after 1 hour
- Route guard (`RequireAuth`) redirecting unauthenticated users to `/login`

### Dashboard Overview
- Summary metric cards: total pods, average memory utilization, active alerts, scaling events
- Secondary metrics: total memory usage/limit, estimated savings, recommendation count
- Pod health summary with healthy, warning, and critical pod counts
- Quick navigation links to all major sections
- Recent alerts and scaling events panels

### Pod Memory Monitoring
- Pod metrics table with sortable, searchable, and filterable columns
- Pod detail panel with container-level metrics, memory gauge chart, and historical usage chart
- `MemoryUsageChart` (line/area) for time-series memory trends with threshold reference lines
- `PodMemoryBarChart` for comparing usage vs. requests vs. limits across pods
- `MemoryGaugeChart` (radial bar) for single-pod utilization visualization
- Chart mode toggle between absolute MB values and percentage view
- Brush zoom control on time-series charts

### Right-Sizing Recommendations
- Recommendation cards with current vs. recommended memory request/limit values
- Savings percentage badges with color-coded indicators
- Rationale text and simulated load test results with pass/fail indicators
- Filter by pod name and severity; sort by savings, pod name, or severity
- Simulated "Apply Recommendation" button with success feedback
- Comparison bar charts: current vs. recommended request and limit

### Autoscaling Configuration
- HPA configuration panel with editable target utilization, min/max replicas, scale-up/down policies
- VPA configuration viewer with editable update mode, min/max allowed memory, and read-only recommendations
- Tab navigation between HPA and VPA with search filtering
- Scaling simulator for triggering simulated autoscaling events
- "Simulate Spike" button for quick high-load simulation
- Autoscaling event log table with date range and dropdown filters

### Alerting
- Alert threshold configuration with adjustable warning/critical sliders
- Threshold visualization bar showing healthy, warning, and critical zones
- On-call team routing configuration per severity level
- Alerts table with acknowledge button, date range filtering, and dropdown filters
- Alert summary cards: total, warning, critical, and unacknowledged counts

### Unified Event Log
- Combined chronological log of alert and autoscaling events
- Type filter tabs: All Events, Alerts only, Autoscaling only
- Date range filter with preset buttons (Last 24h, 7 days, 30 days)
- Export-to-CSV button generating a downloadable CSV file

### Data Retention Policy
- Retention policy panel with configured retention window (30 days), auto-purge interval, and last purge timestamp
- Manual purge actions: Purge All, Purge Alerts Only, Purge Events Only
- Storage details showing `localStorage` keys and item counts
- Historical data browser with date range filtering

## Tech Stack

| Technology | Purpose |
|---|---|
| [React 18](https://react.dev/) | UI framework |
| [Vite 5](https://vitejs.dev/) | Build tool and dev server |
| [Tailwind CSS 3](https://tailwindcss.com/) | Utility-first CSS framework |
| [Recharts 2](https://recharts.org/) | Charting library (line, bar, radial bar) |
| [React Router 6](https://reactrouter.com/) | Client-side routing |
| [date-fns 3](https://date-fns.org/) | Date utility library |
| [prop-types](https://www.npmjs.com/package/prop-types) | Runtime prop validation |
| [Vitest](https://vitest.dev/) | Unit testing framework |
| [@testing-library/react](https://testing-library.com/docs/react-testing-library/intro/) | React component testing |

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18.x
- npm >= 9.x (or yarn / pnpm)

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd websecure-k8s-memory-dashboard
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables (optional)

Copy the example environment file and adjust values as needed:

```bash
cp .env.example .env
```

Available environment variables:

| Variable | Default | Description |
|---|---|---|
| `VITE_APP_TITLE` | `WebSecure K8s Memory Dashboard` | Application title |
| `VITE_REFRESH_INTERVAL_MS` | `60000` | Auto-refresh interval in milliseconds |
| `VITE_MOCK_POD_COUNT` | `12` | Number of mock pods to generate |
| `VITE_RETENTION_DAYS` | `30` | Data retention window in days |

### 4. Start the development server

```bash
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

### 5. Login with demo credentials

| Username | Password | Role |
|---|---|---|
| `admin` | `admin` | Admin |
| `operator` | `operator` | Operator |
| `viewer` | `viewer` | Viewer |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server on port 3000 |
| `npm run build` | Build the production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run all tests once with Vitest |
| `npm run test:watch` | Run tests in watch mode |

## Project Structure

```
websecure-k8s-memory-dashboard/
├── index.html                          # HTML entry point
├── package.json                        # Dependencies and scripts
├── vite.config.js                      # Vite configuration
├── vitest.config.js                    # Vitest test configuration
├── tailwind.config.js                  # Tailwind CSS configuration with custom colors
├── postcss.config.js                   # PostCSS configuration
├── vercel.json                         # Vercel deployment configuration
├── .env.example                        # Environment variable template
├── src/
│   ├── main.jsx                        # Application entry point
│   ├── App.jsx                         # Root component with provider composition
│   ├── router.jsx                      # React Router route definitions
│   ├── index.css                       # Tailwind CSS imports and base styles
│   ├── components/
│   │   ├── alerts/
│   │   │   ├── AlertThresholdConfig.jsx    # Alert threshold configuration panel
│   │   │   └── AlertsTable.jsx             # Alerts data table with filters
│   │   ├── auth/
│   │   │   └── RequireAuth.jsx             # Authentication route guard
│   │   ├── autoscaling/
│   │   │   ├── AutoscalingConfigPanel.jsx  # HPA/VPA configuration panel
│   │   │   ├── AutoscalingEventLog.jsx     # Autoscaling event history table
│   │   │   └── ScalingSimulator.jsx        # Interactive scaling simulator
│   │   ├── charts/
│   │   │   ├── MemoryGaugeChart.jsx        # Radial bar gauge chart
│   │   │   ├── MemoryUsageChart.jsx        # Time-series line/area chart
│   │   │   └── PodMemoryBarChart.jsx       # Grouped/stacked bar chart
│   │   ├── common/
│   │   │   ├── DataTable.jsx               # Reusable sortable/paginated table
│   │   │   ├── DateRangeFilter.jsx         # Date range picker with presets
│   │   │   ├── MetricCard.jsx              # Metric display card
│   │   │   ├── SimulationBanner.jsx        # Dismissible simulation mode banner
│   │   │   └── StatusBadge.jsx             # Color-coded status badge
│   │   ├── layout/
│   │   │   ├── DashboardLayout.jsx         # Main layout with sidebar and header
│   │   │   ├── Header.jsx                  # Dashboard header
│   │   │   └── Sidebar.jsx                 # Navigation sidebar
│   │   ├── monitoring/
│   │   │   ├── PodDetailPanel.jsx          # Expandable pod detail view
│   │   │   └── PodMetricsTable.jsx         # Pod metrics data table
│   │   ├── recommendations/
│   │   │   ├── RecommendationCard.jsx      # Single recommendation card
│   │   │   └── RecommendationList.jsx      # Filterable recommendation list
│   │   └── retention/
│   │       └── RetentionPolicyPanel.jsx    # Retention policy management panel
│   ├── context/
│   │   ├── AuthContext.jsx                 # Simulated authentication provider
│   │   ├── MetricsContext.jsx              # Pod metrics state provider
│   │   ├── RecommendationContext.jsx       # Recommendations state provider
│   │   ├── AutoscalingContext.jsx          # Autoscaling state provider
│   │   ├── AlertContext.jsx                # Alert state provider
│   │   ├── RetentionContext.jsx            # Data retention provider
│   │   └── __tests__/
│   │       ├── AuthContext.test.jsx        # Auth context tests
│   │       ├── MetricsContext.test.jsx     # Metrics context tests
│   │       └── AlertContext.test.jsx       # Alert context tests
│   ├── data/
│   │   ├── mockPods.js                     # Mock pod data and time-series generator
│   │   ├── mockAlerts.js                   # Mock alert data generator
│   │   ├── mockAutoscalingConfig.js        # Mock HPA/VPA configs and events
│   │   └── mockRecommendations.js          # Mock right-sizing recommendations
│   ├── pages/
│   │   ├── LoginPage.jsx                   # Login page
│   │   ├── OverviewPage.jsx                # Dashboard overview page
│   │   ├── MonitoringPage.jsx              # Memory monitoring page
│   │   ├── RecommendationsPage.jsx         # Recommendations page
│   │   ├── AutoscalingPage.jsx             # Autoscaling configuration page
│   │   ├── AlertsPage.jsx                  # Alerts management page
│   │   ├── EventLogPage.jsx                # Unified event log page
│   │   ├── RetentionPage.jsx               # Retention policy page
│   │   └── __tests__/
│   │       ├── LoginPage.test.jsx          # Login page tests
│   │       └── OverviewPage.test.jsx       # Overview page tests
│   ├── utils/
│   │   ├── constants.js                    # Application-wide constants
│   │   └── helpers.js                      # Utility functions
│   └── test/
│       └── setup.js                        # Vitest test setup with localStorage mock
```

## Context Providers

The application uses React Context for state management. Providers are composed in `App.jsx` in the following order (outermost → innermost):

1. **SimulatedLoginProvider** — Authentication state, login/logout, session persistence
2. **MetricsProvider** — Pod metrics with random variance on refresh and auto-refresh interval
3. **RecommendationProvider** — Dynamic recommendation recomputation based on current metrics
4. **AutoscalingProvider** — HPA/VPA config state, event simulation, event logging
5. **AlertProvider** — Alert generation, acknowledgement, threshold monitoring
6. **RetentionProvider** — Data retention purge functions with periodic auto-purge

## Mock Data

All data in the dashboard is generated from mock fixtures. No backend or Kubernetes cluster is required.

- **`mockPods`** — 12+ simulated pods with randomized container memory metrics, statuses (`Running`, `Pending`, `CrashLoopBackOff`, `OOMKilled`), and restart counts
- **`generateTimeSeriesData`** — Historical time-series memory data generator with configurable days, points per day, and simulated spikes
- **`mockAlerts`** — Warning, critical, and OOM kill alerts spanning the retention window with randomized timestamps and on-call team routing
- **`mockRecommendations`** — Right-sizing recommendations for all pods with current/recommended values, rationale templates, savings percentages, and simulated load test results
- **`mockHPAConfigs` / `mockVPAConfigs`** — HPA and VPA autoscaler configurations for all pods
- **`mockAutoscalingEvents`** — Scale-up, scale-down, and recommendation-update events with randomized triggers and statuses

## Custom Tailwind Colors

The project extends Tailwind CSS with custom color scales defined in `tailwind.config.js`:

- **`brand`** — Primary brand colors (indigo/blue tones)
- **`warning`** — Warning state colors (yellow/amber tones)
- **`critical`** — Critical/error state colors (red tones)
- **`success`** — Success/healthy state colors (green tones)

## Deployment

### Vercel

The project includes a `vercel.json` configuration for SPA routing. To deploy:

1. Push the repository to GitHub, GitLab, or Bitbucket
2. Import the project in [Vercel](https://vercel.com/)
3. Vercel will auto-detect the Vite framework and configure the build
4. Set any required environment variables in the Vercel dashboard
5. Deploy

The `vercel.json` rewrites all non-asset routes to `index.html` for client-side routing support.

### Manual Build

```bash
npm run build
```

The production bundle is output to the `dist/` directory. Serve it with any static file server. Ensure all routes are rewritten to `index.html` for SPA routing.

## Testing

Run the test suite:

```bash
npm run test
```

Run tests in watch mode during development:

```bash
npm run test:watch
```

Tests use [Vitest](https://vitest.dev/) with [jsdom](https://github.com/jsdom/jsdom) environment and [@testing-library/react](https://testing-library.com/docs/react-testing-library/intro/) for component testing. Test setup includes a `localStorage` mock in `src/test/setup.js`.

### Test Coverage

- **AuthContext** — Login, logout, session persistence, expiration, and error handling
- **MetricsContext** — Initial state, refresh variance, auto-refresh interval, and value bounds
- **AlertContext** — Alert generation, acknowledgement, filtering, purging, and summary
- **LoginPage** — Form rendering, successful login, invalid credentials, and form validation
- **OverviewPage** — Metric card rendering, summary data, navigation links, chart containers, and recent activity sections

## License

Private — All rights reserved.