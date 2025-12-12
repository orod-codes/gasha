import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeToNotifications, initializeSocket } from '@/lib/socket';

export const useSocket = (onNotification?: (data: any) => void) => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    // Initialize socket connection (singleton - shared across all components)
    initializeSocket();

    // Subscribe to notifications if callback provided
    if (onNotification) {
      const unsubscribe = subscribeToNotifications(onNotification);
      
      // Cleanup: unsubscribe when component unmounts or callback changes
      return unsubscribe;
    }
  }, [user, onNotification]);

  return null; // Socket is managed globally, no need to return instance
};

