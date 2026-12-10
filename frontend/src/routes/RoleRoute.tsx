import { useEffect, useRef } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/auth-context';
import { useToast } from '../contexts/toast-context';
import { UserRole } from '../types/user';

export interface RoleRouteProps {
  allowedRoles: readonly UserRole[];
}

export function RoleRoute({ allowedRoles }: RoleRouteProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const notifiedRef = useRef(false);

  const isAuthorized = Boolean(user && allowedRoles.includes(user.role));

  useEffect(() => {
    if (user && !isAuthorized && !notifiedRef.current) {
      notifiedRef.current = true;
      showToast({
        type: 'warning',
        title: 'Acesso restrito',
        message: 'Seu perfil não possui permissão para acessar esta área.',
      });
    }
  }, [user, isAuthorized, showToast]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAuthorized) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
