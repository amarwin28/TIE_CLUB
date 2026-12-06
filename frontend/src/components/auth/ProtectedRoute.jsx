import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          backgroundColor: 'var(--color-dark-graphite)',
          color: 'var(--color-warm-ivory)',
        }}
      >
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/signin" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const redirectMap = {
      ADMIN: '/admin',
      TRAINER: '/trainer',
      STUDENT: '/student',
    };
    return <Navigate to={redirectMap[user.role] || '/'} replace />;
  }

  return children;
}
