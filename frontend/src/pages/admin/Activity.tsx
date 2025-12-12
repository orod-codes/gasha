import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { adminAPI } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Filter, Activity as ActivityIcon, CheckCircle, XCircle, Clock, FileText, Download, Loader2, User } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import { LucideIcon } from 'lucide-react';

const actionIcons: Record<string, LucideIcon> = {
  'user_created': User,
  'user_updated': User,
  'user_deleted': User,
  'user_login': User,
  'request_created': FileText,
  'request_claimed': FileText,
  'marketing_decision': CheckCircle,
  'contract_decision': CheckCircle,
  'technical_decision': CheckCircle,
  'product_created': FileText,
  'product_updated': FileText,
  'product_deleted': FileText,
  'product_staff_assigned': User,
};

const actionColors: Record<string, string> = {
  'user_created': 'bg-info/15 text-info',
  'user_updated': 'bg-info/15 text-info',
  'user_deleted': 'bg-destructive/15 text-destructive',
  'user_login': 'bg-secondary text-secondary-foreground',
  'request_created': 'bg-secondary text-secondary-foreground',
  'request_claimed': 'bg-info/15 text-info',
  'marketing_decision': 'bg-success/15 text-success',
  'contract_decision': 'bg-success/15 text-success',
  'technical_decision': 'bg-success/15 text-success',
  'product_created': 'bg-info/15 text-info',
  'product_updated': 'bg-info/15 text-info',
  'product_deleted': 'bg-destructive/15 text-destructive',
  'product_staff_assigned': 'bg-info/15 text-info',
};

const formatAction = (action: string): string => {
  return action
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const ActivityPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const { data: logsData, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const data = await adminAPI.getAuditLogs();
      return data;
    },
  });

  const logs = logsData || [];

  const filteredLogs = logs.filter((log: any) => {
    const matchesSearch =
      log.performedBy?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.action?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.entityType?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.changes && JSON.stringify(log.changes).toLowerCase().includes(searchQuery.toLowerCase()));

    if (filter === 'all') return matchesSearch;
    if (filter === 'approvals') return matchesSearch && log.action?.includes('decision') && log.changes?.decision === 'approved';
    if (filter === 'rejections') return matchesSearch && log.action?.includes('decision') && log.changes?.decision === 'rejected';
    if (filter === 'users') return matchesSearch && log.entityType === 'user';
    if (filter === 'requests') return matchesSearch && log.entityType === 'request';
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold">Activity Log</h1>
        <p className="text-muted-foreground">Track all actions and changes in the system.</p>
      </motion.div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search activity..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          {[
            { label: 'All', value: 'all' },
            { label: 'Approvals', value: 'approvals' },
            { label: 'Rejections', value: 'rejections' },
            { label: 'Users', value: 'users' },
            { label: 'Requests', value: 'requests' },
          ].map((f) => (
            <Button
              key={f.value}
              variant={filter === f.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Activity Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ActivityIcon className="h-5 w-5" />
            Recent Activity
          </CardTitle>
          <CardDescription>Showing {filteredLogs.length} activities</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-6">
              {filteredLogs.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-muted-foreground">No activity found.</p>
                </div>
              ) : (
                filteredLogs.map((log: any, index: number) => {
                  const Icon = actionIcons[log.action] || ActivityIcon;
                  const colorClass = actionColors[log.action] || 'bg-secondary text-secondary-foreground';

                  return (
                    <motion.div
                      key={log._id || log.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      className="relative flex gap-4"
                    >
                      {index < filteredLogs.length - 1 && (
                        <div className="absolute left-5 top-12 h-[calc(100%+1rem)] w-px bg-border" />
                      )}
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${colorClass}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium">
                              {log.performedBy?.name || 'System'}
                              {log.performedBy?.role && (
                                <span className="ml-2 text-sm font-normal text-muted-foreground">
                                  ({log.performedBy.role})
                                </span>
                              )}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {formatAction(log.action || 'Unknown Action')}
                              {log.entityType && (
                                <span className="ml-1">on {log.entityType}</span>
                              )}
                            </p>
                          </div>
                          <time className="text-sm text-muted-foreground whitespace-nowrap">
                            {log.timestamp || log.createdAt
                              ? format(new Date(log.timestamp || log.createdAt), 'MMM d, h:mm a')
                              : '-'}
                          </time>
                        </div>
                        {log.changes && Object.keys(log.changes).length > 0 && (
                          <div className="mt-2 rounded-md bg-muted p-2 text-sm">
                            <p className="text-muted-foreground">
                              Changes: {JSON.stringify(log.changes, null, 2)}
                            </p>
                          </div>
                        )}
                        {log.entityId && (
                          <div className="mt-2 flex items-center gap-2">
                            <Badge variant="secondary" className="font-mono text-xs">
                              {log.entityId}
                            </Badge>
                            {log.entityType && (
                              <span className="text-xs text-muted-foreground capitalize">
                                {log.entityType}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ActivityPage;
