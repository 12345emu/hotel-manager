import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CreditCard, AlertCircle, Calendar } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import './SubscriptionExpired.css';

export default function SubscriptionExpired() {
  const { hotel, logout } = useAuth();

  return (
    <div className="subscription-expired-page">
      <div className="expired-toggle-container">
        <ThemeToggle />
      </div>
      
      <div className="expired-container">
        <div className="expired-icon">
          <AlertCircle />
        </div>
        <h1>Subscription Expired</h1>
        <p className="expired-message">
          Your subscription for <strong>{hotel?.name}</strong> has expired.
        </p>
        <p className="expired-description">
          To continue using Hotel Manager Pro, please renew your subscription. 
          You'll regain full access to all features once your subscription is active.
        </p>

        <div className="expired-actions">
          <button className="btn-renew" onClick={() => window.location.href = '/subscription'}>
            <CreditCard />
            Renew Subscription
          </button>
          <button className="btn-logout" onClick={logout}>
            Logout
          </button>
        </div>

        <div className="expired-info">
          <div className="info-item">
            <Calendar />
            <div>
              <strong>Need Help?</strong>
              <p>Contact our support team for assistance with your subscription.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

