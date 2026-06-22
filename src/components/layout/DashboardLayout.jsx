import { Outlet } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Sidebar } from './Sidebar.jsx';

/**
 * DashboardLayout component.
 * Main dashboard layout that provides the structural grid layout for the
 * entire authenticated dashboard area. Renders the Sidebar on the left,
 * the Header at the top of the main content area, and an Outlet for
 * nested route content below the header.
 *
 * @returns {React.ReactElement}
 */
export function DashboardLayout() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Header */}
        <Header />

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;