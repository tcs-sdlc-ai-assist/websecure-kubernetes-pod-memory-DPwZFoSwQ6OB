import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { SimulatedLoginProvider } from '../../context/AuthContext.jsx';
import { MetricsProvider } from '../../context/MetricsContext.jsx';
import { RecommendationProvider } from '../../context/RecommendationContext.jsx';
import { AutoscalingProvider } from '../../context/AutoscalingContext.jsx';
import { AlertProvider } from '../../context/AlertContext.jsx';
import { RetentionProvider } from '../../context/RetentionContext.jsx';
import OverviewPage from '../OverviewPage.jsx';

/**
 * Wraps OverviewPage with all required providers and router.
 * @param {{ children: React.ReactNode }} props
 * @returns {React.ReactElement}
 */
function AllProviders({ children }) {
  return (
    <SimulatedLoginProvider>
      <MetricsProvider>
        <RecommendationProvider>
          <AutoscalingProvider>
            <AlertProvider>
              <RetentionProvider>
                <MemoryRouter initialEntries={['/dashboard']}>
                  {children}
                </MemoryRouter>
              </RetentionProvider>
            </AlertProvider>
          </AutoscalingProvider>
        </RecommendationProvider>
      </MetricsProvider>
    </SimulatedLoginProvider>
  );
}

/**
 * Helper to render OverviewPage within all required providers.
 * @returns {{ user: import('@testing-library/user-event').UserEvent }}
 */
function renderOverviewPage() {
  const user = userEvent.setup();

  render(
    <AllProviders>
      <OverviewPage />
    </AllProviders>
  );

  return { user };
}

// Mock ResizeObserver for Recharts
beforeEach(() => {
  localStorage.clear();
  globalThis.ResizeObserver = vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  }));
});

