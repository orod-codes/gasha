import { NavLink } from '@/components/NavLink';
import {
  LayoutDashboard,
  Package,
  FileText,
  Users,
  Settings,
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Inbox,
  UserCog,
  MessageSquare,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsAPI } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { useNavigate } from 'react-router-dom';

interface AdminSidebarProps {
  onCollapseChange?: (collapsed: boolean) => void;
}

export function AdminSidebar({ onCollapseChange }: AdminSidebarProps = {}) {
  const [collapsed, setCollapsed] = useState(false);
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const handleToggle = () => {
    const newCollapsed = !collapsed;
    setCollapsed(newCollapsed);
    onCollapseChange?.(newCollapsed);
  };
  
  const isSuperAdmin = user?.role === 'super_admin';
  const isAdmin = user?.role?.includes('_admin') || isSuperAdmin;
  const isStaff = user?.role?.includes('_staff');
  
  const getDepartment = () => {
    if (!user?.role) return null;
    if (user.role.includes('marketing')) return 'marketing';
    if (user.role.includes('contract')) return 'contract';
    if (user.role.includes('technical')) return 'technical';
    return null;
  };
  
  const department = getDepartment();

  // Fetch unread notification count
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

  // Real-time notification handler for sidebar badge
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      const notification = data.data;
      
      // Play sound and show toast for new unread notifications
      if (!notification.isRead) {
        try {
          playNotificationSound();
        } catch (error) {
          console.warn('Could not play notification sound:', error);
        }
        
        // Show toast notification
        toast.info(notification.title || 'New notification', {
          description: notification.message,
          duration: 5000,
        });
      }
      
      // Update unread count immediately (only if notification is unread)
      if (!notification.isRead) {
        queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
          const currentCount = typeof oldCount === 'number' ? oldCount : 0;
          return currentCount + 1;
        });
      }
      
      // Always refetch after a short delay to ensure accuracy
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      }, 500);
    }
  };

  // Connect to WebSocket for real-time updates
  useSocket(handleNewNotification);

  // Navigation items based on role
  const getNavItems = () => {
    if (isSuperAdmin) {
      return [
        { title: 'Dashboard', icon: LayoutDashboard, href: '/admin' },
        { title: 'Requests', icon: FileText, href: '/admin/requests' },
        { title: 'Products', icon: Package, href: '/admin/products' },
        { title: 'Users', icon: Users, href: '/admin/users' },
        { title: 'Activity', icon: Activity, href: '/admin/activity' },
        { title: 'Reports', icon: BarChart3, href: '/admin/reports' },
        { title: 'Notifications', icon: Bell, href: '/admin/notifications' },
        { title: 'Testimonials', icon: MessageSquare, href: '/admin/testimonials' },
        { title: 'Settings', icon: Settings, href: '/admin/settings' },
      ];
    }
    
    if (isAdmin) {
      const deptTitle = department ? department.charAt(0).toUpperCase() + department.slice(1) : '';
      return [
        { title: 'Dashboard', icon: LayoutDashboard, href: '/admin' },
        { title: `${deptTitle} Requests`, icon: FileText, href: '/admin/requests' },
        { title: 'Products', icon: Package, href: '/admin/products' },
        { title: 'Staff', icon: UserCog, href: '/admin/users' },
        { title: 'Activity', icon: Activity, href: '/admin/activity' },
        { title: 'Notifications', icon: Bell, href: '/admin/notifications' },
      ];
    }

    // Staff
    return [
      { title: 'My Dashboard', icon: LayoutDashboard, href: '/admin' },
      { title: 'My Queue', icon: Inbox, href: '/admin/requests' },
      { title: 'Products', icon: Package, href: '/admin/products' },
      { title: 'Notifications', icon: Bell, href: '/admin/notifications' },
    ];
  };

  const navItems = getNavItems();

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-50 flex h-screen flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary">
              <Package className="h-4 w-4 text-sidebar-primary-foreground" />
            </div>
            <span className="font-semibold text-sidebar-foreground">INSA</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent"
          onClick={handleToggle}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
        {navItems.map((item) => {
          const isNotifications = item.href === '/admin/notifications';
          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/admin'}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent relative',
                collapsed && 'justify-center px-2'
              )}
              activeClassName="bg-sidebar-accent text-sidebar-primary"
            >
              <div className="relative">
                <item.icon className="h-5 w-5 shrink-0" />
                {isNotifications && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>
              {!collapsed && (
                <span className="flex-1">{item.title}</span>
              )}
              {!collapsed && isNotifications && unreadCount > 0 && (
                <Badge variant="destructive" className="ml-auto h-5 min-w-5 px-1.5 text-[10px]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Badge>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-2">
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent',
            collapsed && 'justify-center px-2'
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
