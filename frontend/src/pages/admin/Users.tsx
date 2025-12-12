import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminAPI, productsAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { User, UserRole } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, Edit, Trash2, MoreHorizontal, UserCircle, Shield, Mail, Loader2, Package } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  marketing_admin: 'Marketing Admin',
  contract_admin: 'Contract Admin',
  technical_admin: 'Technical Admin',
  marketing_staff: 'Marketing Staff',
  contract_staff: 'Contract Staff',
  technical_staff: 'Technical Staff',
};

const roleVariants: Record<string, 'default' | 'secondary' | 'info' | 'warning' | 'success'> = {
  super_admin: 'default',
  marketing_admin: 'info',
  contract_admin: 'info',
  technical_admin: 'info',
  marketing_staff: 'secondary',
  contract_staff: 'secondary',
  technical_staff: 'secondary',
};

const Users = () => {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAssignProductsModalOpen, setIsAssignProductsModalOpen] = useState(false);
  const [assigningUser, setAssigningUser] = useState<any | null>(null);
  const [selectedProductsForAssignment, setSelectedProductsForAssignment] = useState<string[]>([]);
  const [assigningProductsLoading, setAssigningProductsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: '' as UserRole | '',
    department: '' as 'marketing' | 'contract' | 'technical' | '',
    selectedProducts: [] as string[],
  });

  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isAdmin = currentUser?.role?.includes('_admin') || isSuperAdmin;
  const canCreateUsers = isSuperAdmin || isAdmin; // Admins can create staff

  // Get current user's department
  const getDepartment = () => {
    if (!currentUser?.role) return null;
    if (currentUser.role.includes('marketing')) return 'marketing';
    if (currentUser.role.includes('contract')) return 'contract';
    if (currentUser.role.includes('technical')) return 'technical';
    return null;
  };

  const currentUserDepartment = getDepartment();

  // Fetch users
  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const data = await adminAPI.getUsers();
      return Array.isArray(data) ? data : [];
    },
  });

  const users = Array.isArray(usersData) ? usersData : [];

  // Fetch products for assignment - filter by department for admins
  const { data: productsData } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const data = await productsAPI.getAll();
      return Array.isArray(data) ? data : [];
    },
    enabled: true, // Always fetch products to show assignments in table
  });

  // Filter products based on user role
  const allProducts = Array.isArray(productsData) ? productsData : [];
  // Show all products to admins - they can assign staff to any product
  const products = allProducts;

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async (userData: {
      name: string;
      email: string;
      password: string;
      role: string;
      department?: string;
      productIds?: string[];
    }) => {
      const result = await adminAPI.createUser(userData);
      
      // Assign products if provided
      const resultData = result as any;
      if (userData.productIds && userData.productIds.length > 0 && resultData?.data?.id) {
        // Determine which department staff type based on role
        let staffType: 'marketing' | 'contract' | 'technical' | null = null;
        if (userData.role.includes('marketing')) staffType = 'marketing';
        else if (userData.role.includes('contract')) staffType = 'contract';
        else if (userData.role.includes('technical')) staffType = 'technical';
        
        if (staffType) {
          try {
            // Assign user to each selected product
            await Promise.all(
              userData.productIds.map((productId: string) =>
                productsAPI.assignStaff(productId, staffType!, [resultData.data.id])
              )
            );
          } catch (error: any) {
            // If product assignment fails, still show success for user creation
            console.error('Error assigning products:', error);
            toast.warning('User created but some products could not be assigned', {
              description: error.message || 'Please assign products manually',
            });
          }
        }
      }
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('User created and products assigned successfully');
      setIsCreateModalOpen(false);
      setFormData({ name: '', email: '', password: '', role: '', department: '', selectedProducts: [] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create user');
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, userData }: { id: string; userData: any }) => {
      return adminAPI.updateUser(id, userData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User updated successfully');
      setEditingUser(null);
      setFormData({ name: '', email: '', password: '', role: '', department: '', selectedProducts: [] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update user');
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      return adminAPI.deleteUser(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to delete user');
    },
  });

  const filteredUsers = Array.isArray(users) ? users.filter((user: any) => {
    // Filter out inactive users (soft deleted)
    if (user.isActive === false) return false;
    
    const searchLower = searchQuery.toLowerCase();
    return (
      user.name?.toLowerCase().includes(searchLower) ||
      user.email?.toLowerCase().includes(searchLower) ||
      roleLabels[user.role]?.toLowerCase().includes(searchLower)
    );
  }) : [];

  const handleOpenCreate = () => {
    // Pre-fill department for admins
    const initialDepartment = !isSuperAdmin && currentUserDepartment ? currentUserDepartment : '';
    const initialRole = !isSuperAdmin && currentUserDepartment ? `${currentUserDepartment}_staff` : '';
    setFormData({ 
      name: '', 
      email: '', 
      password: '', 
      role: initialRole as UserRole | '', 
      department: initialDepartment as 'marketing' | 'contract' | 'technical' | '', 
      selectedProducts: [] 
    });
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (user: any) => {
    setFormData({
      name: user.name || '',
      email: user.email || '',
      password: '',
      role: user.role || '',
      department: user.department || '',
      selectedProducts: [],
    });
    setEditingUser(user);
  };

  const handleSave = () => {
    if (!formData.name || !formData.email || !formData.role) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Check if department is required
    const adminRoles = ['marketing_admin', 'contract_admin', 'technical_admin'];
    const staffRoles = ['marketing_staff', 'contract_staff', 'technical_staff'];
    
    if ((adminRoles.includes(formData.role) || staffRoles.includes(formData.role)) && !formData.department) {
      toast.error('Department is required for this role');
      return;
    }

    // For admins (non-super-admin), ensure they can only create staff in their department
    if (!isSuperAdmin && !editingUser) {
      if (adminRoles.includes(formData.role)) {
        toast.error('You can only create staff members, not other admins');
        return;
      }
      
      if (currentUserDepartment && formData.department !== currentUserDepartment) {
        toast.error(`You can only create staff in the ${currentUserDepartment} department`);
        return;
      }

      // Auto-set department if not set
      if (!formData.department && currentUserDepartment) {
        formData.department = currentUserDepartment as 'marketing' | 'contract' | 'technical';
      }
    }

    if (editingUser) {
      // Update user
      const updateData: any = {
        name: formData.name,
        email: formData.email,
        role: formData.role,
      };
      
      if (formData.department) {
        updateData.department = formData.department;
      }
      
      if (formData.password) {
        updateData.password = formData.password;
      }

      updateUserMutation.mutate({ id: editingUser._id || editingUser.id, userData: updateData });
    } else {
      // Create user
      if (!formData.password) {
        toast.error('Password is required for new users');
        return;
      }

      const createData: any = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: formData.role,
      };

      if (formData.department) {
        createData.department = formData.department;
      }

      // Add product IDs if selected
      if (formData.selectedProducts.length > 0) {
        createData.productIds = formData.selectedProducts;
      }

      createUserMutation.mutate(createData);
    }
  };

  const handleDelete = (user: any) => {
    if (user.role === 'super_admin') {
      toast.error('Cannot delete super admin');
      return;
    }

    if (window.confirm(`Are you sure you want to delete ${user.name}?`)) {
      deleteUserMutation.mutate(user._id || user.id);
    }
  };

  const getDepartmentForRole = (role: string): string | null => {
    if (role.includes('marketing')) return 'marketing';
    if (role.includes('contract')) return 'contract';
    if (role.includes('technical')) return 'technical';
    return null;
  };

  const handleRoleChange = (role: string) => {
    // For admins (non-super-admin), they can only create staff in their department
    if (!isSuperAdmin && currentUserDepartment) {
      // Auto-set to their department's staff role
      const staffRole = `${currentUserDepartment}_staff`;
      if (role !== staffRole) {
        // Force the role to match their department
        setFormData({ 
          ...formData, 
          role: staffRole as UserRole, 
          department: currentUserDepartment as 'marketing' | 'contract' | 'technical', 
          selectedProducts: [] 
        });
        return;
      }
    }
    
    const department = getDepartmentForRole(role);
    setFormData({ 
      ...formData, 
      role: role as UserRole, 
      department: (department || '') as 'marketing' | 'contract' | 'technical' | '', 
      selectedProducts: [] 
    });
  };

  const toggleProductSelection = (productId: string) => {
    setFormData(prev => ({
      ...prev,
      selectedProducts: prev.selectedProducts.includes(productId)
        ? prev.selectedProducts.filter(id => id !== productId)
        : [...prev.selectedProducts, productId]
    }));
  };

  const handleOpenAssignProducts = (user: any) => {
    setAssigningUser(user);
    setIsAssignProductsModalOpen(true);
  };

  // Initialize selected products when modal opens and products are loaded
  useEffect(() => {
    if (isAssignProductsModalOpen && assigningUser && productsData) {
      const allProducts = Array.isArray(productsData) ? productsData : [];
      const staffType = assigningUser.role?.includes('marketing') ? 'marketing' 
        : assigningUser.role?.includes('contract') ? 'contract' 
        : assigningUser.role?.includes('technical') ? 'technical' 
        : null;
      
      if (staffType) {
        const assignedProductIds: string[] = [];
        allProducts.forEach((product: any) => {
          const currentStaff = product[`${staffType}Staff`] || [];
          const currentStaffIds = currentStaff.map((s: any) => 
            typeof s === 'string' ? s : (s._id || s.id)
          );
          const userId = String(assigningUser._id || assigningUser.id);
          if (currentStaffIds.includes(userId)) {
            const productId = product._id || product.id;
            assignedProductIds.push(productId);
          }
        });
        setSelectedProductsForAssignment(assignedProductIds);
      }
    }
  }, [isAssignProductsModalOpen, assigningUser, productsData]);

  const handleAssignProductsToUser = async () => {
    if (!assigningUser) return;

    setAssigningProductsLoading(true);
    try {
      // Determine which department staff type based on user role
      let staffType: 'marketing' | 'contract' | 'technical' | null = null;
      if (assigningUser.role.includes('marketing')) staffType = 'marketing';
      else if (assigningUser.role.includes('contract')) staffType = 'contract';
      else if (assigningUser.role.includes('technical')) staffType = 'technical';

      if (!staffType) {
        toast.error('Invalid user role for product assignment');
        return;
      }

      // Get all products to check current assignments
      const allProducts = Array.isArray(productsData) ? productsData : [];
      
      // For each product, update the staff assignment
      await Promise.all(
        allProducts.map(async (product: any) => {
          const productId = product._id || product.id;
          const currentStaff = product[`${staffType}Staff`] || [];
          const currentStaffIds = currentStaff.map((s: any) => 
            typeof s === 'string' ? s : (s._id || s.id)
          );
          const userId = String(assigningUser._id || assigningUser.id);

          // If product is selected, add user if not already there
          if (selectedProductsForAssignment.includes(productId)) {
            if (!currentStaffIds.includes(userId)) {
              await productsAPI.assignStaff(productId, staffType, [...currentStaffIds, userId]);
            }
          } else {
            // If product is not selected, remove user if present
            if (currentStaffIds.includes(userId)) {
              const updatedStaffIds = currentStaffIds.filter((id: string) => id !== userId);
              await productsAPI.assignStaff(productId, staffType, updatedStaffIds);
            }
          }
        })
      );

      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Products assigned successfully');
      setIsAssignProductsModalOpen(false);
      setAssigningUser(null);
      setSelectedProductsForAssignment([]);
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign products');
    } finally {
      setAssigningProductsLoading(false);
    }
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
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="text-muted-foreground">Manage administrators and staff members.</p>
        </div>
        {canCreateUsers && (
          <Button variant="accent" onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />
            {isSuperAdmin ? 'Add User' : 'Add Staff'}
          </Button>
        )}
      </motion.div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search users..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-border bg-card shadow-soft">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Assigned Products</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user: any) => {
                  // Get assigned products for this user
                  const getUserAssignedProducts = () => {
                    if (!user.role?.includes('_staff')) return [];
                    
                    const staffType = user.role.includes('marketing') ? 'marketing' 
                      : user.role.includes('contract') ? 'contract' 
                      : user.role.includes('technical') ? 'technical' 
                      : null;
                    
                    if (!staffType || !productsData) return [];
                    
                    const allProducts = Array.isArray(productsData) ? productsData : [];
                    const userId = String(user._id || user.id);
                    
                    return allProducts.filter((product: any) => {
                      const currentStaff = product[`${staffType}Staff`] || [];
                      const currentStaffIds = currentStaff.map((s: any) => 
                        typeof s === 'string' ? s : (s._id || s.id)
                      );
                      return currentStaffIds.includes(userId);
                    });
                  };
                  
                  const assignedProducts = getUserAssignedProducts();
                  
                  return (
                  <TableRow key={user._id || user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary">
                          <UserCircle className="h-5 w-5 text-primary-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">{user.name}</p>
                          <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Mail className="h-3 w-3" />
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={roleVariants[user.role] || 'default'}>
                        {user.role === 'super_admin' && <Shield className="mr-1 h-3 w-3" />}
                        {roleLabels[user.role] || user.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">
                      {user.department || '-'}
                    </TableCell>
                    <TableCell>
                      {user.role?.includes('_staff') ? (
                        assignedProducts.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {assignedProducts.slice(0, 3).map((product: any) => (
                              <Badge key={product._id || product.id} variant="outline" className="text-xs">
                                {product.name || product.title}
                              </Badge>
                            ))}
                            {assignedProducts.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{assignedProducts.length - 3} more
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">No products assigned</span>
                        )
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.isActive !== false ? 'success' : 'secondary'}>
                        {user.isActive !== false ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {user.createdAt ? format(new Date(user.createdAt), 'MMM d, yyyy') : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleOpenEdit(user)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          {/* Show Assign Products for staff members */}
                          {canCreateUsers && user.role?.includes('_staff') && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleOpenAssignProducts(user)}>
                                <Package className="mr-2 h-4 w-4" />
                                Assign Products
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDelete(user)}
                            disabled={user.role === 'super_admin'}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={isCreateModalOpen || !!editingUser} onOpenChange={() => {
        setIsCreateModalOpen(false);
        setEditingUser(null);
        setFormData({ name: '', email: '', password: '', role: '', department: '', selectedProducts: [] });
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'Edit User' : 'Create User'}</DialogTitle>
            <DialogDescription>
              {editingUser ? 'Update user details and role.' : 'Add a new user to the system.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john@company.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password {!editingUser && '*'}</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder={editingUser ? 'Leave blank to keep current password' : 'Enter password'}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Role *</Label>
              <Select value={formData.role} onValueChange={handleRoleChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {isSuperAdmin && (
                    <>
                      <SelectItem value="marketing_admin">Marketing Admin</SelectItem>
                      <SelectItem value="contract_admin">Contract Admin</SelectItem>
                      <SelectItem value="technical_admin">Technical Admin</SelectItem>
                    </>
                  )}
                  {isSuperAdmin ? (
                    <>
                      <SelectItem value="marketing_staff">Marketing Staff</SelectItem>
                      <SelectItem value="contract_staff">Contract Staff</SelectItem>
                      <SelectItem value="technical_staff">Technical Staff</SelectItem>
                    </>
                  ) : (
                    // Admins can only create staff in their department
                    currentUserDepartment && (
                      <SelectItem value={`${currentUserDepartment}_staff`}>
                        {currentUserDepartment.charAt(0).toUpperCase() + currentUserDepartment.slice(1)} Staff
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>
            {formData.role && (formData.role.includes('_admin') || formData.role.includes('_staff')) && (
              <div className="space-y-2">
                <Label htmlFor="department">Department *</Label>
                {!isSuperAdmin && currentUserDepartment ? (
                  // For admins, show department as read-only
                  <Input
                    id="department"
                    value={currentUserDepartment.charAt(0).toUpperCase() + currentUserDepartment.slice(1)}
                    disabled
                    className="bg-muted"
                  />
                ) : (
                  <Select
                    value={formData.department}
                    onValueChange={(v) => setFormData({ ...formData, department: v as any })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="marketing">Marketing</SelectItem>
                      <SelectItem value="contract">Contract</SelectItem>
                      <SelectItem value="technical">Technical</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Product Assignment - For Super Admin and Admins when creating staff */}
            {canCreateUsers && !editingUser && formData.role && formData.role.includes('_staff') && (
              <div className="space-y-3 border-t pt-4">
                <div className="space-y-2">
                  <Label className="text-base font-semibold">Assign Products (Optional)</Label>
                  <p className="text-sm text-muted-foreground">
                    {isSuperAdmin 
                      ? `Select products to assign this staff member to. They will be assigned to the ${formData.role.includes('marketing') ? 'marketing' : formData.role.includes('contract') ? 'contract' : 'technical'} department of selected products.`
                      : `Select products to assign this staff member to. They will receive notifications for requests on these products.`
                    }
                  </p>
                </div>
                {!productsData ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">Loading products...</span>
                  </div>
                ) : products.length === 0 ? (
                  <div className="border rounded-lg p-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      {isSuperAdmin 
                        ? 'No products available. Create a product first.'
                        : `No products available for ${currentUserDepartment} department.`
                      }
                    </p>
                  </div>
                ) : (
                  <ScrollArea className="h-64 border rounded-lg p-4">
                    <div className="space-y-3">
                      {products.map((product: any) => {
                        const productId = product._id || product.id;
                        const isSelected = formData.selectedProducts.includes(productId);
                        return (
                          <div key={productId} className="flex items-start space-x-3 p-2 hover:bg-muted rounded-lg transition-colors">
                            <Checkbox
                              id={`product-${productId}`}
                              checked={isSelected}
                              onCheckedChange={() => toggleProductSelection(productId)}
                              className="mt-1"
                            />
                            <Label
                              htmlFor={`product-${productId}`}
                              className="flex-1 cursor-pointer"
                            >
                              <div>
                                <p className="font-medium text-sm">{product.name || product.title}</p>
                                {product.description && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                    {product.description}
                                  </p>
                                )}
                              </div>
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
                {formData.selectedProducts.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {formData.selectedProducts.length} product{formData.selectedProducts.length !== 1 ? 's' : ''} selected
                  </p>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateModalOpen(false);
                setEditingUser(null);
                setFormData({ name: '', email: '', password: '', role: '', department: '', selectedProducts: [] });
              }}
              disabled={createUserMutation.isPending || updateUserMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="accent"
              onClick={handleSave}
              disabled={createUserMutation.isPending || updateUserMutation.isPending}
            >
              {(createUserMutation.isPending || updateUserMutation.isPending) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Products to User Modal */}
      <Dialog
        open={isAssignProductsModalOpen}
        onOpenChange={(open) => {
          setIsAssignProductsModalOpen(open);
          if (!open) {
            setAssigningUser(null);
            setSelectedProductsForAssignment([]);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign Products to {assigningUser?.name}</DialogTitle>
            <DialogDescription>
              Select products to assign this staff member to. They will receive notifications for requests on these products.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {!productsData || (Array.isArray(productsData) && productsData.length === 0) ? (
              <p className="text-sm text-muted-foreground py-4">Loading products...</p>
            ) : products.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">No products available for assignment</p>
            ) : (
              <ScrollArea className="h-96 border rounded-lg p-4">
                <div className="space-y-3">
                  {products.map((product: any) => {
                    const productId = product._id || product.id;
                    const isSelected = selectedProductsForAssignment.includes(productId);

                    return (
                      <div key={productId} className="flex items-center space-x-2 p-2 hover:bg-muted rounded">
                        <Checkbox
                          id={`assign-product-${productId}`}
                          checked={isSelected}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedProductsForAssignment(prev => [...prev, productId]);
                            } else {
                              setSelectedProductsForAssignment(prev => prev.filter(id => id !== productId));
                            }
                          }}
                        />
                        <Label
                          htmlFor={`assign-product-${productId}`}
                          className="flex-1 cursor-pointer"
                        >
                          <div>
                            <p className="font-medium">{product.name || product.title}</p>
                            {product.description && (
                              <p className="text-xs text-muted-foreground">{product.description}</p>
                            )}
                          </div>
                        </Label>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAssignProductsModalOpen(false);
                setAssigningUser(null);
                setSelectedProductsForAssignment([]);
              }}
              disabled={assigningProductsLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAssignProductsToUser}
              disabled={assigningProductsLoading}
            >
              {assigningProductsLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                <>
                  <Package className="mr-2 h-4 w-4" />
                  Assign Products
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Users;