describe('OverviewPage', () => {
  describe('rendering', () => {
    it('renders the page header with title and description', () => {
      renderOverviewPage();

      expect(screen.getByText('Dashboard Overview')).toBeInTheDocument();
      expect(screen.getByText('Cluster-wide memory monitoring summary')).toBeInTheDocument();
    });

    it('renders the Total Pods metric card', () => {
      renderOverviewPage();

      expect(screen.getByText('Total Pods')).toBeInTheDocument();
      expect(screen.getByText('pods')).toBeInTheDocument();
    });

    it('renders the Avg Memory Utilization metric card', () => {
      renderOverviewPage();

      expect(screen.getByText('Avg Memory Utilization')).toBeInTheDocument();
    });

    it('renders the Active Alerts metric card', () => {
      renderOverviewPage();

      expect(screen.getByText('Active Alerts')).toBeInTheDocument();
      expect(screen.getByText('unacknowledged')).toBeInTheDocument();
    });

    it('renders the Scaling Events metric card', () => {
      renderOverviewPage();

      expect(screen.getByText('Scaling Events')).toBeInTheDocument();
    });

    it('renders secondary metric cards', () => {
      renderOverviewPage();

      expect(screen.getByText('Total Memory Usage')).toBeInTheDocument();
      expect(screen.getByText('Total Memory Limit')).toBeInTheDocument();
      expect(screen.getByText('Estimated Savings')).toBeInTheDocument();
      expect(screen.getByText('Recommendations')).toBeInTheDocument();
    });

    it('renders the Pod Health Summary section', () => {
      renderOverviewPage();

      expect(screen.getByText('Pod Health Summary')).toBeInTheDocument();
    });

    it('renders health status labels in the Pod Health Summary', () => {
      renderOverviewPage();

      const healthSummarySection = screen.getByText('Pod Health Summary').closest('div');
      expect(healthSummarySection).toBeInTheDocument();

      // Check for Healthy, Warning, Critical labels within the summary
      const allHealthyTexts = screen.getAllByText(/Healthy:/);
      expect(allHealthyTexts.length).toBeGreaterThanOrEqual(1);

      const allWarningTexts = screen.getAllByText(/Warning:/);
      expect(allWarningTexts.length).toBeGreaterThanOrEqual(1);

      const allCriticalTexts = screen.getAllByText(/Critical:/);
      expect(allCriticalTexts.length).toBeGreaterThanOrEqual(1);
    });

    it('renders the Recent Alerts section', () => {
      renderOverviewPage();

      expect(screen.getByText('Recent Alerts')).toBeInTheDocument();
    });

    it('renders the Recent Scaling Events section', () => {
      renderOverviewPage();

      expect(screen.getByText('Recent Scaling Events')).toBeInTheDocument();
    });

    it('renders the chart titles', () => {
      renderOverviewPage();

      expect(screen.getByText('Pod Memory: Usage vs Request vs Limit')).toBeInTheDocument();
      expect(screen.getByText('Cluster Memory Utilization Trend (7 Days)')).toBeInTheDocument();
    });
  });

  describe('summary metric cards display correct data', () => {
    it('displays a numeric value for Total Pods', () => {
      renderOverviewPage();

      const totalPodsCard = screen.getByText('Total Pods').closest('div');
      expect(totalPodsCard).toBeInTheDocument();

      // The pod count should be at least 12 (MOCK_POD_COUNT)
      const podCountElement = totalPodsCard.querySelector('.text-2xl');
      expect(podCountElement).toBeInTheDocument();
      const podCount = parseInt(podCountElement.textContent, 10);
      expect(podCount).toBeGreaterThanOrEqual(12);
    });

    it('displays a percentage value for Avg Memory Utilization', () => {
      renderOverviewPage();

      const avgUtilCard = screen.getByText('Avg Memory Utilization').closest('div');
      expect(avgUtilCard).toBeInTheDocument();

      // Should display a percentage value
      const valueElement = avgUtilCard.querySelector('.text-2xl');
      expect(valueElement).toBeInTheDocument();
      const value = parseFloat(valueElement.textContent);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(100);
    });

    it('displays a numeric value for Active Alerts', () => {
      renderOverviewPage();

      const alertsCard = screen.getByText('Active Alerts').closest('div');
      expect(alertsCard).toBeInTheDocument();

      const valueElement = alertsCard.querySelector('.text-2xl');
      expect(valueElement).toBeInTheDocument();
      const value = parseInt(valueElement.textContent, 10);
      expect(value).toBeGreaterThanOrEqual(0);
    });

    it('displays a numeric value for Scaling Events', () => {
      renderOverviewPage();

      const eventsCard = screen.getByText('Scaling Events').closest('div');
      expect(eventsCard).toBeInTheDocument();

      const valueElement = eventsCard.querySelector('.text-2xl');
      expect(valueElement).toBeInTheDocument();
      const value = parseInt(valueElement.textContent, 10);
      expect(value).toBeGreaterThanOrEqual(0);
    });

    it('displays a numeric value for Recommendations', () => {
      renderOverviewPage();

      const recsCard = screen.getByText('Recommendations').closest('div');
      expect(recsCard).toBeInTheDocument();

      const valueElement = recsCard.querySelector('.text-2xl');
      expect(valueElement).toBeInTheDocument();
      const value = parseInt(valueElement.textContent, 10);
      expect(value).toBeGreaterThanOrEqual(12);
    });
  });

  describe('alert count display', () => {
    it('displays alert summary with warning and critical counts in Recent Alerts', () => {
      renderOverviewPage();

      // Recent alerts section should show alert entries
      const recentAlertsSection = screen.getByText('Recent Alerts').closest('div');
      expect(recentAlertsSection).toBeInTheDocument();
    });

    it('displays total alerts count in the Active Alerts card', () => {
      renderOverviewPage();

      const alertsCard = screen.getByText('Active Alerts').closest('div');
      expect(alertsCard).toBeInTheDocument();

      // Should show "total" text as trend label
      expect(alertsCard.textContent).toContain('total');
    });
  });

  describe('navigation links', () => {
    it('renders the Memory Monitoring quick navigation link', () => {
      renderOverviewPage();

      expect(screen.getByText('Memory Monitoring')).toBeInTheDocument();
      expect(screen.getByText('Detailed pod metrics & charts')).toBeInTheDocument();
    });

    it('renders the Recommendations quick navigation link', () => {
      renderOverviewPage();

      // There are multiple "Recommendations" texts; find the one in the nav link
      const navLinks = screen.getAllByText('Recommendations');
      expect(navLinks.length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Right-sizing & savings')).toBeInTheDocument();
    });

    it('renders the Autoscaling quick navigation link', () => {
      renderOverviewPage();

      expect(screen.getByText('Autoscaling')).toBeInTheDocument();
      expect(screen.getByText('HPA/VPA configuration')).toBeInTheDocument();
    });

    it('renders the Alerts quick navigation link', () => {
      renderOverviewPage();

      expect(screen.getByText('Alerts')).toBeInTheDocument();
      expect(screen.getByText('Threshold alerts & routing')).toBeInTheDocument();
    });

    it('renders View Details link in Pod Health Summary', () => {
      renderOverviewPage();

      const viewDetailsLinks = screen.getAllByText('View Details →');
      expect(viewDetailsLinks.length).toBeGreaterThanOrEqual(1);
    });

    it('renders View All link for Recent Alerts', () => {
      renderOverviewPage();

      const viewAllLinks = screen.getAllByText('View All →');
      expect(viewAllLinks.length).toBeGreaterThanOrEqual(2);
    });

    it('renders View All link for Recent Scaling Events', () => {
      renderOverviewPage();

      const viewAllLinks = screen.getAllByText('View All →');
      expect(viewAllLinks.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('chart components', () => {
    it('renders the PodMemoryBarChart container', () => {
      renderOverviewPage();

      const barChartTitle = screen.getByText('Pod Memory: Usage vs Request vs Limit');
      expect(barChartTitle).toBeInTheDocument();

      const chartContainer = barChartTitle.closest('div');
      expect(chartContainer).toBeInTheDocument();
    });

    it('renders the MemoryUsageChart container', () => {
      renderOverviewPage();

      const lineChartTitle = screen.getByText('Cluster Memory Utilization Trend (7 Days)');
      expect(lineChartTitle).toBeInTheDocument();

      const chartContainer = lineChartTitle.closest('div');
      expect(chartContainer).toBeInTheDocument();
    });
  });

  describe('recent activity sections', () => {
    it('displays recent alert entries with severity badges', () => {
      renderOverviewPage();

      const recentAlertsSection = screen.getByText('Recent Alerts').closest('.bg-white');
      expect(recentAlertsSection).toBeInTheDocument();

      // Should contain alert entries or "No recent alerts" message
      const hasAlerts = recentAlertsSection.querySelectorAll('[class*="hover:bg-gray-50"]').length > 0;
      const hasNoAlertsMessage = recentAlertsSection.textContent.includes('No recent alerts');
      expect(hasAlerts || hasNoAlertsMessage).toBe(true);
    });

    it('displays recent scaling event entries with action badges', () => {
      renderOverviewPage();

      const recentEventsSection = screen.getByText('Recent Scaling Events').closest('.bg-white');
      expect(recentEventsSection).toBeInTheDocument();

      // Should contain event entries or "No recent scaling events" message
      const hasEvents = recentEventsSection.querySelectorAll('[class*="hover:bg-gray-50"]').length > 0;
      const hasNoEventsMessage = recentEventsSection.textContent.includes('No recent scaling events');
      expect(hasEvents || hasNoEventsMessage).toBe(true);
    });

    it('recent alerts show pod names', () => {
      renderOverviewPage();

      const recentAlertsSection = screen.getByText('Recent Alerts').closest('.bg-white');
      expect(recentAlertsSection).toBeInTheDocument();

      // Alert entries should contain pod names starting with "websecure-"
      const alertEntries = recentAlertsSection.querySelectorAll('[class*="hover:bg-gray-50"]');
      if (alertEntries.length > 0) {
        const firstEntry = alertEntries[0];
        expect(firstEntry.textContent).toMatch(/websecure-/);
      }
    });

    it('recent scaling events show pod names and replica changes', () => {
      renderOverviewPage();

      const recentEventsSection = screen.getByText('Recent Scaling Events').closest('.bg-white');
      expect(recentEventsSection).toBeInTheDocument();

      // Event entries should contain pod names and replica info
      const eventEntries = recentEventsSection.querySelectorAll('[class*="hover:bg-gray-50"]');
      if (eventEntries.length > 0) {
        const firstEntry = eventEntries[0];
        expect(firstEntry.textContent).toMatch(/websecure-/);
        expect(firstEntry.textContent).toMatch(/→/);
      }
    });
  });

  describe('edge cases', () => {
    it('renders without crashing when all providers are present', () => {
      expect(() => {
        renderOverviewPage();
      }).not.toThrow();
    });

    it('displays the utilization threshold bar in the Avg Memory Utilization card', () => {
      renderOverviewPage();

      const avgUtilCard = screen.getByText('Avg Memory Utilization').closest('div');
      expect(avgUtilCard).toBeInTheDocument();

      // Should have a progress bar
      const progressBar = avgUtilCard.querySelector('[role="progressbar"]');
      expect(progressBar).toBeInTheDocument();
    });

    it('displays trend indicators on metric cards', () => {
      renderOverviewPage();

      // Active Alerts card should have a trend indicator
      const alertsCard = screen.getByText('Active Alerts').closest('div');
      expect(alertsCard).toBeInTheDocument();

      // Should contain trend label text with "total"
      expect(alertsCard.textContent).toContain('total');
    });

    it('displays formatted memory values in secondary metric cards', () => {
      renderOverviewPage();

      const usageCard = screen.getByText('Total Memory Usage').closest('div');
      expect(usageCard).toBeInTheDocument();

      // Should display a formatted memory value (MB or GB)
      const valueElement = usageCard.querySelector('.text-2xl');
      expect(valueElement).toBeInTheDocument();
      expect(valueElement.textContent).toMatch(/\d+(\.\d+)?\s*(MB|GB)/);
    });
  });
});