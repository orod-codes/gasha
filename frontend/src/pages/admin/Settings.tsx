import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Settings as SettingsIcon, Bell, Mail, Clock, Shield, Save, Loader2, User, Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { settingsAPI, authAPI, adminAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

interface SettingsData {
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
}

const Settings = () => {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const isSuperAdmin = user?.role === 'super_admin';

  // Safety check - ensure user is loaded
  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Fetch settings
  const { data: settingsData, isLoading, error: settingsError } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      try {
        const response = await settingsAPI.get();
        // apiRequest already extracts data.data || data, so response should be the settings object
        if (!response || typeof response !== 'object') {
          console.warn('Invalid settings response:', response);
          return {} as SettingsData;
        }
        return response as SettingsData;
      } catch (error: any) {
        console.error('Error fetching settings:', error);
        // Return empty object instead of throwing to prevent white screen
        return {} as SettingsData;
      }
    },
    enabled: isSuperAdmin,
    retry: 1,
  });

  // Extract settings data - safely handle undefined
  const settings: SettingsData = (settingsData as SettingsData) || {};

  // Local state for form
  const [accountForm, setAccountForm] = useState({
    email: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [formData, setFormData] = useState<SettingsData>({
    companyName: '',
    systemEmail: '',
    timezone: '',
    emailHost: 'smtp.gmail.com',
    emailPort: 587,
    emailUser: '',
    emailPassword: '',
    emailFrom: '',
    emailNotifications: true,
    slaReminders: true,
    approvalAlerts: true,
    customerUpdates: true,
    marketingSLA: 48,
    contractSLA: 72,
    technicalSLA: 48,
    autoEscalateToAdmin: true,
    autoEscalateToSuperAdmin: true,
    autoAssignBackupStaff: false,
    escalationThreshold: 50,
    twoFactorAuth: false,
    sessionTimeout: true,
    sessionDuration: 60,
    auditLogging: true,
  });

  // Update form data when settings are loaded
  useEffect(() => {
    if (settings && Object.keys(settings).length > 0) {
      setFormData(settings);
    }
  }, [settings]);

  // Update account form with current user email
  useEffect(() => {
    if (user?.email) {
      setAccountForm((prev) => ({
        ...prev,
        email: user.email || '',
      }));
    }
  }, [user]);

  // Update settings mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: SettingsData) => {
      return await settingsAPI.update(data);
    },
    onSuccess: () => {
      toast.success('Settings saved successfully', {
        description: 'Your changes have been saved.',
      });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (error: any) => {
      toast.error('Failed to save settings', {
        description: error.message || 'An error occurred while saving.',
      });
    },
  });

  // Delete all requests mutation
  const deleteAllRequestsMutation = useMutation({
    mutationFn: async () => {
      return await adminAPI.deleteAllRequests();
    },
    onSuccess: (data: any) => {
      toast.success('All requests deleted successfully', {
        description: `Deleted ${data.deletedCount || 0} requests from the system.`,
      });
      // Invalidate all queries to refresh the UI
      queryClient.invalidateQueries();
    },
    onError: (error: any) => {
      toast.error('Failed to delete requests', {
        description: error.message || 'An error occurred while deleting requests.',
      });
    },
  });

  // Update account mutation
  const updateAccountMutation = useMutation({
    mutationFn: async (data: { email?: string; currentPassword?: string; newPassword?: string }) => {
      return await authAPI.updateAccount(data);
    },
    onSuccess: async (data: any) => {
      toast.success('Account updated successfully', {
        description: 'Your email and/or password have been updated.',
      });
      // Update user context
      try {
        await refreshUser();
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
        // Show message and let user know they may need to login again if email changed
        if (accountForm.email !== user?.email) {
          toast.info('Email updated successfully. Your session has been refreshed.', {
            duration: 5000,
          });
        }
      } catch (error) {
        console.error('Error refreshing user:', error);
      }
      // Clear password fields
      setAccountForm((prev) => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      }));
    },
    onError: (error: any) => {
      toast.error('Failed to update account', {
        description: error.message || 'An error occurred while updating.',
      });
    },
  });

  const handleSave = () => {
    // Create payload, excluding empty password (to keep existing password)
    const payload = { ...formData };
    
    // Only include password if it's been changed (not empty)
    if (!payload.emailPassword || payload.emailPassword.trim() === '') {
      delete payload.emailPassword;
    }
    
    updateSettingsMutation.mutate(payload);
  };

  const updateField = (field: keyof SettingsData, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // Early returns for access control and loading
  if (!isSuperAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg font-medium">Access Denied</p>
          <p className="text-sm text-muted-foreground">Only Super Admin can access settings.</p>
        </div>
      </div>
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Log errors but continue rendering with defaults
  if (settingsError) {
    console.error('Settings error:', settingsError);
    // Show a toast notification but don't block rendering
    if (!settingsData) {
      toast.error('Failed to load settings', {
        description: 'Using default values. You can still make changes.',
      });
    }
  }

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure system preferences and SLA settings.</p>
      </motion.div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="email">Email Config</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="sla">SLA Settings</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="account" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Account Settings
              </CardTitle>
              <CardDescription>Update your login email and password</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account-email">Email Address</Label>
                <Input
                  id="account-email"
                  type="email"
                  value={accountForm.email}
                  onChange={(e) => setAccountForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="your-email@example.com"
                />
                <p className="text-xs text-muted-foreground">Your login email address</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={accountForm.currentPassword}
                  onChange={(e) => setAccountForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  placeholder="Enter current password (required to change password)"
                />
                <p className="text-xs text-muted-foreground">Required if you want to change your password</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={accountForm.newPassword}
                  onChange={(e) => setAccountForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  placeholder="Enter new password (leave blank to keep current)"
                />
                <p className="text-xs text-muted-foreground">Leave blank if you don't want to change password</p>
              </div>
              {accountForm.newPassword && (
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm New Password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    value={accountForm.confirmPassword}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                    placeholder="Confirm new password"
                  />
                </div>
              )}
              <div className="flex justify-end pt-4">
                <Button
                  onClick={() => {
                    // Validate
                    if (accountForm.newPassword && accountForm.newPassword !== accountForm.confirmPassword) {
                      toast.error('Passwords do not match');
                      return;
                    }

                    if (accountForm.newPassword && !accountForm.currentPassword) {
                      toast.error('Current password is required to change password');
                      return;
                    }

                    // Prepare payload
                    const payload: any = {};
                    if (accountForm.email !== user?.email) {
                      payload.email = accountForm.email;
                    }
                    if (accountForm.newPassword) {
                      payload.currentPassword = accountForm.currentPassword;
                      payload.newPassword = accountForm.newPassword;
                    }

                    if (Object.keys(payload).length === 0) {
                      toast.info('No changes to save');
                      return;
                    }

                    updateAccountMutation.mutate(payload);
                  }}
                  disabled={updateAccountMutation.isPending}
                >
                  {updateAccountMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Update Account
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="general" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SettingsIcon className="h-5 w-5" />
                General Settings
              </CardTitle>
              <CardDescription>Configure basic system settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="company">Company Name</Label>
                <Input
                  id="company"
                  value={formData.companyName || ''}
                  onChange={(e) => updateField('companyName', e.target.value)}
                  placeholder="Enter company name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">System Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.systemEmail || ''}
                  onChange={(e) => updateField('systemEmail', e.target.value)}
                  placeholder="Enter system email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Input
                  id="timezone"
                  value={formData.timezone || ''}
                  onChange={(e) => updateField('timezone', e.target.value)}
                  placeholder="Enter timezone"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="email" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Configuration
              </CardTitle>
              <CardDescription>Configure Gmail account and password for sending emails</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email-host">SMTP Host</Label>
                <Input
                  id="email-host"
                  value={formData.emailHost || 'smtp.gmail.com'}
                  onChange={(e) => updateField('emailHost', e.target.value)}
                  placeholder="smtp.gmail.com"
                />
                <p className="text-xs text-muted-foreground">Gmail SMTP server (usually smtp.gmail.com)</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-port">SMTP Port</Label>
                <Input
                  id="email-port"
                  type="number"
                  value={formData.emailPort || 587}
                  onChange={(e) => updateField('emailPort', parseInt(e.target.value) || 587)}
                  placeholder="587"
                  min="1"
                  max="65535"
                />
                <p className="text-xs text-muted-foreground">Gmail SMTP port (587 for TLS, 465 for SSL)</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-user">Gmail Address</Label>
                <Input
                  id="email-user"
                  type="email"
                  value={formData.emailUser || ''}
                  onChange={(e) => updateField('emailUser', e.target.value)}
                  placeholder="your-email@gmail.com"
                />
                <p className="text-xs text-muted-foreground">Your Gmail address used for sending emails</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-password">Gmail App Password</Label>
                <Input
                  id="email-password"
                  type="password"
                  value={formData.emailPassword || ''}
                  onChange={(e) => updateField('emailPassword', e.target.value)}
                  placeholder="Enter new Gmail App Password (leave blank to keep current)"
                />
                <p className="text-xs text-muted-foreground">
                  Google App Password (not your regular Gmail password). Leave blank to keep the current password.
                  <a 
                    href="https://support.google.com/accounts/answer/185833" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-primary hover:underline ml-1"
                  >
                    Learn how to create one
                  </a>
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-from">From Email Address</Label>
                <Input
                  id="email-from"
                  type="email"
                  value={formData.emailFrom || ''}
                  onChange={(e) => updateField('emailFrom', e.target.value)}
                  placeholder="noreply@yourcompany.com"
                />
                <p className="text-xs text-muted-foreground">Email address shown in the 'From' field (can be same as Gmail address)</p>
              </div>
              <div className="rounded-lg border border-warning/50 bg-warning/5 p-4">
                <p className="text-sm font-medium text-warning-foreground mb-2">Important Security Note</p>
                <p className="text-xs text-muted-foreground">
                  Your Gmail App Password is stored securely in the database. Make sure to use a dedicated App Password 
                  (not your main Gmail password) for security. You can revoke App Passwords at any time from your Google Account settings.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>Configure how and when you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive email updates for new requests</p>
                </div>
                <Switch
                  checked={formData.emailNotifications ?? true}
                  onCheckedChange={(checked) => updateField('emailNotifications', checked)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>SLA Reminders</Label>
                  <p className="text-sm text-muted-foreground">Get notified before SLA deadlines</p>
                </div>
                <Switch
                  checked={formData.slaReminders ?? true}
                  onCheckedChange={(checked) => updateField('slaReminders', checked)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Approval Alerts</Label>
                  <p className="text-sm text-muted-foreground">Notifications for approval actions</p>
                </div>
                <Switch
                  checked={formData.approvalAlerts ?? true}
                  onCheckedChange={(checked) => updateField('approvalAlerts', checked)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Customer Updates</Label>
                  <p className="text-sm text-muted-foreground">Send status updates to customers</p>
                </div>
                <Switch
                  checked={formData.customerUpdates ?? true}
                  onCheckedChange={(checked) => updateField('customerUpdates', checked)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Templates
              </CardTitle>
              <CardDescription>Customize email notification templates</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Button variant="outline" className="w-full justify-start">
                  Request Submitted Template
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  Stage Approved Template
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  Request Completed Template
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  Request Rejected Template
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sla" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                SLA Configuration
              </CardTitle>
              <CardDescription>Set time limits for each workflow stage</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="marketing-sla">Marketing Review (hours)</Label>
                  <Input
                    id="marketing-sla"
                    type="number"
                    value={formData.marketingSLA || 48}
                    onChange={(e) => updateField('marketingSLA', parseInt(e.target.value) || 48)}
                    min="1"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-sla">Contract Review (hours)</Label>
                  <Input
                    id="contract-sla"
                    type="number"
                    value={formData.contractSLA || 72}
                    onChange={(e) => updateField('contractSLA', parseInt(e.target.value) || 72)}
                    min="1"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="technical-sla">Technical Review (hours)</Label>
                  <Input
                    id="technical-sla"
                    type="number"
                    value={formData.technicalSLA || 48}
                    onChange={(e) => updateField('technicalSLA', parseInt(e.target.value) || 48)}
                    min="1"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-border p-4">
                <h4 className="mb-3 font-medium">Escalation Settings</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto-escalate to Admin</Label>
                      <p className="text-sm text-muted-foreground">When SLA is {formData.escalationThreshold || 50}% exceeded</p>
                    </div>
                    <Switch
                      checked={formData.autoEscalateToAdmin ?? true}
                      onCheckedChange={(checked) => updateField('autoEscalateToAdmin', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto-escalate to Super Admin</Label>
                      <p className="text-sm text-muted-foreground">When SLA is 100% exceeded</p>
                    </div>
                    <Switch
                      checked={formData.autoEscalateToSuperAdmin ?? true}
                      onCheckedChange={(checked) => updateField('autoEscalateToSuperAdmin', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto-assign backup staff</Label>
                      <p className="text-sm text-muted-foreground">Reassign to backup when overdue</p>
                    </div>
                    <Switch
                      checked={formData.autoAssignBackupStaff ?? false}
                      onCheckedChange={(checked) => updateField('autoAssignBackupStaff', checked)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="escalation-threshold">Escalation Threshold (%)</Label>
                    <Input
                      id="escalation-threshold"
                      type="number"
                      value={formData.escalationThreshold || 50}
                      onChange={(e) => updateField('escalationThreshold', parseInt(e.target.value) || 50)}
                      min="0"
                      max="100"
                    />
                    <p className="text-xs text-muted-foreground">Escalate to admin when SLA is this percentage exceeded</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Security Settings
              </CardTitle>
              <CardDescription>Configure security and access settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Two-Factor Authentication</Label>
                  <p className="text-sm text-muted-foreground">Require 2FA for all admin accounts</p>
                </div>
                <Switch
                  checked={formData.twoFactorAuth ?? false}
                  onCheckedChange={(checked) => updateField('twoFactorAuth', checked)}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Session Timeout</Label>
                  <p className="text-sm text-muted-foreground">Auto-logout after inactivity</p>
                </div>
                <Switch
                  checked={formData.sessionTimeout ?? true}
                  onCheckedChange={(checked) => updateField('sessionTimeout', checked)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="session-duration">Session Duration (minutes)</Label>
                <Input
                  id="session-duration"
                  type="number"
                  value={formData.sessionDuration || 60}
                  onChange={(e) => updateField('sessionDuration', parseInt(e.target.value) || 60)}
                  min="1"
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label>Audit Logging</Label>
                  <p className="text-sm text-muted-foreground">Log all user actions</p>
                </div>
                <Switch
                  checked={formData.auditLogging ?? true}
                  onCheckedChange={(checked) => updateField('auditLogging', checked)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone - Delete All Requests */}
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Danger Zone
              </CardTitle>
              <CardDescription>Irreversible and destructive actions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h4 className="font-semibold text-destructive mb-1">Delete All Requests</h4>
                    <p className="text-sm text-muted-foreground">
                      Permanently delete all customer requests from the system. This action cannot be undone.
                      All related notifications will also be deleted.
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        disabled={deleteAllRequestsMutation.isPending}
                        className="ml-4"
                      >
                        {deleteAllRequestsMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Deleting...
                          </>
                        ) : (
                          <>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete All Requests
                          </>
                        )}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                          <AlertTriangle className="h-5 w-5" />
                          Are you absolutely sure?
                        </AlertDialogTitle>
                        <AlertDialogDescription className="pt-4">
                          This action cannot be undone. This will permanently delete:
                          <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                            <li>All customer requests from the database</li>
                            <li>All related notifications</li>
                            <li>All request history and audit logs related to requests</li>
                          </ul>
                          <p className="mt-4 font-semibold text-destructive">
                            This action is irreversible!
                          </p>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteAllRequestsMutation.mutate()}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Yes, Delete All Requests
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button
          variant="accent"
          onClick={handleSave}
          disabled={updateSettingsMutation.isPending}
        >
          {updateSettingsMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save Changes
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default Settings;
