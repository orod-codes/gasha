import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { adminAPI, productsAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/cards/StatCard';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  FileText, 
  CheckCircle, 
  XCircle, 
  Clock, 
  TrendingUp, 
  Users, 
  Package, 
  BarChart3,
  Calendar,
  Filter,
  Download,
  Loader2,
  Building2
} from 'lucide-react';
import { format, subDays } from 'date-fns';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface ReportsData {
  totalRequests?: number;
  completedRequests?: number;
  rejectedRequests?: number;
  inProgressRequests?: number;
  completionRate?: string | number;
  avgProcessingTime?: string | number;
  byStage?: {
    marketing?: number;
    contract?: number;
    technical?: number;
    completed?: number;
  };
  byStatus?: Record<string, number>;
  byProduct?: Record<string, number>;
  byDepartment?: {
    marketing?: number;
    contract?: number;
    technical?: number;
  };
  requestsOverTime?: Array<{ date: string; count: number }>;
  staffPerformance?: {
    marketing?: Array<{
      staff: { _id: string; name: string; email: string };
      total: number;
      approved?: number;
      completed?: number;
      rejected: number;
    }>;
    contract?: Array<{
      staff: { _id: string; name: string; email: string };
      total: number;
      approved?: number;
      completed?: number;
      rejected: number;
    }>;
    technical?: Array<{
      staff: { _id: string; name: string; email: string };
      total: number;
      approved?: number;
      completed?: number;
      rejected: number;
    }>;
  };
}

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

