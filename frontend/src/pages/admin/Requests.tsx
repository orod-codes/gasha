import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ProductRequest } from '@/types';
import { RequestTable } from '@/components/requests/RequestTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WorkflowStages } from '@/components/workflow/WorkflowStages';
import { Search, Filter, X, CheckCircle, XCircle, Clock, Calendar, Building2, Mail, User, Package, MessageSquare, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { workflowAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/hooks/useSocket';
import { playNotificationSound } from '@/lib/notificationSound';

const statusFilters = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
];

const statusLabels: Record<string, string> = {
  submitted: 'Submitted',
  marketing_pending: 'Marketing Review',
  marketing_approved: 'Marketing Approved',
  marketing_rejected: 'Marketing Rejected',
  contract_pending: 'Contract Review',
  contract_approved: 'Contract Approved',
  contract_rejected: 'Contract Rejected',
  technical_pending: 'Technical Review',
  technical_approved: 'Technical Approved',
  technical_rejected: 'Technical Rejected',
  completed: 'Completed',
  rejected: 'Rejected',
};

const getStatusVariant = (status: string) => {
  if (status.includes('rejected') || status === 'rejected') return 'rejected';
  if (status.includes('pending')) return 'pending';
  if (status.includes('approved')) return 'approved';
  if (status === 'completed') return 'completed';
  return 'submitted';
};

// Helper function to transform backend request to frontend format
const transformRequest = (request: any): ProductRequest => {
  return {
    id: request._id || request.id,
    trackingId: request.requestId,
    customerName: request.customerName,
    customerEmail: request.customerEmail,
    customerCompany: request.formData?.company,
    products: request.product ? [{
      id: request.product._id || request.product.id,
      title: request.product.name,
      description: request.product.description || '',
      category: 'Documentation',
      requiresApproval: true,
      downloadCount: 0,
      requestCount: 0,
      assignedStaff: {},
      createdAt: request.product.createdAt,
      updatedAt: request.product.updatedAt,
    }] : [],
    status: request.status,
    stages: [
      {
        stage: 'marketing',
        status: request.marketingDecision?.decision === 'approved' ? 'approved' : 
               request.marketingDecision?.decision === 'rejected' ? 'rejected' : 'pending',
        assignedTo: request.assignedMarketingStaff?._id || request.assignedMarketingStaff?.id,
        approvedBy: request.marketingDecision?.decidedBy,
        approvedAt: request.marketingDecision?.decidedAt,
        notes: request.marketingDecision?.reason,
      },
      {
        stage: 'contract',
        status: request.contractDecision?.decision === 'approved' ? 'approved' : 
               request.contractDecision?.decision === 'rejected' ? 'rejected' : 'pending',
        assignedTo: request.assignedContractStaff?._id || request.assignedContractStaff?.id,
        approvedBy: request.contractDecision?.decidedBy,
        approvedAt: request.contractDecision?.decidedAt,
        notes: request.contractDecision?.reason,
      },
      {
        stage: 'technical',
        status: request.technicalDecision?.decision === 'completed' ? 'approved' : 
               request.technicalDecision?.decision === 'rejected' ? 'rejected' : 'pending',
        assignedTo: request.assignedTechnicalStaff?._id || request.assignedTechnicalStaff?.id,
        approvedBy: request.technicalDecision?.completedBy,
        approvedAt: request.technicalDecision?.completedAt,
        notes: request.technicalDecision?.reason || request.technicalDecision?.deliverables,
      },
    ],
    notes: request.notes,
    createdAt: request.submittedAt || request.createdAt,
    updatedAt: request.updatedAt,
  };
};

const Requests = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedRequest, setSelectedRequest] = useState<ProductRequest | null>(null);
  const [actionNote, setActionNote] = useState('');
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['workflow-requests', statusFilter],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter === 'pending') {
        params.status = 'submitted';
      } else if (statusFilter === 'completed') {
        params.status = 'technical_completed';
      } else if (statusFilter === 'rejected') {
        // We'll filter these client-side
      }
      const data = await workflowAPI.getRequests(params);
      return data.map(transformRequest);
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });

  // Real-time notification handler for new requests
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      const notification = data.data;
      
      // Only handle new_request notifications
      if (notification.type === 'new_request') {
        // Play sound
        try {
          playNotificationSound();
        } catch (error) {
          console.warn('Could not play notification sound:', error);
        }
        
        // Show toast
        toast.info(notification.title || 'New Request Available', {
          description: notification.message,
          duration: 5000,
          action: {
            label: 'View',
            onClick: () => {
              // Refresh requests list
              queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
            },
          },
        });

        // Invalidate requests to refresh the list
        queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
      }
    }
  };

  // Connect to WebSocket for real-time notifications
  useSocket(handleNewNotification);

  const claimMutation = useMutation({
    mutationFn: (id: string) => workflowAPI.claimRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
      toast.success('Request claimed successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to claim request');
    },
  });

  const marketingDecisionMutation = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'approved' | 'rejected'; reason?: string }) =>
      workflowAPI.marketingDecision(id, decision, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
      toast.success('Decision submitted successfully');
      setSelectedRequest(null);
      setActionNote('');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to submit decision');
    },
  });

  const contractDecisionMutation = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'approved' | 'rejected'; reason?: string }) =>
      workflowAPI.contractDecision(id, decision, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
      toast.success('Decision submitted successfully');
      setSelectedRequest(null);
      setActionNote('');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to submit decision');
    },
  });

  const technicalDecisionMutation = useMutation({
    mutationFn: ({ id, decision, reason, deliverables }: { id: string; decision: 'completed' | 'rejected'; reason?: string; deliverables?: string }) =>
      workflowAPI.technicalDecision(id, decision, reason, deliverables),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-requests'] });
      toast.success('Decision submitted successfully');
      setSelectedRequest(null);
      setActionNote('');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to submit decision');
    },
  });

  const filteredRequests = requests.filter((request) => {
    const matchesSearch =
      request.trackingId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.customerEmail.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesStatus = true;
    if (statusFilter === 'pending') {
      matchesStatus = request.status.includes('pending') || request.status === 'submitted';
    } else if (statusFilter === 'completed') {
      matchesStatus = request.status === 'technical_completed' || request.status === 'completed';
    } else if (statusFilter === 'rejected') {
      matchesStatus = request.status.includes('rejected') || request.status === 'rejected';
    }

    return matchesSearch && matchesStatus;
  });

  const handleApprove = () => {
    if (!selectedRequest) return;
    
    const currentStage = selectedRequest.stages.find(s => s.status === 'pending')?.stage;
    if (!currentStage) {
      toast.error('No pending stage found');
      return;
    }

    if (currentStage === 'marketing') {
      marketingDecisionMutation.mutate({ id: selectedRequest.id, decision: 'approved', reason: actionNote });
    } else if (currentStage === 'contract') {
      contractDecisionMutation.mutate({ id: selectedRequest.id, decision: 'approved', reason: actionNote });
    } else if (currentStage === 'technical') {
      technicalDecisionMutation.mutate({ id: selectedRequest.id, decision: 'completed', reason: actionNote, deliverables: actionNote });
    }
  };

  const handleReject = () => {
    if (!selectedRequest || !actionNote.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }

    const currentStage = selectedRequest.stages.find(s => s.status === 'pending')?.stage;
    if (!currentStage) {
      toast.error('No pending stage found');
      return;
    }

    if (currentStage === 'marketing') {
      marketingDecisionMutation.mutate({ id: selectedRequest.id, decision: 'rejected', reason: actionNote });
    } else if (currentStage === 'contract') {
      contractDecisionMutation.mutate({ id: selectedRequest.id, decision: 'rejected', reason: actionNote });
    } else if (currentStage === 'technical') {
      technicalDecisionMutation.mutate({ id: selectedRequest.id, decision: 'rejected', reason: actionNote });
    }
  };

  const handleClaim = (requestId: string) => {
    claimMutation.mutate(requestId);
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold">Requests</h1>
          <p className="text-muted-foreground">Manage and process product access requests.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="pending">{requests.filter(r => r.status.includes('pending') || r.status === 'submitted').length} Pending</Badge>
        </div>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by ID, name, or email..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          {statusFilters.map((filter) => (
            <Button
              key={filter.value}
              variant={statusFilter === filter.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Requests Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <RequestTable
            requests={filteredRequests}
            onView={setSelectedRequest}
            onClaim={handleClaim}
            currentUser={user}
          />

          {filteredRequests.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-muted-foreground">No requests found matching your criteria.</p>
            </div>
          )}
        </>
      )}

      {/* Request Detail Modal */}
      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent className="max-w-2xl">
          {selectedRequest && (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <DialogTitle className="font-mono">{selectedRequest.trackingId}</DialogTitle>
                    <DialogDescription>Request Details</DialogDescription>
                  </div>
                  <Badge variant={getStatusVariant(selectedRequest.status)}>
                    {statusLabels[selectedRequest.status]}
                  </Badge>
                </div>
              </DialogHeader>

              <Tabs defaultValue="details" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="workflow">Workflow</TabsTrigger>
                  <TabsTrigger value="actions">Actions</TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-4 pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                        <User className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Customer</p>
                        <p className="font-medium">{selectedRequest.customerName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                        <Mail className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-medium">{selectedRequest.customerEmail}</p>
                      </div>
                    </div>
                    {selectedRequest.customerCompany && (
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Company</p>
                          <p className="font-medium">{selectedRequest.customerCompany}</p>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                        <Calendar className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Submitted</p>
                        <p className="font-medium">
                          {format(new Date(selectedRequest.createdAt), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-medium">
                      <Package className="h-4 w-4" />
                      Requested Products
                    </h4>
                    <div className="space-y-2">
                      {selectedRequest.products.map((product) => (
                        <div
                          key={product.id}
                          className="rounded-lg border border-border bg-secondary/30 p-3"
                        >
                          <p className="font-medium">{product.title}</p>
                          <p className="text-sm text-muted-foreground">{product.category}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="workflow" className="pt-4">
                  <WorkflowStages stages={selectedRequest.stages} />
                  
                  <div className="mt-6 space-y-3">
                    {selectedRequest.stages.map((stage) => (
                      <div key={stage.stage} className="rounded-lg border border-border p-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium capitalize">{stage.stage} Review</h4>
                          <Badge variant={stage.status === 'approved' ? 'approved' : stage.status === 'rejected' ? 'rejected' : 'pending'}>
                            {stage.status}
                          </Badge>
                        </div>
                        {stage.notes && (
                          <p className="mt-2 text-sm text-muted-foreground">{stage.notes}</p>
                        )}
                        {stage.approvedAt && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {format(new Date(stage.approvedAt), 'MMM d, yyyy h:mm a')}
                          </p>
                        )}
                        {stage.slaDeadline && stage.status === 'pending' && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-warning">
                            <Clock className="h-3 w-3" />
                            SLA Deadline: {format(new Date(stage.slaDeadline), 'MMM d, yyyy h:mm a')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="actions" className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="note">Add Note</Label>
                    <Textarea
                      id="note"
                      placeholder="Add a note for this action..."
                      value={actionNote}
                      onChange={(e) => setActionNote(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button variant="success" className="flex-1" onClick={handleApprove}>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                    <Button variant="destructive" className="flex-1" onClick={handleReject}>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Requests;
