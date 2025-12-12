import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';

let socketInstance: Socket | null = null;
const notificationCallbacks = new Set<(data: any) => void>();

// Initialize socket connection (singleton)
export const initializeSocket = () => {
  // If already connected, return existing instance
  if (socketInstance?.connected) {
    return socketInstance;
  }

  const token = localStorage.getItem('token');
  if (!token) {
    console.warn('⚠️ No token available for socket connection');
    return null;
  }

  // Disconnect existing socket if it exists
  if (socketInstance) {
    console.log('🔄 Disconnecting existing socket...');
    socketInstance.disconnect();
    socketInstance = null;
  }

  // Create new socket connection
  const socket = io(SOCKET_URL, {
    auth: {
      token,
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: Infinity,
    reconnectionDelayMax: 5000,
  });

  socketInstance = socket;

  // Connection confirmation
  socket.on('connect', () => {
    console.log('✅ Socket connected to notification server');
  });

  socket.on('connected', (data) => {
    console.log('✅ Socket authenticated:', data);
    console.log(`📡 Active notification listeners: ${notificationCallbacks.size}`);
  });

  // Listen for new notifications and notify all callbacks
  socket.on('new_notification', (data) => {
    console.log('🔔 New notification received via WebSocket:', data);
    console.log(`📢 Broadcasting to ${notificationCallbacks.size} listeners`);
    
    // Call all registered callbacks immediately
    notificationCallbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error('❌ Error in notification callback:', error);
      }
    });
  });

  // Handle disconnection
  socket.on('disconnect', (reason) => {
    console.log('⚠️ Socket disconnected:', reason);
  });

  // Handle reconnection
  socket.on('reconnect', (attemptNumber) => {
    console.log('✅ Socket reconnected after', attemptNumber, 'attempts');
  });

  // Handle errors
  socket.on('error', (error) => {
    console.error('❌ Socket error:', error);
  });

  socket.on('connect_error', (error) => {
    console.error('❌ Socket connection error:', error);
  });

  return socket;
};

// Subscribe to notifications
export const subscribeToNotifications = (callback: (data: any) => void) => {
  notificationCallbacks.add(callback);
  
  // Initialize socket if not already connected
  if (!socketInstance?.connected) {
    initializeSocket();
  }
  
  // Return unsubscribe function
  return () => {
    notificationCallbacks.delete(callback);
  };
};

// Get current socket instance
export const getSocket = () => {
  if (!socketInstance?.connected) {
    initializeSocket();
  }
  return socketInstance;
};

// Disconnect socket
export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    notificationCallbacks.clear();
  }
};

