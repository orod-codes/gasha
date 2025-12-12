// API service layer for backend communication

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Helper function to get auth token
const getToken = (): string | null => {
  return localStorage.getItem('token');
};

// Helper function to set auth token
const setToken = (token: string): void => {
  localStorage.setItem('token', token);
};

// Helper function to remove auth token
const removeToken = (): void => {
  localStorage.removeItem('token');
};

// Generic fetch wrapper with auth
const apiRequest = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> => {
  const token = getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'An error occurred');
  }

  return data.data || data;
};

// Auth API
export const authAPI = {
  updateAccount: async (data: {
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => {
    return apiRequest('/auth/update-account', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  login: async (email: string, password: string) => {
    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Login failed');
    }

    // The backend returns { success: true, token: "...", data: {...} }
    if (data.token) {
      setToken(data.token);
    }

    return {
      token: data.token,
      data: data.data,
    };
  },

  register: async (userData: {
    name: string;
    email: string;
    password: string;
    role: string;
    department?: string;
  }) => {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  getMe: async () => {
    return apiRequest('/auth/me');
  },

  logout: () => {
    removeToken();
  },
};

// Products API
export const productsAPI = {
  getAll: async () => {
    return apiRequest('/products');
  },

  getById: async (id: string) => {
    return apiRequest(`/products/${id}`);
  },

  create: async (productData: {
    name: string;
    description?: string;
    formFields?: any[];
  }) => {
    return apiRequest('/products', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
  },

  update: async (id: string, productData: any) => {
    return apiRequest(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(productData),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/products/${id}`, {
      method: 'DELETE',
    });
  },

  assignStaff: async (id: string, staffType: string, staffIds: string[]) => {
    return apiRequest(`/products/${id}/assign-staff`, {
      method: 'PUT',
      body: JSON.stringify({ staffType, staffIds }),
    });
  },
};

// Customer API
export const customerAPI = {
  submitRequest: async (requestData: {
    productId: string;
    customerName: string;
    customerEmail: string;
    formData: Record<string, any>;
  }) => {
    return apiRequest('/customer/submit', {
      method: 'POST',
      body: JSON.stringify(requestData),
    });
  },

  getRequestStatus: async (requestId: string) => {
    return apiRequest(`/customer/request/${requestId}`);
  },
};

// Workflow API
export const workflowAPI = {
  getRequests: async (params?: {
    status?: string;
    stage?: string;
    availableOnly?: boolean;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.stage) queryParams.append('stage', params.stage);
    if (params?.availableOnly) queryParams.append('availableOnly', 'true');

    const query = queryParams.toString();
    return apiRequest(`/workflow/requests${query ? `?${query}` : ''}`);
  },

  getRequest: async (id: string) => {
    return apiRequest(`/workflow/requests/${id}`);
  },

  claimRequest: async (id: string) => {
    return apiRequest(`/workflow/claim/${id}`, {
      method: 'POST',
    });
  },

  marketingDecision: async (id: string, decision: 'approved' | 'rejected', reason?: string) => {
    return apiRequest(`/workflow/marketing/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ decision, reason }),
    });
  },

  contractDecision: async (id: string, decision: 'approved' | 'rejected', reason?: string) => {
    return apiRequest(`/workflow/contract/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ decision, reason }),
    });
  },

  technicalDecision: async (
    id: string,
    decision: 'completed' | 'rejected',
    reason?: string,
    deliverables?: string
  ) => {
    return apiRequest(`/workflow/technical/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ decision, reason, deliverables }),
    });
  },
};

// Dashboard API
export const dashboardAPI = {
  getSuperAdminDashboard: async () => {
    return apiRequest('/dashboard/super-admin');
  },

  getAdminDashboard: async () => {
    return apiRequest('/dashboard/admin');
  },

  getStaffDashboard: async () => {
    return apiRequest('/dashboard/staff');
  },
};

// Admin API
export const adminAPI = {
  getUsers: async () => {
    return apiRequest('/admin/users');
  },

  getUser: async (id: string) => {
    return apiRequest(`/admin/users/${id}`);
  },

  createUser: async (userData: {
    name: string;
    email: string;
    password: string;
    role: string;
    department?: string;
  }) => {
    return apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  },

  updateUser: async (id: string, userData: any) => {
    return apiRequest(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  },

  deleteUser: async (id: string) => {
    return apiRequest(`/admin/users/${id}`, {
      method: 'DELETE',
    });
  },

  getAuditLogs: async (params?: {
    entityType?: string;
    entityId?: string;
    performedBy?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.entityType) queryParams.append('entityType', params.entityType);
    if (params?.entityId) queryParams.append('entityId', params.entityId);
    if (params?.performedBy) queryParams.append('performedBy', params.performedBy);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);

    const query = queryParams.toString();
    return apiRequest(`/admin/audit-logs${query ? `?${query}` : ''}`);
  },

  getReports: async (params?: {
    productId?: string;
    startDate?: string;
    endDate?: string;
    staffId?: string;
  }) => {
    const queryParams = new URLSearchParams();
    if (params?.productId) queryParams.append('productId', params.productId);
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    if (params?.staffId) queryParams.append('staffId', params.staffId);

    const query = queryParams.toString();
    return apiRequest(`/admin/reports${query ? `?${query}` : ''}`);
  },

  deleteAllRequests: async () => {
    return apiRequest('/admin/delete-all-requests', {
      method: 'DELETE',
    });
  },

  deleteAllData: async () => {
    return apiRequest('/admin/delete-all-data', {
      method: 'DELETE',
    });
  },
};

