import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const hasAllowedRole = (user, allowedRoles) => {
  if (!user || user.is_active === false) return false;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (allowedRoles.includes(user.user_type)) return true;
  if (user.is_superuser && (allowedRoles.includes('admin') || allowedRoles.includes('staff'))) {
    return true;
  }
  if (user.is_staff && allowedRoles.includes('staff')) {
    return true;
  }
  return false;
};

const ProtectedRoute = ({ allowedRoles, children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-golden-500 mx-auto" />
          <p className="text-white mt-4">Checking authentication...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!hasAllowedRole(user, allowedRoles)) {
    return <Navigate to="/" replace />;
  }

  return children || <Outlet />;
};

export default ProtectedRoute;