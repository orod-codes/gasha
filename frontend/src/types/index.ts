export type UserRole = 'super_admin' | 'marketing_admin' | 'contract_admin' | 'technical_admin' | 'marketing_staff' | 'contract_staff' | 'technical_staff';

export type RequestStatus = 'submitted' | 'marketing_pending' | 'marketing_approved' | 'marketing_rejected' | 'contract_pending' | 'contract_approved' | 'contract_rejected' | 'technical_pending' | 'technical_approved' | 'technical_rejected' | 'completed' | 'rejected';

export type Department = 'marketing' | 'contract' | 'technical';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: Department;
  avatar?: string;
  createdAt: string;
}

export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'textarea' | 'dropdown' | 'multiselect' | 'checkbox';
  options?: string[];
  required: boolean;
  placeholder?: string;
  order?: number;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  category: string;
  imageUrl?: string;
  downloadUrl?: string;
  redirectUrl?: string;
  requiresApproval: boolean;
  downloadCount: number;
  requestCount: number;
  assignedStaff: {
    marketing?: string;
    contract?: string;
    technical?: string;
  };
  formFields?: FormField[];
  createdAt: string;
  updatedAt: string;
}

export interface RequestStage {
  stage: Department;
  status: 'pending' | 'approved' | 'rejected';
  assignedTo?: string;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  attachments?: string[];
  slaDeadline?: string;
}

export interface ProductRequest {
  id: string;
  trackingId: string;
  customerName: string;
  customerEmail: string;
  customerCompany?: string;
  products: Product[];
  status: RequestStatus;
  stages: RequestStage[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  requestId: string;
  actor: string;
  action: string;
  details?: string;
  timestamp: string;
}

export interface DashboardStats {
  totalProducts: number;
  totalRequests: number;
  pendingRequests: number;
  completedRequests: number;
  averageProcessingTime: number;
  slaCompliance: number;
}
