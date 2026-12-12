import React from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert, WifiOff } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { LoadingSpinner } from './LoadingSpinner';

export interface ProtectedRouteProps {
  requiredRole?: 'CUSTOMER' | 'ADMIN';
  children?: React.ReactNode;
}

/**
 * Guards authenticated customer and admin routes.
 * Renders a loading indicator while startup `/auth/me` verification runs,
 * prevents silent auth on network failures, and preserves `from` destination on redirect.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  requiredRole,
  children,
}) => {
  const {
    isAuthenticated,
    isLoading,
    user,
    authError,
    sessionRestoreFailed,
    retrySessionRestore,
    logout,
  } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-3xl items-center justify-center px-4 py-16">
        <LoadingSpinner size="lg" label="Verifying your session..." />
      </div>
    );
  }

  if (sessionRestoreFailed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<WifiOff className="h-7 w-7 text-[#DC2626]" />}
          title="Unable to verify your session"
          description={
            authError ||
            'Could not reach the ShopKart server to validate your login. Retry or sign in again.'
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => void retrySessionRestore()}>Retry Connection</Button>
              <Button variant="outline" onClick={logout}>
                Sign In Again
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requiredRole === 'ADMIN' && user.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<ShieldAlert className="h-7 w-7 text-[#DC2626]" />}
          title="Access Denied"
          description="Administrator permissions are required to view the ShopKart Management Console."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link to="/">
                <Button>Back to Store</Button>
              </Link>
              <Link to="/account">
                <Button variant="outline">My Account</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};

export const AdminRoute: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <ProtectedRoute requiredRole="ADMIN">{children}</ProtectedRoute>
);
