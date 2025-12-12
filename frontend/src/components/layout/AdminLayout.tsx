import { Outlet, useNavigate } from 'react-router-dom';
import { AdminSidebar } from './AdminSidebar';
import { Bell, Search, User, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsAPI } from '@/lib/api';
import { useState } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const queryClient = useQueryClient();

  const { data: unreadCountData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const response = await notificationsAPI.getUnreadCount();
      // Handle both direct number and object with count property
      if (typeof response === 'number') {
        return response;
      }
      return (response as any)?.count || 0;
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });
  
  const unreadCount = typeof unreadCountData === 'number' ? unreadCountData : 0;

  // Real-time notification handler - Telegram-style instant notifications
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      const notification = data.data;
      
      // Check if it's a new request from customer
      const isNewRequest = notification.type === 'new_request' || 
                          notification.title?.toLowerCase().includes('available') ||
                          notification.title?.toLowerCase().includes('new request');
      
      // IMMEDIATELY play sound for ALL unread notifications (like Telegram)
      if (!notification.isRead) {
        try {
          // Play sound IMMEDIATELY - don't wait
          playNotificationSound();
          
          // For new requests, play sound twice for emphasis
          if (isNewRequest) {
            setTimeout(() => {
              try {
                playNotificationSound();
              } catch (e) {
                // Ignore
              }
            }, 400);
          }
        } catch (error) {
          console.warn('Could not play notification sound:', error);
        }
        
        // Show Telegram-style notification IMMEDIATELY
        if (isNewRequest) {
          // Prominent notification for new customer requests
          toast.success(notification.title || '🔔 NEW REQUEST!', {
            description: notification.message || 'A customer sent a new request!',
            duration: 8000,
            action: {
              label: 'View →',
              onClick: () => navigate('/admin/requests?availableOnly=true'),
            },
            style: {
              background: 'hsl(var(--primary))',
              color: 'hsl(var(--primary-foreground))',
              border: '2px solid hsl(var(--primary))',
              fontSize: '15px',
              fontWeight: '600',
            },
          });
        } else {
          // Regular notification for other updates
          toast.info(notification.title || '📬 New Notification', {
            description: notification.message,
            duration: 6000,
            action: {
              label: 'Open',
              onClick: () => navigate('/admin/notifications'),
            },
          });
        }
      }
      
      // Update unread count IMMEDIATELY (like Telegram badge)
      if (!notification.isRead) {
        queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
          const currentCount = typeof oldCount === 'number' ? oldCount : 0;
          const newCount = currentCount + 1;
          return newCount;
        });
      }
      
      // Refresh notifications list after short delay
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }, 300);
    }
  };

  // Connect to WebSocket for real-time updates
  useSocket(handleNewNotification);

  // Also listen for when notifications are marked as read (from Notifications page)
  // This will be handled by query invalidation when mark as read is called

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AdminSidebar onCollapseChange={setSidebarCollapsed} />
      <div 
        className="flex flex-1 flex-col h-screen transition-all duration-300"
        style={{ marginLeft: sidebarCollapsed ? '64px' : '256px' }}
      >
        <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/80 px-6 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search requests, products..."
                className="w-64 pl-9"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              className="relative"
              onClick={() => navigate('/admin/notifications')}
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-medium text-accent-foreground">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="flex items-center gap-3 rounded-lg bg-secondary px-3 py-1.5 cursor-pointer hover:bg-secondary/80">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
                    <User className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-sm font-medium">{user?.name || 'User'}</p>
                    <p className="text-xs text-muted-foreground">
                      {user?.role?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Admin'}
                    </p>
                  </div>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
                  Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
