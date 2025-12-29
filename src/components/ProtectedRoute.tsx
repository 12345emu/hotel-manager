import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useEffect, useState } from 'react';
import { api } from '../services/api';

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  const [subscriptionValid, setSubscriptionValid] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      checkSubscription();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const checkSubscription = async () => {
    try {
      const response = await api.getSubscriptionStatus();
      if (response.success && response.data) {
        setSubscriptionValid(response.data.is_active);
      } else {
        setSubscriptionValid(false);
      }
    } catch (error: any) {
      // If subscription check fails, allow access (will be blocked by backend)
      console.error('Subscription check failed:', error);
      setSubscriptionValid(true);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)'
      }}>
        <div>Loading...</div>
      </div>
    );
  }

  if (subscriptionValid === false) {
    return <Navigate to="/subscription-expired" replace />;
  }

  return <>{children}</>;
};
