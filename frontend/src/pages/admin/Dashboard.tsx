import { useAuth } from '@/contexts/AuthContext';
import SuperAdminDashboard from '@/pages/dashboards/SuperAdminDashboard';
import AdminDashboard from '@/pages/dashboards/AdminDashboard';
import StaffDashboard from '@/pages/dashboards/StaffDashboard';
import { Loader2 } from 'lucide-react';

const Dashboard = () => {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (user.role === 'super_admin') {
    return <SuperAdminDashboard />;
  }

  if (user.role.includes('_admin')) {
    return <AdminDashboard />;
  }

  if (user.role.includes('_staff')) {
    return <StaffDashboard />;
  }

  // Default fallback
  return <SuperAdminDashboard />;
};

export default Dashboard;
