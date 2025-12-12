import { useState } from 'react';
import { motion } from 'framer-motion';
import { ProductRequest } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { WorkflowStages } from '@/components/workflow/WorkflowStages';
import { Search, Package, Calendar, Building2, Mail, User, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { customerAPI } from '@/lib/api';
import { toast } from 'sonner';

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

const TrackRequest = () => {
  const [trackingId, setTrackingId] = useState('');
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(true);
    setError('');
    setLoading(true);
    setResult(null);

    try {
      const request: any = await customerAPI.getRequestStatus(trackingId);
      
      // Verify email matches
      if (request.customerEmail.toLowerCase() !== email.toLowerCase()) {
        setError('Email does not match the tracking ID.');
        setResult(null);
        return;
      }

      // Transform backend format to frontend format
      const transformedRequest: ProductRequest = {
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

      setResult(transformedRequest);
    } catch (err: any) {
      setError(err.message || 'No request found with the provided tracking ID and email combination.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Hero Section */}
      <section className="gradient-hero py-16 lg:py-24">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-2xl text-center"
          >
            <h1 className="mb-4 text-3xl font-bold sm:text-4xl">Track Your Request</h1>
            <p className="text-muted-foreground">
              Enter your tracking ID and email to check the status of your product request.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Search Form */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mx-auto max-w-md"
          >
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5" />
                  Find Your Request
                </CardTitle>
                <CardDescription>
                  Use the tracking ID from your confirmation email.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSearch} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="trackingId">Tracking ID</Label>
                    <Input
                      id="trackingId"
                      placeholder="REQ-2024-001"
                      value={trackingId}
                      onChange={(e) => setTrackingId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" variant="accent" className="w-full" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Track Request
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>

          {/* Results */}
          {searched && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mx-auto mt-8 max-w-2xl"
            >
              {error ? (
                <Card className="border-destructive/20 bg-destructive/5">
                  <CardContent className="py-6 text-center">
                    <p className="text-destructive">{error}</p>
                  </CardContent>
                </Card>
              ) : result ? (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="font-mono">{result.trackingId}</CardTitle>
                        <CardDescription>Request Details</CardDescription>
                      </div>
                      <Badge variant={getStatusVariant(result.status)} className="text-sm">
                        {statusLabels[result.status]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Customer Info */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Customer</p>
                          <p className="font-medium">{result.customerName}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                          <Mail className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Email</p>
                          <p className="font-medium">{result.customerEmail}</p>
                        </div>
                      </div>
                      {result.customerCompany && (
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                            <Building2 className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Company</p>
                            <p className="font-medium">{result.customerCompany}</p>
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
                            {format(new Date(result.createdAt), 'MMM d, yyyy h:mm a')}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Products */}
                    <div>
                      <h4 className="mb-3 flex items-center gap-2 text-sm font-medium">
                        <Package className="h-4 w-4" />
                        Requested Products
                      </h4>
                      <div className="space-y-2">
                        {result.products.map((product) => (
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

                    {/* Workflow Stages */}
                    <div>
                      <h4 className="mb-4 text-sm font-medium">Approval Workflow</h4>
                      <WorkflowStages stages={result.stages} />
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </motion.div>
          )}

        </div>
      </section>
    </div>
  );
};

export default TrackRequest;
