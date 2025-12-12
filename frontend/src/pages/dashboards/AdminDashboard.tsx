import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StatCard } from '@/components/cards/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { 
  FileText, Clock, CheckCircle, Users, UserPlus,
  Activity, AlertTriangle, TrendingUp, Loader2, XCircle, ArrowRight
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Department } from '@/types';
import { dashboardAPI } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';

interface AdminDashboardData {
  department?: string;
  overview?: {
    totalRequests?: number;
    availableRequests?: number;
    assignedRequests?: number;
    staffCount?: number;
  };
  recentRequests?: any[];
  staffPerformance?: any[];
  departmentStaff?: any[];
  requestsByStatus?: Record<string, number>;
  requestsByProduct?: any[];
  requestsOverTime?: any[];
  summary?: {
    totalInDepartment?: number;
    approved?: number;
    rejected?: number;
    pending?: number;
  };
}

const departmentConfig: Record<Department, { title: string; color: string }> = {
  marketing: { title: 'Marketing', color: 'hsl(var(--chart-1))' },
  contract: { title: 'Contract', color: 'hsl(var(--chart-2))' },
  technical: { title: 'Technical', color: 'hsl(var(--chart-3))' },
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const department = (user?.department || 'marketing') as Department;
  const config = departmentConfig[department];

  const { data: dashboardData, isLoading, error } = useQuery<AdminDashboardData>({
    queryKey: ['admin-dashboard', department],
    queryFn: async () => {
      const data = await dashboardAPI.getAdminDashboard();
      return data as AdminDashboardData;
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });


  // Real-time notification handler
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      // Play sound
      try {
        playNotificationSound();
      } catch (error) {
        console.warn('Could not play notification sound:', error);
      }
      
      // Show toast
      toast.info(data.data.title || 'New notification', {
        description: data.data.message,
        duration: 5000,
      });

      // Invalidate dashboard data to refresh
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard', department] });
    }
  };

  // Connect to WebSocket for real-time notifications
  useSocket(handleNewNotification);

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

  const overview = (dashboardData as AdminDashboardData)?.overview || {};
  const recentRequests = (dashboardData as AdminDashboardData)?.recentRequests || [];
  const staffPerformance = (dashboardData as AdminDashboardData)?.staffPerformance || [];
  const departmentStaff = (dashboardData as AdminDashboardData)?.departmentStaff || [];
  const requestsByStatus = (dashboardData as AdminDashboardData)?.requestsByStatus || {};
  const requestsByProduct = (dashboardData as AdminDashboardData)?.requestsByProduct || [];
  const requestsOverTime = (dashboardData as AdminDashboardData)?.requestsOverTime || [];
  const summary = (dashboardData as AdminDashboardData)?.summary || {};

  // Use backend summary data (which includes ALL requests in department)
  const totalInDepartment = summary.totalInDepartment || overview.totalRequests || 0;
  const totalApproved = summary.approved || requestsByStatus[`${department}_approved`] || 0;
  const totalRejected = summary.rejected || requestsByStatus[`${department}_rejected`] || 0;
  const totalPending = summary.pending || 
    requestsByStatus[`${department}_pending`] || 
    requestsByStatus['submitted'] || 
    0;
  const totalProcessedByDepartment = totalApproved + totalRejected;

  // Calculate status breakdowns for filtering
  const pendingStatus = `${department}_pending`;
  const approvedStatus = department === 'technical' ? 'technical_completed' : `${department}_approved`;
  const rejectedStatus = `${department}_rejected`;

  // Filter recent requests by status
  const pendingRequests = recentRequests.filter((r: any) => 
    r.status === pendingStatus || r.status === 'submitted' || r.status === `${department}_pending`
  );
  const approvedRequests = recentRequests.filter((r: any) => 
    r.status === approvedStatus || r.status?.includes(`${department}_approved`)
  );
  const rejectedRequests = recentRequests.filter((r: any) => 
    r.status === rejectedStatus || r.status?.includes(`${department}_rejected`)
  );

  // Format requests over time for chart
  const formattedRequestsOverTime = requestsOverTime.map((item: any) => ({
    date: format(new Date(item._id.year, item._id.month - 1, item._id.day), 'MMM d'),
    count: item.count,
  }));


  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold">{config.title} Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage your department's workflow and staff.</p>
        </div>
        <Button onClick={() => navigate('/admin/users')}>
          <UserPlus className="mr-2 h-4 w-4" />
          Add Staff
        </Button>
      </motion.div>

      {/* Department Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Requests" 
          value={totalInDepartment || overview.totalRequests || 0} 
          icon={FileText} 
          subtitle={`All requests sent to ${config.title}`}
        />
        <StatCard 
          title="Approved" 
          value={totalApproved || 0} 
          icon={CheckCircle} 
          subtitle={`${totalInDepartment > 0 ? Math.round((totalApproved / totalInDepartment) * 100) : 0}% approval rate`}
        />
        <StatCard 
          title="Pending Review" 
          value={totalPending || overview.availableRequests || 0} 
          icon={Clock} 
          subtitle="Awaiting action" 
        />
        <StatCard 
          title="Rejected" 
          value={totalRejected || 0} 
          icon={XCircle} 
          subtitle={`${totalInDepartment > 0 ? Math.round((totalRejected / totalInDepartment) * 100) : 0}% rejection rate`}
        />
      </div>

      {/* Additional Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Processed" 
          value={totalProcessedByDepartment || 0} 
          icon={CheckCircle} 
          subtitle={`${totalApproved} approved + ${totalRejected} rejected`}
        />
        <StatCard 
          title="Available Requests" 
          value={overview.availableRequests || 0} 
          icon={Activity} 
          subtitle="Unassigned requests"
        />
        <StatCard 
          title="Assigned Requests" 
          value={overview.assignedRequests || 0} 
          icon={CheckCircle} 
          subtitle="In progress"
        />
        <StatCard 
          title="Department Staff" 
          value={overview.staffCount || 0} 
          icon={Users} 
          subtitle="Active members" 
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Staff Performance */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Staff Performance
                </CardTitle>
                <CardDescription>Team member metrics</CardDescription>
              </div>
              <Badge variant="secondary" className="cursor-pointer" onClick={() => navigate('/admin/users')}>
                Manage
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {staffPerformance.length > 0 ? (
                staffPerformance.slice(0, 5).map((perf: any) => {
                  const staff = perf.staff || {};
                  const approvalRate = perf.total > 0 
                    ? Math.round((perf.approved / perf.total) * 100)
                    : 0;
                  
                  return (
                    <div key={staff._id || staff.id} className="flex items-center gap-4 rounded-lg border border-border p-3">
                      <Avatar>
                        <AvatarFallback>
                          {staff.name ? staff.name.split(' ').map((n: string) => n[0]).join('') : 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium">{staff.name || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground">
                          {perf.total} tasks, {perf.approved} approved
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant={approvalRate >= 90 ? 'default' : 'secondary'}>
                          {approvalRate}% Rate
                        </Badge>
                        {perf.rejected > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {perf.rejected} rejected
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-center text-muted-foreground py-4">No staff performance data</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Pending Requests
            </CardTitle>
            <CardDescription>Requests awaiting department review</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingRequests.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No pending requests</p>
              ) : (
                pendingRequests.slice(0, 5).map((request: any) => (
                  <div 
                    key={request._id || request.id} 
                    className="flex items-center justify-between rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => navigate('/admin/requests')}
                  >
                    <div>
                      <p className="font-medium">{request.requestId}</p>
                      <p className="text-sm text-muted-foreground">{request.customerName}</p>
                      {request.product && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {typeof request.product === 'object' ? request.product.name : request.product}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <Badge variant="warning">Pending</Badge>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {format(new Date(request.submittedAt || request.createdAt), 'MMM d')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* All Marketing Department Activity */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                All {config.title} Department Activity
              </CardTitle>
              <CardDescription>
                Complete overview of all requests in the {config.title.toLowerCase()} department ({totalInDepartment || recentRequests.length} total)
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/admin/requests')}>
              View All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Recent Activity Table */}
            <div className="rounded-lg border border-border">
              <div className="p-4 border-b">
                <h3 className="font-semibold">Recent Requests</h3>
                <p className="text-sm text-muted-foreground">Latest activity in {config.title.toLowerCase()} department</p>
              </div>
              <div className="divide-y">
                {recentRequests.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground">
                    No requests found in {config.title.toLowerCase()} department
                  </div>
                ) : (
                  recentRequests.slice(0, 10).map((request: any) => {
                    const getStatusBadge = (status: string, currentStage: string) => {
                      // Check if this request was approved by this department (even if moved to next stage)
                      if (status === approvedStatus || status?.includes(`${department}_approved`)) {
                        const movedOn = currentStage !== department && status?.includes(`${department}_approved`);
                        return (
                          <div className="flex items-center gap-1">
                            <Badge variant="success">Approved</Badge>
                            {movedOn && (
                              <Badge variant="outline" className="text-xs">
                                → {currentStage}
                              </Badge>
                            )}
                          </div>
                        );
                      }
                      if (status === rejectedStatus || status?.includes(`${department}_rejected`)) {
                        return <Badge variant="destructive">Rejected</Badge>;
                      }
                      if (status === pendingStatus || status === 'submitted' || status?.includes(`${department}_pending`)) {
                        return <Badge variant="warning">Pending</Badge>;
                      }
                      // If request is in next stage but was processed by this department
                      if (currentStage !== department && (request[`${department}Decision`] || request[`assigned${department.charAt(0).toUpperCase() + department.slice(1)}Staff`])) {
                        return <Badge variant="secondary">Processed</Badge>;
                      }
                      return <Badge variant="secondary">{status}</Badge>;
                    };

                    return (
                      <div
                        key={request._id || request.id}
                        className="p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                        onClick={() => navigate(`/admin/requests`)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3">
                              <p className="font-medium font-mono text-sm">{request.requestId}</p>
                              {getStatusBadge(request.status, request.currentStage)}
                            </div>
                            <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
                              <span>{request.customerName}</span>
                              {request.product && (
                                <>
                                  <span>•</span>
                                  <span>{typeof request.product === 'object' ? request.product.name : request.product}</span>
                                </>
                              )}
                              {request[`assigned${department.charAt(0).toUpperCase() + department.slice(1)}Staff`] && (
                                <>
                                  <span>•</span>
                                  <span className="flex items-center gap-1">
                                    <Users className="h-3 w-3" />
                                    {typeof request[`assigned${department.charAt(0).toUpperCase() + department.slice(1)}Staff`] === 'object'
                                      ? request[`assigned${department.charAt(0).toUpperCase() + department.slice(1)}Staff`].name
                                      : 'Assigned'}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right text-sm text-muted-foreground">
                              {format(new Date(request.submittedAt || request.createdAt), 'MMM d, yyyy')}
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {recentRequests.length > 10 && (
                <div className="p-4 border-t text-center">
                  <Button variant="ghost" onClick={() => navigate('/admin/requests')}>
                    View All {totalInDepartment || recentRequests.length} Requests
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Requests Over Time & Products */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Requests Over Time
            </CardTitle>
            <CardDescription>Last 30 days request trends in {config.title.toLowerCase()}</CardDescription>
          </CardHeader>
          <CardContent>
            {formattedRequestsOverTime.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={formattedRequestsOverTime}>
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Top Products
            </CardTitle>
            <CardDescription>Most requested products in {config.title.toLowerCase()} department</CardDescription>
          </CardHeader>
          <CardContent>
            {requestsByProduct.length > 0 ? (
              <div className="space-y-4">
                {requestsByProduct.slice(0, 5).map((item: any, index: number) => (
                  <div key={index} className="flex items-center justify-between">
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
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                No product data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
