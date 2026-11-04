import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Categories from './pages/Categories.jsx';
import ButtonOptions from './pages/ButtonOptions.jsx';
import Content from './pages/Content.jsx';
import Questions from './pages/Questions.jsx';
import Staff from './pages/Staff.jsx';
import Languages from './pages/Languages.jsx';
import ProfileOptions from './pages/ProfileOptions.jsx';
import AuditLogs from './pages/AuditLogs.jsx';
import Forbidden from './pages/Forbidden.jsx';
import Login from './pages/Login.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';

const workspaceRoles = {
  content: ['CONTENT_MANAGER', 'HEALTH_REVIEWER', 'TRANSLATOR', 'SUPER_ADMIN'],
  questions: ['SUPPORT_AGENT', 'SUPER_ADMIN'],
  categories: ['CONTENT_MANAGER', 'TRANSLATOR', 'SUPER_ADMIN'],
  'button-options': ['CONTENT_MANAGER', 'SUPER_ADMIN'],
  'app-download': ['CONTENT_MANAGER', 'SUPER_ADMIN'],
  'question-submission': ['CONTENT_MANAGER', 'SUPER_ADMIN'],
  staff: ['SUPER_ADMIN'],
  languages: ['SUPER_ADMIN', 'CONTENT_MANAGER', 'TRANSLATOR', 'HEALTH_REVIEWER', 'ANALYST'],
  'profile-options': ['SUPER_ADMIN', 'CONTENT_MANAGER'],
  'audit-logs': ['SUPER_ADMIN', 'ANALYST'],
};

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/forbidden', element: <Forbidden /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          ...Object.entries(workspaceRoles).map(([path, roles]) => ({
            path,
            element: <ProtectedRoute roles={roles} />,
            children: [
              {
                index: true,
                element:
                  path === 'content' ? (
                    <Content />
                  ) : path === 'categories' ? (
                    <Categories />
                  ) : path === 'app-download' ? (
                    <Navigate to="/button-options" replace />
                  ) : path === 'question-submission' ? (
                    <Navigate to="/button-options" replace />
                  ) : path === 'button-options' ? (
                    <ButtonOptions />
                  ) : path === 'questions' ? (
                    <Questions />
                  ) : path === 'staff' ? (
                    <Staff />
                  ) : path === 'languages' ? (
                    <Languages />
                  ) : path === 'profile-options' ? (
                    <ProfileOptions />
                  ) : path === 'audit-logs' ? (
                    <AuditLogs />
                  ) : (
                    <PlaceholderPage />
                  ),
              },
              ...(path === 'categories'
                ? [{ path: ':categoryId', element: <Categories /> }]
                : []),
            ],
          })),
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);
