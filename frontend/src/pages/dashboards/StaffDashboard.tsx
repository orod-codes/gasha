import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StatCard } from '@/components/cards/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  FileText, Clock, CheckCircle, XCircle, Timer,
  AlertTriangle, Inbox, Eye, CheckSquare, Loader2, Bell, Zap, Sparkles
} from 'lucide-react';
import { format, differenceInHours } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Department } from '@/types';
import { dashboardAPI, workflowAPI } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';
import { toast } from 'sonner';

interface StaffDashboardData {
  overview?: {
    totalHandled?: number;
    completedCount?: number;
    availableCount?: number;
    unreadNotifications?: number;
    recentAssigned?: number;
  };
  myAssignedRequests?: any[];
  availableRequests?: any[];
  myRequestsByStatus?: Record<string, number>;
  requestsByProduct?: any[];
  recentNotifications?: any[];
}

const departmentConfig: Record<Department, { title: string; action: string }> = {
  marketing: { title: 'Marketing', action: 'Review & Validate' },
  contract: { title: 'Contract', action: 'Contract Review' },
  technical: { title: 'Technical', action: 'Technical Implementation' },
};

const StaffDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const department = (user?.department || 'marketing') as Department;
  const config = departmentConfig[department];

  const { data: dashboardData, isLoading, error } = useQuery<StaffDashboardData>({
    queryKey: ['staff-dashboard', department],
    queryFn: async () => {
      const data = await dashboardAPI.getStaffDashboard();
      return data as StaffDashboardData;
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });

  // Track previous available count to detect new requests
  const previousAvailableCount = useRef(0);
  const previousQueueCount = useRef(0);

  // Real-time notification handler - IMMEDIATE with sound
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      const notification = data.data;
      
      // Check if it's a new request notification (available to claim or assigned)
      const isNewRequest = notification.type === 'new_request' || 
                          notification.type === 'request_assigned' ||
                          notification.title?.toLowerCase().includes('available') ||
                          notification.title?.toLowerCase().includes('assigned') ||
                          notification.title?.toLowerCase().includes('new request');
      
      // IMMEDIATELY play sound for new request notifications (customer sent request)
      if (isNewRequest) {
        // Play sound IMMEDIATELY - don't wait for anything
        try {
          playNotificationSound();
        } catch (error) {
          console.warn('Could not play notification sound:', error);
        }
        
        // Play sound again after short delay for emphasis
        setTimeout(() => {
          try {
            playNotificationSound();
          } catch (e) {
            // Ignore second sound error
          }
        }, 400);
        
        // Show IMMEDIATE prominent toast notification
        toast.success(notification.title || '🎯 NEW REQUEST FROM CUSTOMER!', {
          description: notification.message || 'A new customer request is available to claim! Be the first!',
          duration: 10000, // Show for 10 seconds
          action: {
            label: 'Claim Now →',
            onClick: () => navigate('/admin/requests?availableOnly=true'),
          },
          style: {
            fontSize: '16px',
            fontWeight: 'bold',
          },
        });
        
        // Immediately refresh dashboard to update badges
        queryClient.invalidateQueries({ queryKey: ['staff-dashboard', department] });
      } else {
        // Play sound for other notifications too
        try {
          playNotificationSound();
        } catch (error) {
          console.warn('Could not play notification sound:', error);
        }
        
        toast.info(notification.title || 'New notification', {
          description: notification.message,
          duration: 5000,
        });
      }

      // Invalidate dashboard data to refresh immediately (this updates the badges)
      queryClient.invalidateQueries({ queryKey: ['staff-dashboard', department] });
      
      // Also update unread count immediately if notification is unread
      if (!notification.isRead) {
        queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
          return (oldCount || 0) + 1;
        });
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      }
    }
  };

  // Connect to WebSocket for real-time notifications
  useSocket(handleNewNotification);

  const overview = dashboardData?.overview || {};
  const myAssignedRequests = dashboardData?.myAssignedRequests || [];
  const availableRequests = dashboardData?.availableRequests || [];
  const myRequestsByStatus = dashboardData?.myRequestsByStatus || {};
  const requestsByProduct = dashboardData?.requestsByProduct || [];
  const recentNotifications = dashboardData?.recentNotifications || [];

  // Monitor for new available requests (polling fallback + real-time)
  useEffect(() => {
    if (isLoading || !dashboardData) {
      // Initialize refs on first load
      if (dashboardData) {
        previousAvailableCount.current = dashboardData?.overview?.availableCount || 0;
        previousQueueCount.current = dashboardData?.myAssignedRequests?.length || 0;
      }
      return;
    }

    const currentAvailable = overview.availableCount || 0;
    const currentQueue = myAssignedRequests.length;
    
    // Check if new requests became available
    if (currentAvailable > previousAvailableCount.current && previousAvailableCount.current > 0) {
      const newCount = currentAvailable - previousAvailableCount.current;
      try {
        playNotificationSound();
      } catch (error) {
        console.warn('Could not play notification sound:', error);
      }
      toast.success(`🎯 ${newCount} New Request${newCount > 1 ? 's' : ''} Available!`, {
        description: 'New requests are available to claim. Be the first!',
        duration: 7000,
        action: {
          label: 'Claim Now',
          onClick: () => navigate('/admin/requests?availableOnly=true'),
        },
      });
    }
    previousAvailableCount.current = currentAvailable;
    
    // Check if new requests were assigned to queue
    if (currentQueue > previousQueueCount.current && previousQueueCount.current > 0) {
      const newCount = currentQueue - previousQueueCount.current;
      try {
        playNotificationSound();
      } catch (error) {
        console.warn('Could not play notification sound:', error);
      }
      toast.info(`📥 ${newCount} New Request${newCount > 1 ? 's' : ''} in Your Queue`, {
        description: 'You have new requests assigned to your queue.',
        duration: 7000,
        action: {
          label: 'View Queue',
          onClick: () => navigate('/admin/requests'),
        },
      });
    }
    previousQueueCount.current = currentQueue;
  }, [overview.availableCount, myAssignedRequests.length, isLoading, dashboardData, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <AlertTriangle className="h-12 w-12 text-destructive" />
        <p className="text-lg font-medium">Failed to load dashboard data</p>
        <p className="text-sm text-muted-foreground">Please try refreshing the page</p>
      </div>
    );
  }

  // Calculate completed today
  const completedToday = myAssignedRequests.filter((r: any) => {
    const completedStatus = department === 'technical' ? 'technical_completed' : `${department}_approved`;
    if (r.status === completedStatus) {
      const completedAt = r.updatedAt || r.submittedAt;
      if (completedAt) {
        return differenceInHours(new Date(), new Date(completedAt)) < 24;
      }
    }
    return false;
  });

  // Calculate overdue requests (requests that are pending and past SLA)
  const overdueRequests = myAssignedRequests.filter((r: any) => {
    const pendingStatus = `${department}_pending`;
    if (r.status === pendingStatus || r.status === 'submitted') {
      // Check if request is older than expected SLA (e.g., 48 hours)
      const requestAge = differenceInHours(new Date(), new Date(r.submittedAt || r.createdAt));
      return requestAge > 48; // Adjust based on your SLA requirements
    }
    return false;
  });

  const totalTasks = myAssignedRequests.length + completedToday.length;
  const completionRate = totalTasks > 0 
    ? Math.round((completedToday.length / totalTasks) * 100)
    : 0;

  const handleClaimRequest = async (requestId: string) => {
    try {
      await workflowAPI.claimRequest(requestId);
      // Refetch dashboard data
      window.location.reload();
    } catch (error) {
      console.error('Failed to claim request:', error);
    }
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold">{config.title} Staff Dashboard</h1>
          <p className="text-muted-foreground">Your assigned tasks and requests.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Real-time notification indicators - NEW REQUESTS AVAILABLE */}
          {(overview.availableCount || 0) > 0 && (
            <motion.div
              animate={{ 
                scale: [1, 1.15, 1],
                rotate: [0, 5, -5, 0]
              }}
              transition={{ 
                repeat: Infinity, 
                duration: 2,
                ease: "easeInOut"
              }}
            >
              <Badge 
                variant="default" 
                className="cursor-pointer bg-primary hover:bg-primary/90 shadow-lg shadow-primary/50" 
                onClick={() => navigate('/admin/requests?availableOnly=true')}
              >
                <Sparkles className="mr-1 h-4 w-4 animate-pulse" />
                <span className="font-semibold">{overview.availableCount}</span>
                <span className="ml-1">New Available</span>
              </Badge>
            </motion.div>
          )}
          {/* NEW REQUESTS IN QUEUE */}
          {myAssignedRequests.length > 0 && (
            <Badge 
              variant="secondary" 
              className="cursor-pointer hover:bg-secondary/80" 
              onClick={() => navigate('/admin/requests')}
            >
              <Zap className="mr-1 h-3 w-3" />
              {myAssignedRequests.length} In Queue
            </Badge>
          )}
          {/* UNREAD NOTIFICATIONS */}
          {overview.unreadNotifications > 0 && (
            <motion.div
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <Badge variant="destructive" className="cursor-pointer shadow-lg" onClick={() => navigate('/admin/notifications')}>
                <Bell className="mr-1 h-3 w-3" />
                {overview.unreadNotifications} new
              </Badge>
            </motion.div>
          )}
          <Badge variant="outline" className="text-sm">
            <Clock className="mr-1 h-3 w-3" />
            {format(new Date(), 'EEEE, MMM d')}
          </Badge>
        </div>
      </motion.div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="My Queue" 
          value={myAssignedRequests.length} 
          icon={Inbox} 
          subtitle="Awaiting your action" 
        />
        <StatCard 
          title="Completed Today" 
          value={completedToday.length} 
          icon={CheckCircle} 
          trend={completedToday.length > 0 ? { value: completedToday.length, positive: true } : undefined}
        />
        <StatCard 
          title="Overdue" 
          value={overdueRequests.length} 
          icon={AlertTriangle} 
          subtitle={overdueRequests.length > 0 ? 'Needs attention!' : 'All on track'} 
        />
        <StatCard 
          title="Available" 
          value={overview.availableCount || 0} 
          icon={FileText} 
          subtitle="Requests to claim" 
        />
      </div>

      {/* Today's Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-5 w-5" />
            Today's Progress
          </CardTitle>
          <CardDescription>Track your daily performance</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span>Tasks Completed</span>
              <span className="font-medium">{completedToday.length} / {totalTasks}</span>
            </div>
            <Progress value={completionRate} className="h-3" />
            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-3">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <div>
                  <p className="text-lg font-bold">{overview.completedCount || 0}</p>
                  <p className="text-xs text-muted-foreground">Approved</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-yellow-500/10 p-3">
                <Clock className="h-5 w-5 text-yellow-500" />
                <div>
                  <p className="text-lg font-bold">{myAssignedRequests.length}</p>
                  <p className="text-xs text-muted-foreground">Pending</p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3">
                <XCircle className="h-5 w-5 text-red-500" />
                <div>
                  <p className="text-lg font-bold">{myRequestsByStatus[`${department}_rejected`] || 0}</p>
                  <p className="text-xs text-muted-foreground">Rejected</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* My Task Queue */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Inbox className="h-5 w-5" />
                  My Task Queue
                </CardTitle>
                <CardDescription>Requests awaiting your {config.action.toLowerCase()}</CardDescription>
              </div>
              <Badge variant="secondary">{myAssignedRequests.length} pending</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {myAssignedRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckSquare className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">All caught up!</p>
                <p className="text-sm text-muted-foreground">No pending requests in your queue.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {myAssignedRequests.slice(0, 5).map((request: any, index: number) => {
                  const isOverdue = overdueRequests.some((r: any) => 
                    (r._id || r.id) === (request._id || request.id)
                  );
                  const requestAge = differenceInHours(
                    new Date(), 
                    new Date(request.submittedAt || request.createdAt)
                  );

                  return (
                    <motion.div
                      key={request._id || request.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`rounded-lg border p-4 transition-colors hover:bg-muted/50 ${
                        isOverdue ? 'border-red-500/50 bg-red-500/5' : 'border-border'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{request.requestId}</p>
                            {isOverdue && (
                              <Badge variant="destructive" className="text-xs">OVERDUE</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{request.customerName}</p>
                          <p className="text-sm text-muted-foreground">{request.customerEmail}</p>
                          {request.product && (
                            <Badge variant="outline" className="text-xs mt-1">
                              {typeof request.product === 'object' ? request.product.name : request.product}
                            </Badge>
                          )}
                        </div>
                        <div className="text-right space-y-2">
                          {!isOverdue && requestAge > 0 && (
                            <p className="text-xs text-muted-foreground">
                              {requestAge}h ago
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Submitted {format(new Date(request.submittedAt || request.createdAt), 'MMM d, h:mm a')}
                          </p>
                          <div className="flex gap-2 justify-end pt-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => navigate('/admin/requests')}
                            >
                              <Eye className="mr-1 h-3 w-3" />
                              View
                            </Button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {myAssignedRequests.length > 5 && (
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => navigate('/admin/requests')}
                  >
                    View All {myAssignedRequests.length} Requests
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Available Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Available Requests
            </CardTitle>
            <CardDescription>Requests you can claim</CardDescription>
          </CardHeader>
          <CardContent>
            {availableRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-lg font-medium">No available requests</p>
                <p className="text-sm text-muted-foreground">All requests have been assigned.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {availableRequests.slice(0, 5).map((request: any, index: number) => (
                  <motion.div
                    key={request._id || request.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="rounded-lg border border-border p-4 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <p className="font-medium">{request.requestId}</p>
                        <p className="text-sm text-muted-foreground">{request.customerName}</p>
                        {request.product && (
                          <Badge variant="outline" className="text-xs mt-1">
                            {typeof request.product === 'object' ? request.product.name : request.product}
                          </Badge>
                        )}
                      </div>
                      <div className="text-right space-y-2">
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(request.submittedAt || request.createdAt), 'MMM d, h:mm a')}
                        </p>
                        <Button 
                          size="sm" 
                          onClick={() => handleClaimRequest(request._id || request.id)}
                        >
                          Claim
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
                {availableRequests.length > 5 && (
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => navigate('/admin/requests?availableOnly=true')}
                  >
                    View All {availableRequests.length} Available
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Products & Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* My Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              My Products
            </CardTitle>
            <CardDescription>Products you've handled</CardDescription>
          </CardHeader>
          <CardContent>
            {requestsByProduct.length > 0 ? (
              <div className="space-y-3">
                {requestsByProduct.slice(0, 5).map((item: any, index: number) => (
                  <div key={index} className="flex items-center justify-between rounded-lg border border-border p-3">
                    <div className="flex-1">
                      <p className="font-medium">{item.productName || 'Unknown'}</p>
                      <Progress 
                        value={(item.count / (requestsByProduct[0]?.count || 1)) * 100} 
                        className="mt-2 h-2" 
                      />
                    </div>
                    <Badge variant="secondary" className="ml-4">
                      {item.count}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">No product data available</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Notifications */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5" />
                  Recent Notifications
                </CardTitle>
                <CardDescription>Latest updates and alerts</CardDescription>
              </div>
              <Badge variant="secondary" className="cursor-pointer" onClick={() => navigate('/admin/notifications')}>
                View All
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {recentNotifications.length > 0 ? (
              <div className="space-y-3">
                {recentNotifications.slice(0, 5).map((notification: any) => (
                  <div 
                    key={notification._id || notification.id}
                    className={`rounded-lg border p-3 cursor-pointer hover:bg-muted/50 transition-colors ${
                      !notification.isRead ? 'border-primary/50 bg-primary/5' : 'border-border'
                    }`}
                    onClick={() => navigate('/admin/notifications')}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{notification.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">{notification.message}</p>
                        {notification.request && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Request: {notification.request.requestId}
                          </p>
                        )}
                      </div>
                      {!notification.isRead && (
                        <div className="h-2 w-2 rounded-full bg-primary ml-2" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      {format(new Date(notification.createdAt), 'MMM d, h:mm a')}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">No notifications</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StaffDashboard;
