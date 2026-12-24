import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';

export function getDefaultRoute(role) {
  if (role === 'driver') return '/driver';
  if (role === 'admin') return '/admin';
  if (role === 'patient') return '/home';
  if (role === 'doctor') return '/doctor';
  return '/';
}

export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, user } = useSession();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getDefaultRoute(user.role)} replace />;
  }

  return children;
}
