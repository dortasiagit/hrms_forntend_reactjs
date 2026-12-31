import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { GuestGuard, AuthGuard, SetupGuard, DashboardGuard } from './components/guards/RouteGuards.jsx';

import AuthLayout from './layouts/AuthLayout.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';

import {
  LoginPage,
  SignupPage,
  VerifyOtpPage,
  ForgotPasswordPage,
  MfaChallengePage,
  TryDifferentMethodPage,
  ConfirmPasswordPage,
} from './pages/auth/AuthPages.jsx';
import SetupAccountPage from './pages/setupAccount/SetupAccountPage.jsx';
import HomePage from './pages/home/HomePage.jsx';
import EmployeesPage from './pages/employees/EmployeesPage.jsx';
import EmployeeProfilePage from './pages/employees/EmployeeProfilePage.jsx';
import EmployeeProfileSetupPage from './pages/employees/EmployeeProfileSetupPage.jsx';
import EmployeeOnboardingWizard from './pages/employees/EmployeeOnboardingWizard.jsx';
import DepartmentsPage from './pages/departments/DepartmentsPage.jsx';
import DepartmentDetailPage from './pages/departments/DepartmentDetailPage.jsx';
import AttendancePage from './pages/attendance/AttendancePage.jsx';
import NotificationsPage from './pages/notifications/NotificationsPage.jsx';
import SupportPage from './pages/support/SupportPage.jsx';
import SettingsPage from './pages/settings/SettingsPage.jsx';
import { SitesPage, MobilePhonePage, PlaceholderPage } from './pages/SharedPages.jsx';
import ApprovalsPage from './pages/v2/ApprovalsPage.jsx';
import TimesheetsPage from './pages/v2/TimesheetsPage.jsx';
import LeavePage from './pages/v2/LeavePage.jsx';
import PayrollPage from './pages/v2/PayrollPage.jsx';
import StatutoryRatesPage from './pages/v2/StatutoryRatesPage.jsx';
import { SupervisorsPage, ClaimsPage, IntelligencePage } from './pages/v2/ExtendedModulesPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Auth Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<GuestGuard><LoginPage /></GuestGuard>} />
            <Route path="/create-new-account" element={<GuestGuard><SignupPage /></GuestGuard>} />
            <Route path="/create-account" element={<Navigate to="/create-new-account" replace />} />
            <Route path="/signup" element={<Navigate to="/create-new-account" replace />} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/try-different-method" element={<GuestGuard><TryDifferentMethodPage /></GuestGuard>} />
            <Route path="/mfa-challenge" element={<AuthGuard><MfaChallengePage /></AuthGuard>} />
            <Route path="/confirm-password" element={<AuthGuard><ConfirmPasswordPage /></AuthGuard>} />
          </Route>

          {/* Onboarding Wizard */}
          <Route
            path="/setup-account/*"
            element={
              <SetupGuard>
                <SetupAccountPage />
              </SetupGuard>
            }
          />

          {/* Mobile Pairing & Standalone Attendance */}
          <Route path="/mobile" element={<MobilePhonePage />} />
          <Route path="/mobile/pair" element={<MobilePhonePage />} />
          <Route path="/mobile/attendance" element={<AuthGuard><AttendancePage /></AuthGuard>} />

          <Route path="/dashboard/employees/:id/edit/:category?"
            element={<DashboardGuard><EmployeeProfileSetupPage /></DashboardGuard>} />
          <Route path="/dashboard/employees/:id"
            element={<DashboardGuard><EmployeeProfilePage /></DashboardGuard>} />

          {/* Dashboard Shell */}
          <Route
            path="/dashboard"
            element={
              <DashboardGuard>
                <DashboardLayout />
              </DashboardGuard>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="employees" element={<EmployeesPage />} />
            <Route path="employees/onboard" element={<EmployeeOnboardingWizard />} />
            <Route path="departments" element={<DepartmentsPage />} />
            <Route path="departments/:id" element={<DepartmentDetailPage />} />
            <Route path="departments/:id/:tab" element={<DepartmentDetailPage />} />
            <Route path="sites" element={<SitesPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="report/*" element={<SupportPage />} />
            <Route path="settings/*" element={<SettingsPage />} />

            {/* v2.0 Blueprint Modules */}
            <Route path="timesheet" element={<TimesheetsPage />} />
            <Route path="leave" element={<LeavePage />} />
            <Route path="payroll" element={<PayrollPage />} />
            <Route path="statutory-rates" element={<StatutoryRatesPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="supervisors" element={<SupervisorsPage />} />
            <Route path="claims" element={<ClaimsPage />} />
            <Route path="analytics" element={<IntelligencePage />} />

            {/* Placeholder modules */}
            <Route path="projects" element={<PlaceholderPage title="Projects" />} />
            <Route path="tasks" element={<PlaceholderPage title="Tasks" />} />
            <Route path="storage" element={<PlaceholderPage title="Storage" />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
