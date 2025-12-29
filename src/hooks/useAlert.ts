import { useState, useCallback } from 'react';

export type AlertType = 'success' | 'error' | 'warning' | 'info';

interface Alert {
  id: string;
  type: AlertType;
  message: string;
}

export function useAlert() {
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const showAlert = useCallback((type: AlertType, message: string, duration?: number) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    setAlerts((prev) => [...prev, { id, type, message }]);
    
    // Auto-remove after duration (default 5 seconds)
    setTimeout(() => {
      removeAlert(id);
    }, duration || 5000);
    
    return id;
  }, []);

  const removeAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((alert) => alert.id !== id));
  }, []);

  const success = useCallback((message: string, duration?: number) => {
    return showAlert('success', message, duration);
  }, [showAlert]);

  const error = useCallback((message: string, duration?: number) => {
    return showAlert('error', message, duration);
  }, [showAlert]);

  const warning = useCallback((message: string, duration?: number) => {
    return showAlert('warning', message, duration);
  }, [showAlert]);

  const info = useCallback((message: string, duration?: number) => {
    return showAlert('info', message, duration);
  }, [showAlert]);

  return {
    alerts,
    showAlert,
    removeAlert,
    success,
    error,
    warning,
    info,
  };
}

