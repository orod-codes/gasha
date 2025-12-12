// Step 1: Import all necessary dependencies
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { StatCard } from '@/components/cards/StatCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  Package, FileText, Clock, CheckCircle, Users, Shield, 
  TrendingUp, Activity, AlertTriangle, Building2, Settings, Loader2, XCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, LineChart, Line } from 'recharts';
import { dashboardAPI } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';
import { toast } from 'sonner';

// Step 2: Define TypeScript interface for the dashboard data structure
interface SuperAdminDashboardData {
  overview?: {
    totalRequests?: number;
    completedRequests?: number;
    rejectedRequests?: number;
    inProgressRequests?: number;
    completionRate?: string | number;
    staffCount?: number;
    adminCount?: number;
  };
  recentActivity?: any[];
  recentRequests?: any[];
  requestsByStatus?: Record<string, number>;
  requestsByStage?: Record<string, number>;
  requestsByProduct?: any[];
  requestsOverTime?: any[];
}

// Step 3: Create the main component function
const SuperAdminDashboard = () => {
  // Step 4: Initialize navigation hook
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  // Step 5: Fetch dashboard data using React Query
  const { data: dashboardData, isLoading, error } = useQuery<SuperAdminDashboardData>({
    queryKey: ['super-admin-dashboard'],
    queryFn: async () => {
      const data = await dashboardAPI.getSuperAdminDashboard();
      return data as SuperAdminDashboardData;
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
      queryClient.invalidateQueries({ queryKey: ['super-admin-dashboard'] });
    }
  };

  // Connect to WebSocket for real-time notifications
  useSocket(handleNewNotification);

  // Step 6: Handle loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Step 7: Handle error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <AlertTriangle className="h-12 w-12 text-destructive" />
        <p className="text-lg font-medium">Failed to load dashboard data</p>
        <p className="text-sm text-muted-foreground">Please try refreshing the page</p>
      </div>
    );
  }

  // Step 8: Extract and destructure data from API response
  const overview = (dashboardData as SuperAdminDashboardData)?.overview || {};
  const recentActivity = (dashboardData as SuperAdminDashboardData)?.recentActivity || [];
  const recentRequests = (dashboardData as SuperAdminDashboardData)?.recentRequests || [];
  const requestsByStatus = (dashboardData as SuperAdminDashboardData)?.requestsByStatus || {};
  const requestsByStage = (dashboardData as SuperAdminDashboardData)?.requestsByStage || {};
  const requestsByProduct = (dashboardData as SuperAdminDashboardData)?.requestsByProduct || [];
  const requestsOverTime = (dashboardData as SuperAdminDashboardData)?.requestsOverTime || [];

  // Step 9: Transform department data for charts
  const departmentStats = [
    { 
      name: 'Marketing', 
      pending: requestsByStage.marketing || 0, 
      completed: requestsByStatus.marketing_approved || 0,
      rejected: requestsByStatus.marketing_rejected || 0,
      color: 'hsl(var(--chart-1))' 
    },
    { 
      name: 'Contract', 
      pending: requestsByStage.contract || 0, 
      completed: requestsByStatus.contract_approved || 0,
      rejected: requestsByStatus.contract_rejected || 0,
      color: 'hsl(var(--chart-2))' 
    },
    { 
      name: 'Technical', 
      pending: requestsByStage.technical || 0, 
      completed: requestsByStatus.technical_completed || 0,
      rejected: requestsByStatus.technical_rejected || 0,
      color: 'hsl(var(--chart-3))' 
    },
  ];

  // Step 10: Prepare user role distribution data for pie chart
  const roleDistribution = [
    { name: 'Super Admin', value: 1, color: 'hsl(var(--chart-1))' },
    { name: 'Admins', value: overview.adminCount || 0, color: 'hsl(var(--chart-2))' },
    { name: 'Staff', value: overview.staffCount || 0, color: 'hsl(var(--chart-3))' },
  ];

  // Step 11: Format requests over time data for line chart
  const formattedRequestsOverTime = requestsOverTime.map((item: any) => ({
    date: format(new Date(item._id.year, item._id.month - 1, item._id.day), 'MMM d'),
    count: item.count,
  }));

  // Step 12: Get top 5 products
  const topProducts = requestsByProduct.slice(0, 5).map((item: any) => ({
    name: item.productName || 'Unknown',
    count: item.count,
  }));

  // Step 13: Filter SLA alerts (pending requests)
  const slaAlerts = recentRequests.filter((r: any) => 
    (r.status && r.status.includes('pending')) || r.status === 'submitted'
  ).slice(0, 5);

  // Step 14: Return the JSX structure
  return (
    <div className="space-y-6">
      {/* Step 15: Header section with title and settings button */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            Super Admin Dashboard
          </h1>
          <p className="text-muted-foreground">Complete system overview and management.</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/admin/settings')}>
          <Settings className="mr-2 h-4 w-4" />
          System Settings
        </Button>
      </motion.div>

      {/* Step 16: Primary statistics cards (4 cards in a grid) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Requests" 
          value={overview.totalRequests || 0} 
          icon={FileText}
          trend={overview.totalRequests > 0 ? { value: 5, positive: true } : undefined}
        />
        <StatCard 
          title="Completed" 
          value={overview.completedRequests || 0} 
          icon={CheckCircle}
          trend={overview.completedRequests > 0 ? { value: 12, positive: true } : undefined}
        />
        <StatCard 
          title="In Progress" 
          value={overview.inProgressRequests || 0} 
          icon={Clock}
          subtitle="Active requests"
        />
        <StatCard 
          title="Active Users" 
          value={(overview.adminCount || 0) + (overview.staffCount || 0)} 
          icon={Users} 
          subtitle={`${overview.adminCount || 0} Admins, ${overview.staffCount || 0} Staff`}
        />
      </div>

      {/* Step 17: Secondary statistics cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Rejected" 
          value={overview.rejectedRequests || 0} 
          icon={XCircle}
        />
        <StatCard 
          title="Completion Rate" 
          value={`${overview.completionRate || 0}%`} 
          icon={TrendingUp}
        />
        <StatCard 
          title="Admins" 
          value={overview.adminCount || 0} 
          icon={Shield}
        />
        <StatCard 
          title="Staff Members" 
          value={overview.staffCount || 0} 
          icon={Users}
        />
      </div>

      {/* Step 18: Department Performance and User Distribution charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Department Performance Bar Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Department Performance
            </CardTitle>
            <CardDescription>Requests by department status</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={departmentStats}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pending" name="Pending" fill="hsl(var(--chart-4))" />
                <Bar dataKey="completed" name="Completed" fill="hsl(var(--chart-2))" />
                <Bar dataKey="rejected" name="Rejected" fill="hsl(var(--destructive))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* User Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              User Distribution
            </CardTitle>
            <CardDescription>Users by role type</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={roleDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {roleDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Step 19: Requests Over Time and Top Products */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Requests Over Time Line Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Requests Over Time
            </CardTitle>
            <CardDescription>Last 30 days request trends</CardDescription>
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

        {/* Top Products List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Top Products
            </CardTitle>
            <CardDescription>Most requested products</CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length > 0 ? (
              <div className="space-y-4">
                {topProducts.map((product, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="font-medium">{product.name}</p>
                      <Progress value={(product.count / (topProducts[0]?.count || 1)) * 100} className="mt-2 h-2" />
                    </div>
                    <Badge variant="secondary" className="ml-4">
                      {product.count}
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

      {/* Step 20: SLA Alerts and System Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* SLA Alerts Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              SLA Alerts
            </CardTitle>
            <CardDescription>Requests approaching or exceeding SLA</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {slaAlerts.length > 0 ? (
                slaAlerts.map((request: any) => (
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
                      <Badge variant={request.status?.includes('pending') ? 'warning' : 'secondary'}>
                        {request.status?.replace(/_/g, ' ') || 'Pending'}
                      </Badge>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {format(new Date(request.submittedAt || request.createdAt), 'MMM d, h:mm a')}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No SLA alerts</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* System Activity Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  System Activity
                </CardTitle>
                <CardDescription>Latest actions across all departments</CardDescription>
              </div>
              <Badge variant="secondary" className="cursor-pointer" onClick={() => navigate('/admin/activity')}>
                View All
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity.length > 0 ? (
                recentActivity.map((log, index) => (
                  <motion.div
                    key={log.id || log._id || index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="flex gap-3"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm">
                        <span className="font-medium">{log.performedBy?.name || 'System'}</span>{' '}
                        <span className="text-muted-foreground">{log.action?.toLowerCase() || 'performed action'}</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {format(new Date(log.timestamp || log.createdAt), 'MMM d, h:mm a')}
                      </p>
                    </div>
                  </motion.div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// Step 21: Export the component
export default SuperAdminDashboard;
