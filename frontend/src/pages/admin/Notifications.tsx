import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsAPI, adminAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSocket } from '@/hooks/useSocket';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Bell, CheckCircle, AlertTriangle, Clock, Info, X, Check, Loader2, Send, Users, Reply } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface Notification {
  _id: string;
  type: 'new_request' | 'request_approved' | 'request_rejected' | 'request_completed' | 'request_assigned' | 'admin_announcement' | 'system_alert' | 'message';
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  readAt?: string;
  fromUser?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
  replyTo?: {
    _id: string;
    title: string;
    message: string;
    fromUser?: {
      _id: string;
      name: string;
      email: string;
      role: string;
    };
    createdAt: string;
  };
  request?: {
    _id: string;
    requestId: string;
    customerName: string;
    status: string;
    currentStage: string;
  };
}

const typeIcons: Record<string, typeof Info> = {
  new_request: Bell,
  request_approved: CheckCircle,
  request_rejected: AlertTriangle,
  request_completed: CheckCircle,
  request_assigned: Info,
  admin_announcement: Bell,
  system_alert: AlertTriangle,
};

const typeColors: Record<string, string> = {
  new_request: 'bg-info/15 text-info',
  request_approved: 'bg-success/15 text-success',
  request_rejected: 'bg-destructive/15 text-destructive',
  request_completed: 'bg-success/15 text-success',
  request_assigned: 'bg-info/15 text-info',
  admin_announcement: 'bg-primary/15 text-primary',
  system_alert: 'bg-warning/15 text-warning',
  message: 'bg-blue-500/15 text-blue-500',
};

const typeLabels: Record<string, string> = {
  new_request: 'New Request',
  request_approved: 'Request Approved',
  request_rejected: 'Request Rejected',
  request_completed: 'Request Completed',
  request_assigned: 'Request Assigned',
  admin_announcement: 'Admin Announcement',
  system_alert: 'System Alert',
  message: 'Message',
};

import { playNotificationSound } from '@/lib/notificationSound';

