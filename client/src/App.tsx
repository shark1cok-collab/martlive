import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { AuthPage } from './pages/public/AuthPage';
import { TermsPage } from './pages/public/TermsPage';
import { RiskDisclosurePage } from './pages/public/RiskDisclosurePage';
import { PrivacyPage } from './pages/public/PrivacyPage';
import { AmlPolicyPage } from './pages/public/AmlPolicyPage';

// User Dashboard Pages
import { UserOverviewPage } from './pages/user/UserOverviewPage';
import { UserInvestPage } from './pages/user/UserInvestPage';
import { UserWithdrawalsPage } from './pages/user/UserWithdrawalsPage';
import { UserSupportPage } from './pages/user/UserSupportPage';
import { UserSettingsPage } from './pages/user/UserSettingsPage';

// Admin & Super Admin Pages
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminUserDetailPage } from './pages/admin/AdminUserDetailPage';
import { AdminInvestmentsPage } from './pages/admin/AdminInvestmentsPage';
import { AdminWithdrawalsPage } from './pages/admin/AdminWithdrawalsPage';
import { AdminTicketsPage } from './pages/admin/AdminTicketsPage';
import { SuperAdminPackagesPage } from './pages/superAdmin/SuperAdminPackagesPage';
import { SuperAdminAdminsPage } from './pages/superAdmin/SuperAdminAdminsPage';
import { SuperAdminDataPage } from './pages/superAdmin/SuperAdminDataPage';
import { SuperAdminImportPage } from './pages/superAdmin/SuperAdminImportPage';
import { SuperAdminAuditPage } from './pages/superAdmin/SuperAdminAuditPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Website + Legal Compliance Pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/risk-disclosure" element={<RiskDisclosurePage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/aml-policy" element={<AmlPolicyPage />} />
          </Route>

          {/* Investor User Dashboard */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin', 'super_admin']}>
                <DashboardLayout mode="user" />
              </ProtectedRoute>
            }
          >
            <Route index element={<UserOverviewPage />} />
            <Route path="invest" element={<UserInvestPage />} />
            <Route path="withdrawals" element={<UserWithdrawalsPage />} />
            <Route path="support" element={<UserSupportPage />} />
            <Route path="settings" element={<UserSettingsPage />} />
          </Route>

          {/* Admin & Super Admin Console */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'super_admin']}>
                <DashboardLayout mode="admin" />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route
              path="users/:id"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <AdminUserDetailPage />
                </ProtectedRoute>
              }
            />
            <Route path="investments" element={<AdminInvestmentsPage />} />
            <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
            <Route path="tickets" element={<AdminTicketsPage />} />

            {/* Super Admin Exclusive Routes */}
            <Route
              path="packages"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminPackagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admins"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminAdminsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="data-manager"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminDataPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="import-users"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminImportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="audit-logs"
              element={
                <ProtectedRoute allowedRoles={['super_admin']}>
                  <SuperAdminAuditPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
