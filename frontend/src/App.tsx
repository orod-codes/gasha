import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { CustomerLayout } from "./components/layout/CustomerLayout";
import { AdminLayout } from "./components/layout/AdminLayout";
import { RoleProvider } from "./contexts/RoleContext";
import { AuthProvider } from "./contexts/AuthContext";
import Index from "./pages/Index";
import TrackRequest from "./pages/TrackRequest";
import Login from "./pages/Login";
import Dashboard from "./pages/admin/Dashboard";
import Requests from "./pages/admin/Requests";
import Products from "./pages/admin/Products";
import Users from "./pages/admin/Users";
import ActivityPage from "./pages/admin/Activity";
import Reports from "./pages/admin/Reports";
import Notifications from "./pages/admin/Notifications";
import Settings from "./pages/admin/Settings";
import Testimonials from "./pages/admin/Testimonials";
import NotFound from "./pages/NotFound";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useEffect } from "react";

const queryClient = new QueryClient();

// Initialize theme on app load
function ThemeInitializer() {
  useEffect(() => {
    const stored = localStorage.getItem('theme');
    const root = document.documentElement;
    
    // Default to light mode, only use dark if explicitly stored
    if (stored === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  }, []);
  
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeInitializer />
    <TooltipProvider>
      <AuthProvider>
        <RoleProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route element={<CustomerLayout />}>
                <Route path="/" element={<Index />} />
                <Route path="/track" element={<TrackRequest />} />
              </Route>
              <Route path="/login" element={<Login />} />
              
              {/* Protected Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="requests" element={<Requests />} />
                <Route path="products" element={<Products />} />
                <Route path="users" element={<Users />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="reports" element={<Reports />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="settings" element={<Settings />} />
                <Route path="testimonials" element={<Testimonials />} />
              </Route>
              
              {/* 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </RoleProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