const Notifications = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isReplyModalOpen, setIsReplyModalOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Notification | null>(null);
  const [createForm, setCreateForm] = useState({
    type: 'admin_announcement',
    title: '',
    message: '',
    userIds: [] as string[],
    sendToAll: true,
  });
  const [replyForm, setReplyForm] = useState({
    title: '',
    message: '',
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isSuperAdmin = user?.role === 'super_admin';
  const isAdmin = user?.role?.includes('_admin') || isSuperAdmin;
  const isStaff = user?.role?.includes('_staff');
  const userDepartment = user?.department;

  // Fetch users based on role
  const { data: usersData, refetch: refetchUsers } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await adminAPI.getUsers();
      return Array.isArray(response) ? response : [];
    },
    enabled: (isSuperAdmin || isAdmin || isStaff) && (isCreateModalOpen || isReplyModalOpen),
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });

  // Refetch users when modal opens to ensure we have the latest data
  useEffect(() => {
    if ((isCreateModalOpen || isReplyModalOpen) && (isSuperAdmin || isAdmin || isStaff)) {
      refetchUsers();
    }
  }, [isCreateModalOpen, isReplyModalOpen, isSuperAdmin, isAdmin, isStaff, refetchUsers]);

  const allUsers = Array.isArray(usersData) ? usersData : [];
  
  // Filter users based on role and ensure we only show valid users
  const getAvailableUsers = () => {
    // First, filter out any invalid users (defensive check)
    const validUsers = allUsers.filter((u: any) => u && u._id && u.email);
    
    if (isSuperAdmin) {
      // Super admin can send to anyone except customers
      return validUsers.filter((u: any) => u.role !== 'customer');
    } else if (isAdmin) {
      // Admin can send to super admin or their staff
      return validUsers.filter((u: any) => 
        u.role === 'super_admin' || 
        u.role === `${userDepartment}_staff` ||
        u.role === `${userDepartment}_admin`
      );
    } else if (isStaff) {
      // Staff can send to super admin or their admin
      return validUsers.filter((u: any) => 
        u.role === 'super_admin' || 
        u.role === `${userDepartment}_admin`
      );
    }
    return [];
  };

  const availableUsers = getAvailableUsers();

  // Fetch notifications
  const { data: notificationsData, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      return await notificationsAPI.getAll();
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });

  // Fetch unread count
  const { data: unreadCountData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const response = await notificationsAPI.getUnreadCount();
      return (response as any)?.count || 0;
    },
    // No refetchInterval - we use real-time updates via WebSocket
  });

  const notifications: Notification[] = Array.isArray(notificationsData) ? notificationsData : [];
  const unreadCount = unreadCountData || 0;

  // Real-time notification handler - updates immediately like Telegram
  const handleNewNotification = (data: any) => {
    if (data?.success && data?.data) {
      const rawNotification = data.data;
      
      // Format notification to match our interface
      const newNotification: Notification = {
        _id: rawNotification._id || rawNotification.id,
        type: rawNotification.type,
        title: rawNotification.title,
        message: rawNotification.message,
        createdAt: rawNotification.createdAt || new Date().toISOString(),
        isRead: rawNotification.isRead || false,
        readAt: rawNotification.readAt,
        fromUser: rawNotification.fromUser,
        replyTo: rawNotification.replyTo,
        request: rawNotification.request,
      };
      
      // Play sound - try to play even if context is suspended
      try {
        playNotificationSound();
      } catch (error) {
        console.warn('Could not play notification sound:', error);
      }
      
      // Show toast
      toast.info(newNotification.title || 'New notification', {
        description: newNotification.message,
        duration: 5000,
      });

      // Optimistically update notifications list immediately (like Telegram)
      queryClient.setQueryData(['notifications'], (oldData: Notification[] | undefined) => {
        if (!oldData) return [newNotification];
        // Check if notification already exists (prevent duplicates)
        const exists = oldData.some(n => n._id === newNotification._id);
        if (exists) {
          // Update existing notification instead of adding duplicate
          return oldData.map(n => n._id === newNotification._id ? newNotification : n);
        }
        // Add new notification at the beginning (most recent first)
        return [newNotification, ...oldData];
      });

      // Update unread count immediately (only if notification is unread)
      if (!newNotification.isRead) {
        queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
          return (oldCount || 0) + 1;
        });
      }

      // Also refetch to ensure we have the latest data from server (but UI updates immediately)
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      }, 1000);
    }
  };


  // Connect to WebSocket for real-time notifications
  useSocket(handleNewNotification);

  // Mark as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      return notificationsAPI.markAsRead(id);
    },
    onSuccess: (_, id) => {
      // Update notifications list - mark the specific notification as read
      queryClient.setQueryData(['notifications'], (oldData: Notification[] | undefined) => {
        if (!oldData) return [];
        return oldData.map(n => n._id === id ? { ...n, isRead: true } : n);
      });
      
      // Decrement unread count immediately
      queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
        const currentCount = typeof oldCount === 'number' ? oldCount : 0;
        return Math.max(0, currentCount - 1);
      });
      
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to mark notification as read');
    },
  });

  // Mark all as read mutation
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      return notificationsAPI.markAllAsRead();
    },
    onSuccess: () => {
      // Update all notifications to read
      queryClient.setQueryData(['notifications'], (oldData: Notification[] | undefined) => {
        if (!oldData) return [];
        return oldData.map(n => ({ ...n, isRead: true }));
      });
      
      // Set unread count to 0 immediately
      queryClient.setQueryData(['notifications', 'unread-count'], () => 0);
      
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      toast.success('All notifications marked as read');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to mark all as read');
    },
  });

  // Delete notification mutation
  const deleteNotificationMutation = useMutation({
    mutationFn: async (id: string) => {
      return notificationsAPI.delete(id);
    },
    onSuccess: (_, id) => {
      // Remove notification from list immediately
      queryClient.setQueryData(['notifications'], (oldData: Notification[] | undefined) => {
        if (!oldData) return [];
        const deletedNotification = oldData.find(n => n._id === id);
        const newData = oldData.filter(n => n._id !== id);
        
        // If deleted notification was unread, decrement count
        if (deletedNotification && !deletedNotification.isRead) {
          queryClient.setQueryData(['notifications', 'unread-count'], (oldCount: number | undefined) => {
            const currentCount = typeof oldCount === 'number' ? oldCount : 0;
            return Math.max(0, currentCount - 1);
          });
        }
        
        return newData;
      });
      
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread-count'] });
      toast.success('Notification deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to delete notification');
    },
  });

  // Create notification mutation
  const createNotificationMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        type: createForm.type,
        title: createForm.title,
        message: createForm.message,
      };

      if (!createForm.sendToAll && createForm.userIds.length > 0) {
        payload.userIds = createForm.userIds;
      }

      return notificationsAPI.create(payload);
    },
    onSuccess: (data: any) => {
      toast.success(data.message || `Notification sent to ${data.count || 0} user(s)`);
      setIsCreateModalOpen(false);
      setCreateForm({
        type: 'admin_announcement',
        title: '',
        message: '',
        userIds: [],
        sendToAll: true,
      });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create notification');
    },
  });

  // Reply to notification mutation
  const replyNotificationMutation = useMutation({
    mutationFn: async () => {
      if (!replyingTo) return;
      
      // Determine recipient based on who sent the original message
      let recipientIds: string[] = [];
      
      if (replyingTo.fromUser?._id) {
        // Reply to the sender
        recipientIds = [replyingTo.fromUser._id];
      } else if (isSuperAdmin) {
        // If super admin is replying, send to original sender if available
        recipientIds = replyingTo.fromUser?._id ? [replyingTo.fromUser._id] : [];
      }

      const payload: any = {
        type: 'message',
        title: replyForm.title || `Re: ${replyingTo.title}`,
        message: replyForm.message,
        userIds: recipientIds,
        replyTo: replyingTo._id,
      };

      return notificationsAPI.create(payload);
    },
    onSuccess: (data: any) => {
      toast.success('Reply sent successfully');
      setIsReplyModalOpen(false);
      setReplyingTo(null);
      setReplyForm({
        title: '',
        message: '',
      });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to send reply');
    },
  });

  const markAsRead = (id: string) => {
    markAsReadMutation.mutate(id);
  };

  const markAllAsRead = () => {
    markAllAsReadMutation.mutate();
  };

  const handleCreateNotification = () => {
    if (!createForm.title.trim() || !createForm.message.trim()) {
      toast.error('Title and message are required');
      return;
    }

    if (!createForm.sendToAll && createForm.userIds.length === 0) {
      toast.error('Please select at least one user or select "Send to All"');
      return;
    }

    createNotificationMutation.mutate();
  };

  const handleReply = (notification: Notification) => {
    setReplyingTo(notification);
    setReplyForm({
      title: `Re: ${notification.title}`,
      message: '',
    });
    setIsReplyModalOpen(true);
  };

  const handleSendReply = () => {
    if (!replyForm.message.trim()) {
      toast.error('Message is required');
      return;
    }

    replyNotificationMutation.mutate();
  };

  const toggleUserSelection = (userId: string) => {
    setCreateForm((prev) => ({
      ...prev,
      userIds: prev.userIds.includes(userId)
        ? prev.userIds.filter((id) => id !== userId)
        : [...prev.userIds, userId],
    }));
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
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">Stay updated with system alerts and updates.</p>
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <Badge variant="info">{unreadCount} unread</Badge>
          )}
          {isSuperAdmin && (
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button variant="default" size="sm">
                  <Send className="mr-2 h-4 w-4" />
                  Send Notification
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Send Notification</DialogTitle>
                  <DialogDescription>
                    Send a notification to all users or select specific users.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="type">Type</Label>
                    <Select
                      value={createForm.type}
                      onValueChange={(value) => setCreateForm((prev) => ({ ...prev, type: value }))}
                    >
                      <SelectTrigger id="type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin_announcement">Admin Announcement</SelectItem>
                        <SelectItem value="system_alert">System Alert</SelectItem>
                        <SelectItem value="message">Message</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={createForm.title}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Enter notification title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="message">Message *</Label>
                    <Textarea
                      id="message"
                      value={createForm.message}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, message: e.target.value }))}
                      placeholder="Enter notification message"
                      rows={4}
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="sendToAll"
                      checked={createForm.sendToAll}
                      onCheckedChange={(checked) =>
                        setCreateForm((prev) => ({ ...prev, sendToAll: checked === true }))
                      }
                    />
                    <Label htmlFor="sendToAll" className="cursor-pointer">
                      Send to all users
                    </Label>
                  </div>
                  {!createForm.sendToAll && (
                    <div>
                      <Label>Select Users</Label>
                      <Card className="mt-2 max-h-60 overflow-y-auto">
                        <CardContent className="pt-4">
                          {availableUsers.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Loading users...</p>
                          ) : (
                            <div className="space-y-2">
                              {availableUsers.map((u: any) => (
                                <div key={u._id || u.id} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`user-${u._id || u.id}`}
                                    checked={createForm.userIds.includes(u._id || u.id)}
                                    onCheckedChange={() => toggleUserSelection(u._id || u.id)}
                                  />
                                  <Label
                                    htmlFor={`user-${u._id || u.id}`}
                                    className="cursor-pointer flex-1"
                                  >
                                    {u.name} ({u.email}) - {u.role}
                                  </Label>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setIsCreateModalOpen(false)}
                    disabled={createNotificationMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateNotification}
                    disabled={createNotificationMutation.isPending}
                  >
                    {createNotificationMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="mr-2 h-4 w-4" />
                        Send
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          {(isAdmin || isStaff) && (
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button variant="default" size="sm">
                  <Send className="mr-2 h-4 w-4" />
                  Send Message
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Send Message</DialogTitle>
                  <DialogDescription>
                    {isAdmin 
                      ? 'Send a message to super admin or your staff members.'
                      : 'Send a message to super admin or your department admin.'}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="create-title">Title *</Label>
                    <Input
                      id="create-title"
                      value={createForm.title}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Enter message title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="create-message">Message *</Label>
                    <Textarea
                      id="create-message"
                      value={createForm.message}
                      onChange={(e) => setCreateForm((prev) => ({ ...prev, message: e.target.value }))}
                      placeholder="Enter your message"
                      rows={4}
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="create-sendToAll"
                      checked={createForm.sendToAll}
                      onCheckedChange={(checked) =>
                        setCreateForm((prev) => ({ ...prev, sendToAll: checked === true }))
                      }
                    />
                    <Label htmlFor="create-sendToAll" className="cursor-pointer">
                      {isAdmin ? 'Send to all staff in my department' : 'Send to my department admin'}
                    </Label>
                  </div>
                  {!createForm.sendToAll && (
                    <div>
                      <Label>Select Recipients</Label>
                      <Card className="mt-2 max-h-60 overflow-y-auto">
                        <CardContent className="pt-4">
                          {availableUsers.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Loading users...</p>
                          ) : (
                            <div className="space-y-2">
                              {availableUsers.map((u: any) => (
                                <div key={u._id || u.id} className="flex items-center space-x-2">
                                  <Checkbox
                                    id={`create-user-${u._id || u.id}`}
                                    checked={createForm.userIds.includes(u._id || u.id)}
                                    onCheckedChange={() => toggleUserSelection(u._id || u.id)}
                                  />
                                  <Label
                                    htmlFor={`create-user-${u._id || u.id}`}
                                    className="cursor-pointer flex-1"
                                  >
                                    {u.name} ({u.email}) - {u.role}
                                  </Label>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setIsCreateModalOpen(false)}
                    disabled={createNotificationMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleCreateNotification}
                    disabled={createNotificationMutation.isPending}
                  >
                    {createNotificationMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="mr-2 h-4 w-4" />
                        Send
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={markAllAsRead} 
            disabled={unreadCount === 0 || markAllAsReadMutation.isPending}
          >
            <Check className="mr-2 h-4 w-4" />
            Mark all as read
          </Button>
        </div>
      </motion.div>

      {/* Reply Modal */}
      <Dialog open={isReplyModalOpen} onOpenChange={setIsReplyModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Reply to Message</DialogTitle>
            <DialogDescription>
              {replyingTo?.fromUser 
                ? `Replying to ${replyingTo.fromUser.name}`
                : 'Reply to this message'}
            </DialogDescription>
          </DialogHeader>
          {replyingTo && (
            <div className="space-y-4 py-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-sm font-medium text-muted-foreground">Original Message:</p>
                <p className="mt-1 font-medium">{replyingTo.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{replyingTo.message}</p>
                {replyingTo.fromUser && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    From: {replyingTo.fromUser.name} ({replyingTo.fromUser.role})
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="reply-title">Title *</Label>
                <Input
                  id="reply-title"
                  value={replyForm.title}
                  onChange={(e) => setReplyForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter reply title"
                />
              </div>
              <div>
                <Label htmlFor="reply-message">Message *</Label>
                <Textarea
                  id="reply-message"
                  value={replyForm.message}
                  onChange={(e) => setReplyForm((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Enter your reply"
                  rows={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsReplyModalOpen(false);
                setReplyingTo(null);
                setReplyForm({ title: '', message: '' });
              }}
              disabled={replyNotificationMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendReply}
              disabled={replyNotificationMutation.isPending}
            >
              {replyNotificationMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Reply className="mr-2 h-4 w-4" />
                  Send Reply
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            All Notifications
          </CardTitle>
          <CardDescription>
            Showing {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              {notifications.map((notification, index) => {
                const Icon = typeIcons[notification.type] || Info;
                const colorClass = typeColors[notification.type] || 'bg-info/15 text-info';

                return (
                  <motion.div
                    key={notification._id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    className={`relative flex gap-4 rounded-lg border border-border p-4 transition-colors ${
                      !notification.isRead ? 'bg-secondary/30' : ''
                    }`}
                  >
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${colorClass}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{notification.title}</p>
                            {notification.fromUser && (
                              <Badge variant="outline" className="text-xs">
                                From: {notification.fromUser.name}
                              </Badge>
                            )}
                          </div>
                          {notification.replyTo && (
                            <div className="mt-2 rounded-lg border border-border bg-muted/30 p-2 text-xs">
                              <p className="font-medium text-muted-foreground">Replying to:</p>
                              <p className="text-muted-foreground">{notification.replyTo.title}</p>
                              <p className="text-muted-foreground mt-1">{notification.replyTo.message}</p>
                            </div>
                          )}
                          <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>
                          {notification.request && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Request: {notification.request.requestId || notification.request._id}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {/* Reply button - show for messages or if user can reply */}
                          {(notification.type === 'message' || notification.type === 'admin_announcement' || isAdmin || isStaff) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReply(notification)}
                              className="h-8 w-8 p-0"
                              title="Reply"
                            >
                              <Reply className="h-4 w-4" />
                            </Button>
                          )}
                          {!notification.isRead && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => markAsRead(notification._id)}
                              disabled={markAsReadMutation.isPending}
                              className="h-8 w-8 p-0"
                              title="Mark as read"
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteNotificationMutation.mutate(notification._id)}
                            disabled={deleteNotificationMutation.isPending}
                            className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                            title="Delete notification"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <time className="text-xs text-muted-foreground">
                          {format(new Date(notification.createdAt), 'MMM d, yyyy h:mm a')}
                        </time>
                        {!notification.isRead && (
                          <Badge variant="info" className="text-xs">New</Badge>
                        )}
                        <Badge variant="outline" className="text-xs">
                          {typeLabels[notification.type] || notification.type}
                        </Badge>
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {notifications.length === 0 && (
                <div className="py-12 text-center">
                  <Bell className="mx-auto h-12 w-12 text-muted-foreground/50" />
                  <p className="mt-4 text-muted-foreground">No notifications</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Notifications;