// Notifications API
export const notificationsAPI = {
  getAll: async () => {
    const response = await apiRequest('/notifications');
    // apiRequest already extracts data.data || data, so response should be the array or object
    if (Array.isArray(response)) {
      return response;
    }
    // If it's an object with data property, extract it
    if (response && typeof response === 'object' && 'data' in response && Array.isArray((response as any).data)) {
      return (response as any).data;
    }
    return [];
  },

  getUnreadCount: async () => {
    return apiRequest('/notifications/unread-count');
  },

  markAsRead: async (id: string) => {
    return apiRequest(`/notifications/${id}/read`, {
      method: 'PUT',
    });
  },

  markAllAsRead: async () => {
    return apiRequest('/notifications/read-all', {
      method: 'PUT',
    });
  },

  create: async (data: {
    userIds?: string[];
    type: string;
    title: string;
    message: string;
    replyTo?: string;
  }) => {
    return apiRequest('/notifications/create', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/notifications/${id}`, {
      method: 'DELETE',
    });
  },
};

// Upload API
export const uploadAPI = {
  uploadProductImage: async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);

    const token = getToken();
    const response = await fetch(`${API_BASE_URL}/upload/product-image`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || 'Failed to upload image');
    }

    return data.data;
  },

  deleteFile: async (filename: string) => {
    return apiRequest(`/upload/${filename}`, {
      method: 'DELETE',
    });
  },
};

// Settings API
export const settingsAPI = {
  get: async () => {
    return apiRequest('/settings');
  },

  update: async (data: {
    companyName?: string;
    systemEmail?: string;
    timezone?: string;
    emailHost?: string;
    emailPort?: number;
    emailUser?: string;
    emailPassword?: string;
    emailFrom?: string;
    emailNotifications?: boolean;
    slaReminders?: boolean;
    approvalAlerts?: boolean;
    customerUpdates?: boolean;
    marketingSLA?: number;
    contractSLA?: number;
    technicalSLA?: number;
    autoEscalateToAdmin?: boolean;
    autoEscalateToSuperAdmin?: boolean;
    autoAssignBackupStaff?: boolean;
    escalationThreshold?: number;
    twoFactorAuth?: boolean;
    sessionTimeout?: boolean;
    sessionDuration?: number;
    auditLogging?: boolean;
  }) => {
    return apiRequest('/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

// Testimonials API
export const testimonialsAPI = {
  getAll: async (activeOnly: boolean = true) => {
    const query = activeOnly ? '?active=true' : '';
    return apiRequest(`/testimonials${query}`);
  },

  getById: async (id: string) => {
    return apiRequest(`/testimonials/${id}`);
  },

  create: async (data: {
    name: string;
    role: string;
    content: string;
    rating?: number;
    isActive?: boolean;
    order?: number;
    imageUrl?: string;
  }) => {
    return apiRequest('/testimonials', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: {
    name?: string;
    role?: string;
    content?: string;
    rating?: number;
    isActive?: boolean;
    order?: number;
    imageUrl?: string;
  }) => {
    return apiRequest(`/testimonials/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/testimonials/${id}`, {
      method: 'DELETE',
    });
  },
};

// Technologies API
export const technologiesAPI = {
  getAll: async (activeOnly: boolean = true) => {
    const query = activeOnly ? '?active=true' : '';
    return apiRequest(`/technologies${query}`);
  },

  getById: async (id: string) => {
    return apiRequest(`/technologies/${id}`);
  },

  create: async (data: {
    name: string;
    logo: string;
    description: string;
    order?: number;
    isActive?: boolean;
  }) => {
    return apiRequest('/technologies', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: {
    name?: string;
    logo?: string;
    description?: string;
    order?: number;
    isActive?: boolean;
  }) => {
    return apiRequest(`/technologies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/technologies/${id}`, {
      method: 'DELETE',
    });
  },
};

// Stats API
export const statsAPI = {
  getAll: async (activeOnly: boolean = true) => {
    const query = activeOnly ? '?active=true' : '';
    return apiRequest(`/stats${query}`);
  },

  getById: async (id: string) => {
    return apiRequest(`/stats/${id}`);
  },

  create: async (data: {
    label: string;
    value: string;
    icon: string;
    order?: number;
    isActive?: boolean;
  }) => {
    return apiRequest('/stats', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: {
    label?: string;
    value?: string;
    icon?: string;
    order?: number;
    isActive?: boolean;
  }) => {
    return apiRequest(`/stats/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return apiRequest(`/stats/${id}`, {
      method: 'DELETE',
    });
  },
};

// Export token management functions
export { getToken, setToken, removeToken };

