import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth } from './components/auth/RequireAuth.jsx';
import { DashboardLayout } from './components/layout/DashboardLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import MonitoringPage from './pages/MonitoringPage.jsx';
import RecommendationsPage from './pages/RecommendationsPage.jsx';
import AutoscalingPage from './pages/AutoscalingPage.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import EventLogPage from './pages/EventLogPage.jsx';
import RetentionPage from './pages/RetentionPage.jsx';

/**
 * Application router configuration using createBrowserRouter.
 *
 * Routes:
 * - /login — Public login page (LoginPage)
 * - /dashboard — Protected dashboard area (RequireAuth + DashboardLayout)
 *   - /dashboard (index) — Redirects to /dashboard (OverviewPage)
 *   - /dashboard/memory — Memory monitoring (MonitoringPage)
 *   - /dashboard/recommendations — Right-sizing recommendations (RecommendationsPage)
 *   - /dashboard/autoscaling — Autoscaling configuration (AutoscalingPage)
 *   - /dashboard/alerts — Alerts management (AlertsPage)
 *   - /dashboard/events — Unified event log (EventLogPage)
 *   - /dashboard/retention — Data retention policy (RetentionPage)
 * - / — Redirects to /dashboard
 * - * — Catch-all redirects to /dashboard
 *
 * @type {import('react-router-dom').Router}
 */
export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/dashboard',
    element: (
      <RequireAuth>
        <DashboardLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <OverviewPage />,
      },
      {
        path: 'memory',
        element: <MonitoringPage />,
      },
      {
        path: 'recommendations',
        element: <RecommendationsPage />,
      },
      {
        path: 'autoscaling',
        element: <AutoscalingPage />,
      },
      {
        path: 'alerts',
        element: <AlertsPage />,
      },
      {
        path: 'events',
        element: <EventLogPage />,
      },
      {
        path: 'retention',
        element: <RetentionPage />,
      },
    ],
  },
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);

export default router;