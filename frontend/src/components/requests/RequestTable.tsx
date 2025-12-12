import { ProductRequest, User } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { WorkflowStages } from '@/components/workflow/WorkflowStages';
import { Eye, MoreHorizontal, Hand } from 'lucide-react';
import { format } from 'date-fns';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface RequestTableProps {
  requests: ProductRequest[];
  onView: (request: ProductRequest) => void;
  onClaim?: (requestId: string) => void;
  currentUser?: User | null;
}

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

export function RequestTable({ requests, onView, onClaim, currentUser }: RequestTableProps) {
  const canClaim = (request: ProductRequest) => {
    if (!onClaim || !currentUser) return false;
    const userRole = currentUser.role;
    const pendingStage = request.stages.find(s => s.status === 'pending');
    if (!pendingStage) return false;
    
    // Check if user can claim based on their role and the pending stage
    if (userRole.includes('marketing') && pendingStage.stage === 'marketing') {
      return !pendingStage.assignedTo || pendingStage.assignedTo === currentUser.id;
    }
    if (userRole.includes('contract') && pendingStage.stage === 'contract') {
      return !pendingStage.assignedTo || pendingStage.assignedTo === currentUser.id;
    }
    if (userRole.includes('technical') && pendingStage.stage === 'technical') {
      return !pendingStage.assignedTo || pendingStage.assignedTo === currentUser.id;
    }
    return false;
  };
  return (
    <div className="rounded-xl border border-border bg-card shadow-soft">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tracking ID</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Products</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Workflow</TableHead>
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <TableRow key={request.id} className="cursor-pointer hover:bg-muted/50">
              <TableCell className="font-mono text-sm font-medium">{request.trackingId}</TableCell>
              <TableCell>
                <div>
                  <p className="font-medium">{request.customerName}</p>
                  <p className="text-sm text-muted-foreground">{request.customerEmail}</p>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {request.products.slice(0, 2).map((product) => (
                    <Badge key={product.id} variant="secondary" className="text-xs">
                      {product.title}
                    </Badge>
                  ))}
                  {request.products.length > 2 && (
                    <Badge variant="secondary" className="text-xs">
                      +{request.products.length - 2} more
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={getStatusVariant(request.status)}>
                  {statusLabels[request.status]}
                </Badge>
              </TableCell>
              <TableCell>
                <WorkflowStages stages={request.stages} compact />
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {format(new Date(request.createdAt), 'MMM d, yyyy')}
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onView(request)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {canClaim(request) && (
                      <DropdownMenuItem onClick={() => onClaim!(request.id)}>
                        <Hand className="mr-2 h-4 w-4" />
                        Claim Request
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
