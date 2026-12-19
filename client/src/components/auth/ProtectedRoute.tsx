import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingScreen } from '../ui';
import { ForcePasswordChangeModal } from './ForcePasswordChangeModal';
import type { UserRole } from '../../types';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingScreen label="Verifying your session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === 'user' ? '/dashboard' : '/admin';
    return <Navigate to={fallback} replace />;
  }

  return (
    <>
      <ForcePasswordChangeModal />
      {children}
    </>
  );
}