const Reports = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const isAdmin = user?.role?.includes('_admin') || isSuperAdmin;
  
  // Default to last 30 days
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedProduct, setSelectedProduct] = useState('');

  // Fetch products for filter
  const { data: productsData } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const data = await productsAPI.getAll();
      return Array.isArray(data) ? data : [];
    },
  });

  const products = Array.isArray(productsData) ? productsData : [];

  // Fetch reports
  const { data: reportsData, isLoading, error, refetch } = useQuery<ReportsData>({
    queryKey: ['reports', startDate, endDate, selectedProduct],
    queryFn: async () => {
      try {
        const params: any = {};
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        if (selectedProduct) params.productId = selectedProduct;
        
        const response = await adminAPI.getReports(params);
        // Handle both direct response and nested data
        if (response && typeof response === 'object' && 'data' in response) {
          return (response as any).data || response;
        }
        return response || {};
      } catch (err: any) {
        console.error('Reports fetch error:', err);
        throw err; // Re-throw to let React Query handle it
      }
    },
    enabled: isAdmin,
    retry: 1,
  });

  const reports: ReportsData = (reportsData && typeof reportsData === 'object') ? reportsData : {};

  // Prepare chart data with safe defaults
  const requestsOverTimeData = Array.isArray(reports.requestsOverTime) 
    ? reports.requestsOverTime.map((item: any) => ({
        date: item.date || (item._id ? format(new Date(item._id.year || new Date().getFullYear(), (item._id.month || new Date().getMonth() + 1) - 1, item._id.day || new Date().getDate()), 'yyyy-MM-dd') : ''),
        count: item.count || 0
      }))
    : [];
  
  const productData = reports.byProduct && typeof reports.byProduct === 'object'
    ? Object.entries(reports.byProduct)
        .map(([name, count]) => ({ name: String(name), count: Number(count) || 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)
    : [];

  const stageData = reports.byStage && typeof reports.byStage === 'object'
    ? [
        { name: 'Marketing', value: Number(reports.byStage.marketing) || 0 },
        { name: 'Contract', value: Number(reports.byStage.contract) || 0 },
        { name: 'Technical', value: Number(reports.byStage.technical) || 0 },
        { name: 'Completed', value: Number(reports.byStage.completed) || 0 },
      ]
    : [];

  const statusData = reports.byStatus && typeof reports.byStatus === 'object'
    ? Object.entries(reports.byStatus)
        .map(([name, value]) => ({ 
          name: String(name).replace(/_/g, ' '), 
          value: Number(value) || 0 
        }))
        .filter(item => item.value > 0)
    : [];

  // Access control
  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg font-medium">Access Denied</p>
          <p className="text-sm text-muted-foreground">Only Admins can access reports.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 p-6">
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <div className="text-center text-destructive">
              <p className="font-medium text-lg">Error loading reports</p>
              <p className="text-sm text-muted-foreground mt-2">
                {(error as any)?.message || 'Please try again later'}
              </p>
              <Button 
                variant="outline" 
                className="mt-4"
                onClick={() => refetch()}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold">Reports & Analytics</h1>
          <p className="text-muted-foreground">Comprehensive system statistics and performance metrics.</p>
        </div>
        <Button variant="outline" size="sm">
          <Download className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </motion.div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product">Product</Label>
              <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                <SelectTrigger id="product">
                  <SelectValue placeholder="All Products" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Products</SelectItem>
                  {products.map((product: any) => (
                    <SelectItem key={product._id || product.id} value={product._id || product.id}>
                      {product.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Requests"
              value={reports.totalRequests || 0}
              icon={FileText}
              subtitle={`${reports.completionRate || 0}% completion rate`}
            />
            <StatCard
              title="Completed"
              value={reports.completedRequests || 0}
              icon={CheckCircle}
              subtitle="Successfully processed"
            />
            <StatCard
              title="Rejected"
              value={reports.rejectedRequests || 0}
              icon={XCircle}
              subtitle="Declined requests"
            />
            <StatCard
              title="In Progress"
              value={reports.inProgressRequests || 0}
              icon={Clock}
              subtitle={`Avg: ${reports.avgProcessingTime || 0} days`}
            />
          </div>

          {/* Charts Row 1 */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Requests Over Time */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Requests Over Time
                </CardTitle>
                <CardDescription>Request volume for the last 30 days</CardDescription>
              </CardHeader>
              <CardContent>
                {requestsOverTimeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={requestsOverTimeData}>
                      <XAxis 
                        dataKey="date" 
                        tickFormatter={(value) => {
                          try {
                            return format(new Date(value), 'MMM d');
                          } catch {
                            return value;
                          }
                        }}
                        style={{ fontSize: '12px' }}
                      />
                      <YAxis style={{ fontSize: '12px' }} />
                      <Tooltip 
                        labelFormatter={(value) => {
                          try {
                            return format(new Date(value), 'MMM d, yyyy');
                          } catch {
                            return value;
                          }
                        }}
                      />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="count" 
                        stroke="hsl(var(--chart-1))" 
                        strokeWidth={2}
                        name="Requests"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    No data available
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Requests by Stage */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Requests by Stage
                </CardTitle>
                <CardDescription>Distribution across workflow stages</CardDescription>
              </CardHeader>
              <CardContent>
                {stageData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={stageData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {stageData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    No data available
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Charts Row 2 */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Top Products */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5" />
                  Top Products
                </CardTitle>
                <CardDescription>Most requested products</CardDescription>
              </CardHeader>
              <CardContent>
                {productData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={productData}>
                      <XAxis 
                        dataKey="name" 
                        angle={-45}
                        textAnchor="end"
                        height={100}
                        style={{ fontSize: '12px' }}
                      />
                      <YAxis style={{ fontSize: '12px' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="hsl(var(--chart-1))" name="Requests" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    No data available
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Requests by Status */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Requests by Status
                </CardTitle>
                <CardDescription>Status breakdown</CardDescription>
              </CardHeader>
              <CardContent>
                {statusData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={statusData} layout="vertical">
                      <XAxis type="number" style={{ fontSize: '12px' }} />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        width={120}
                        style={{ fontSize: '12px' }}
                      />
                      <Tooltip />
                      <Bar dataKey="value" fill="hsl(var(--chart-2))" name="Count" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    No data available
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Department Breakdown */}
          {reports.byDepartment && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  Department Breakdown
                </CardTitle>
                <CardDescription>Request distribution by department</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">Marketing</span>
                      <Badge variant="outline">{reports.byDepartment.marketing || 0}</Badge>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-info transition-all"
                        style={{ 
                          width: `${reports.totalRequests ? ((reports.byDepartment.marketing || 0) / reports.totalRequests * 100) : 0}%` 
                        }}
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">Contract</span>
                      <Badge variant="outline">{reports.byDepartment.contract || 0}</Badge>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-warning transition-all"
                        style={{ 
                          width: `${reports.totalRequests ? ((reports.byDepartment.contract || 0) / reports.totalRequests * 100) : 0}%` 
                        }}
                      />
                    </div>
                  </div>
                  <div className="rounded-lg border border-border p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">Technical</span>
                      <Badge variant="outline">{reports.byDepartment.technical || 0}</Badge>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-success transition-all"
                        style={{ 
                          width: `${reports.totalRequests ? ((reports.byDepartment.technical || 0) / reports.totalRequests * 100) : 0}%` 
                        }}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Staff Performance */}
          {reports.staffPerformance && typeof reports.staffPerformance === 'object' && (
            <div className="grid gap-4 lg:grid-cols-3">
              {/* Marketing Staff Performance */}
              {reports.staffPerformance.marketing && Array.isArray(reports.staffPerformance.marketing) && reports.staffPerformance.marketing.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Marketing Staff
                    </CardTitle>
                    <CardDescription>Top performers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {reports.staffPerformance.marketing.slice(0, 5).map((staff: any, index: number) => (
                        <div key={staff?.staff?._id || staff?.staff?.id || index} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{staff?.staff?.name || 'Unknown'}</p>
                              <p className="text-xs text-muted-foreground">{staff?.staff?.email || ''}</p>
                            </div>
                            <Badge variant="outline">{staff?.total || 0}</Badge>
                          </div>
                          <div className="flex gap-2 text-xs">
                            <span className="text-success">✓ {staff?.approved || 0}</span>
                            <span className="text-destructive">✗ {staff?.rejected || 0}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Contract Staff Performance */}
              {reports.staffPerformance.contract && Array.isArray(reports.staffPerformance.contract) && reports.staffPerformance.contract.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Contract Staff
                    </CardTitle>
                    <CardDescription>Top performers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {reports.staffPerformance.contract.slice(0, 5).map((staff: any, index: number) => (
                        <div key={staff?.staff?._id || staff?.staff?.id || index} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{staff?.staff?.name || 'Unknown'}</p>
                              <p className="text-xs text-muted-foreground">{staff?.staff?.email || ''}</p>
                            </div>
                            <Badge variant="outline">{staff?.total || 0}</Badge>
                          </div>
                          <div className="flex gap-2 text-xs">
                            <span className="text-success">✓ {staff?.approved || 0}</span>
                            <span className="text-destructive">✗ {staff?.rejected || 0}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Technical Staff Performance */}
              {reports.staffPerformance.technical && Array.isArray(reports.staffPerformance.technical) && reports.staffPerformance.technical.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Technical Staff
                    </CardTitle>
                    <CardDescription>Top performers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {reports.staffPerformance.technical.slice(0, 5).map((staff: any, index: number) => (
                        <div key={staff?.staff?._id || staff?.staff?.id || index} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{staff?.staff?.name || 'Unknown'}</p>
                              <p className="text-xs text-muted-foreground">{staff?.staff?.email || ''}</p>
                            </div>
                            <Badge variant="outline">{staff?.total || 0}</Badge>
                          </div>
                          <div className="flex gap-2 text-xs">
                            <span className="text-success">✓ {staff?.completed || 0}</span>
                            <span className="text-destructive">✗ {staff?.rejected || 0}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default Reports;
