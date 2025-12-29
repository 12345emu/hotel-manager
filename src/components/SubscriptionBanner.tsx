import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AlertTriangle, Calendar, CreditCard } from 'lucide-react';
import { api } from '../services/api';
import './SubscriptionBanner.css';

interface SubscriptionStatus {
  subscription: string;
  start_date: string;
  end_date: string;
  status: string;
  is_expired: boolean;
  days_remaining: number;
  is_active: boolean;
}

export default function SubscriptionBanner() {
  const { hotel } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSubscriptionStatus();
  }, []);

  const loadSubscriptionStatus = async () => {
    try {
      const response = await api.getSubscriptionStatus();
      if (response.success && response.data) {
        setSubscription(response.data);
      }
    } catch (error) {
      console.error('Failed to load subscription status:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !subscription) {
    return null;
  }

  // Show banner if expired or expiring soon (less than 7 days)
  if (subscription.is_expired) {
    return (
      <div className="subscription-banner expired">
        <AlertTriangle className="banner-icon" />
        <div className="banner-content">
          <h3>Subscription Expired</h3>
          <p>Your subscription expired on {new Date(subscription.end_date).toLocaleDateString()}. Please renew to continue using the service.</p>
        </div>
        <button className="banner-button" onClick={() => window.location.href = '/subscription'}>
          <CreditCard /> Renew Now
        </button>
      </div>
    );
  }

  if (subscription.days_remaining <= 7 && subscription.days_remaining > 0) {
    return (
      <div className="subscription-banner warning">
        <Calendar className="banner-icon" />
        <div className="banner-content">
          <h3>Subscription Expiring Soon</h3>
          <p>Your subscription expires in {subscription.days_remaining} day{subscription.days_remaining !== 1 ? 's' : ''}. Renew now to avoid service interruption.</p>
        </div>
        <button className="banner-button" onClick={() => window.location.href = '/subscription'}>
          <CreditCard /> Renew Now
        </button>
      </div>
    );
  }

  return null;
}

