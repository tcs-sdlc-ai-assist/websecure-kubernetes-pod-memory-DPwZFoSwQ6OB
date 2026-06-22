import { RouterProvider } from 'react-router-dom';
import { SimulatedLoginProvider } from './context/AuthContext.jsx';
import { MetricsProvider } from './context/MetricsContext.jsx';
import { RecommendationProvider } from './context/RecommendationContext.jsx';
import { AutoscalingProvider } from './context/AutoscalingContext.jsx';
import { AlertProvider } from './context/AlertContext.jsx';
import { RetentionProvider } from './context/RetentionContext.jsx';
import { router } from './router.jsx';

/**
 * App component.
 * Root application component that composes all context providers in the
 * correct nesting order and renders the RouterProvider.
 *
 * Provider nesting order (outermost → innermost):
 * 1. SimulatedLoginProvider (AuthContext)
 * 2. MetricsProvider (MetricsContext)
 * 3. RecommendationProvider (RecommendationContext) — depends on MetricsContext
 * 4. AutoscalingProvider (AutoscalingContext) — depends on MetricsContext
 * 5. AlertProvider (AlertContext) — depends on MetricsContext
 * 6. RetentionProvider (RetentionContext)
 * 7. RouterProvider
 *
 * @returns {React.ReactElement}
 */
export default function App() {
  return (
    <SimulatedLoginProvider>
      <MetricsProvider>
        <RecommendationProvider>
          <AutoscalingProvider>
            <AlertProvider>
              <RetentionProvider>
                <RouterProvider router={router} />
              </RetentionProvider>
            </AlertProvider>
          </AutoscalingProvider>
        </RecommendationProvider>
      </MetricsProvider>
    </SimulatedLoginProvider>
  );
}