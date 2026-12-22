import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export function FullPageLoader() {
  return (
    <div className="xp-loader-screen">
      <img src="/xentra-people-logo/xentra-bluelogo.svg" alt="Xentra People" className="xp-loader-logo" />
      <div className="xp-spinner" />
    </div>
  );
}

export function GuestGuard({ children }) {
  const { isAuthenticated, user, mfaVerified, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (isAuthenticated) {
    if (!mfaVerified) return <Navigate to="/mfa-challenge" replace />;
    return <Navigate to={user?.onboarded ? '/dashboard' : '/setup-account'} replace />;
  }
  return children;
}

export function AuthGuard({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}

export function SetupGuard({ children }) {
  const { isAuthenticated, user, mfaVerified, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!mfaVerified) return <Navigate to="/mfa-challenge" replace />;
  if (user?.onboarded) return <Navigate to="/dashboard" replace />;
  return children;
}

export function DashboardGuard({ children }) {
  const { isAuthenticated, user, mfaVerified, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!mfaVerified) return <Navigate to="/mfa-challenge" replace />;
  if (!user?.onboarded) return <Navigate to="/setup-account" replace />;
  return children;
}
