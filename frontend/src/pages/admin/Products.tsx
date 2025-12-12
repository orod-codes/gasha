import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Plus, Edit, Trash2, Users, MoreHorizontal, FileText, Loader2, X, GripVertical, Download, ExternalLink, Upload, Image as ImageIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { productsAPI, adminAPI, uploadAPI } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';

// Form field types
const FORM_FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'multiselect', label: 'Multi-select' },
  { value: 'checkbox', label: 'Checkbox' },
];

interface FormField {
  name: string;
  label: string;
  type: string;
  options?: string[];
  required: boolean;
  placeholder?: string;
  order: number;
}

const Products = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAssignStaffModalOpen, setIsAssignStaffModalOpen] = useState(false);
  const [assigningProduct, setAssigningProduct] = useState<any | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<any | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    imageUrl: '',
    downloadUrl: '',
    redirectUrl: '',
    formFields: [] as FormField[],
  });
  const [staffAssignments, setStaffAssignments] = useState({
    marketing: [] as string[],
    contract: [] as string[],
    technical: [] as string[],
  });
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>('');
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const isSuperAdmin = user?.role === 'super_admin';
  const isAdmin = user?.role?.includes('_admin') || isSuperAdmin;

  // Fetch products
  const { data: products = [], isLoading } = useQuery<any[]>({
    queryKey: ['products'],
    queryFn: async () => {
      const data = await productsAPI.getAll();
      if (!Array.isArray(data)) return [];
      return data.map((p: any) => {
        // Handle staff - can be array of IDs or populated objects
        const getStaffIds = (staff: any[]) => {
          if (!staff || staff.length === 0) return [];
          return staff.map((s) => (typeof s === 'string' ? s : s._id || s.id));
        };

        // Handle image URL - if it's a relative path, make it absolute
        let imageUrl = p.imageUrl || '';
        if (imageUrl && !imageUrl.startsWith('http') && imageUrl.startsWith('/')) {
          const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
          const baseUrl = API_BASE_URL.replace('/api', '');
          imageUrl = `${baseUrl}${imageUrl}`;
        }

        return {
          id: p._id || p.id,
          name: p.name,
          description: p.description || '',
          imageUrl: imageUrl,
          downloadUrl: p.downloadUrl || '',
          redirectUrl: p.redirectUrl || '',
          formFields: p.formFields || [],
          marketingStaff: getStaffIds(p.marketingStaff || []),
          contractStaff: getStaffIds(p.contractStaff || []),
          technicalStaff: getStaffIds(p.technicalStaff || []),
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        };
      });
    },
  });

  // Fetch all users for staff assignment
  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: async (): Promise<any[]> => {
      const data = await adminAPI.getUsers();
      return Array.isArray(data) ? data : [];
    },
    enabled: isAdmin,
  });

  // Get current user's department
  const getDepartment = () => {
    if (!user?.role) return null;
    if (user.role.includes('marketing')) return 'marketing';
    if (user.role.includes('contract')) return 'contract';
    if (user.role.includes('technical')) return 'technical';
    return null;
  };

  const currentUserDepartment = getDepartment();

  // Filter users by role and department
  // Only Super Admin can assign admins, so filter accordingly
  // Regular admins can only assign staff from their own department
  const marketingStaff = Array.isArray(allUsers) 
    ? allUsers.filter((u: any) => {
        if (isSuperAdmin) {
          // Super Admin can assign both staff and admins
          return u.role === 'marketing_staff' || u.role === 'marketing_admin';
        }
        // Regular admins can only assign staff from their department
        if (currentUserDepartment === 'marketing') {
          return u.role === 'marketing_staff' && u.department === 'marketing';
        }
        return false; // Admins from other departments can't assign marketing staff
      })
    : [];
  
  const contractStaff = Array.isArray(allUsers)
    ? allUsers.filter((u: any) => {
        if (isSuperAdmin) {
          // Super Admin can assign both staff and admins
          return u.role === 'contract_staff' || u.role === 'contract_admin';
        }
        // Regular admins can only assign staff from their department
        if (currentUserDepartment === 'contract') {
          return u.role === 'contract_staff' && u.department === 'contract';
        }
        return false; // Admins from other departments can't assign contract staff
      })
    : [];
  
  const technicalStaff = Array.isArray(allUsers)
    ? allUsers.filter((u: any) => {
        if (isSuperAdmin) {
          // Super Admin can assign both staff and admins
          return u.role === 'technical_staff' || u.role === 'technical_admin';
        }
        // Regular admins can only assign staff from their department
        if (currentUserDepartment === 'technical') {
          return u.role === 'technical_staff' && u.department === 'technical';
        }
        return false; // Admins from other departments can't assign technical staff
      })
    : [];

  // Create product mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => productsAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product created successfully');
      setIsCreateModalOpen(false);
      setFormData({ name: '', description: '', imageUrl: '', downloadUrl: '', redirectUrl: '', formFields: [] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to create product');
    },
  });

  // Update product mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => productsAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product updated successfully');
      setEditingProduct(null);
      setFormData({ name: '', description: '', imageUrl: '', downloadUrl: '', redirectUrl: '', formFields: [] });
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update product');
    },
  });

  // Delete product mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => productsAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product deleted successfully');
      setDeleteConfirmOpen(false);
      setProductToDelete(null);
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to delete product');
    },
  });

  const filteredProducts = products.filter((product: any) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (product.description || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenCreate = () => {
    setFormData({
      name: '',
      description: '',
      imageUrl: '',
      downloadUrl: '',
      redirectUrl: '',
      formFields: [],
    });
    setImagePreview('');
    setIsCreateModalOpen(true);
  };

  const handleOpenEdit = (product: any) => {
    // Ensure imageUrl is properly formatted (absolute URL if relative)
    let imageUrl = product.imageUrl || '';
    if (imageUrl && !imageUrl.startsWith('http') && imageUrl.startsWith('/')) {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const baseUrl = API_BASE_URL.replace('/api', '');
      imageUrl = `${baseUrl}${imageUrl}`;
    }
    
    setFormData({
      name: product.name,
      description: product.description || '',
      imageUrl: imageUrl,
      downloadUrl: product.downloadUrl || '',
      redirectUrl: product.redirectUrl || '',
      formFields: product.formFields || [],
    });
    setImagePreview(imageUrl);
    setEditingProduct(product);
  };

  const handleOpenAssignStaff = (product: any) => {
    setAssigningProduct(product);
    // Ensure all staff IDs are strings for consistent comparison
    const normalizeIds = (ids: any[]): string[] => {
      if (!ids || ids.length === 0) return [];
      return ids.map((id) => String(id)).filter(Boolean);
    };
    setStaffAssignments({
      marketing: normalizeIds(product.marketingStaff || []),
      contract: normalizeIds(product.contractStaff || []),
      technical: normalizeIds(product.technicalStaff || []),
    });
    setIsAssignStaffModalOpen(true);
  };

  const handleSave = () => {
    if (!formData.name.trim()) {
      toast.error('Product name is required');
      return;
    }

    // Validate form fields
    const invalidFields = formData.formFields.filter(
      (field) => !field.name.trim() || !field.label.trim()
    );
    if (invalidFields.length > 0) {
      toast.error('Please fill in all required form field details (name and label)');
      return;
    }

    // Validate field names (no spaces, alphanumeric and underscore only)
    const invalidFieldNames = formData.formFields.filter(
      (field) => !/^[a-zA-Z0-9_]+$/.test(field.name.trim())
    );
    if (invalidFieldNames.length > 0) {
      toast.error('Field names can only contain letters, numbers, and underscores (no spaces)');
      return;
    }

    // Check for duplicate field names
    const fieldNames = formData.formFields.map((f) => f.name.trim().toLowerCase());
    const duplicates = fieldNames.filter((name, index) => fieldNames.indexOf(name) !== index);
    if (duplicates.length > 0) {
      toast.error('Field names must be unique');
      return;
    }

    // Validate dropdown/multiselect have options
    const fieldsWithoutOptions = formData.formFields.filter(
      (field) => (field.type === 'dropdown' || field.type === 'multiselect') && 
                 (!field.options || field.options.length === 0)
    );
    if (fieldsWithoutOptions.length > 0) {
      toast.error('Dropdown and multiselect fields must have at least one option');
      return;
    }

    // Clean up form fields: remove options if not dropdown/multiselect
    const cleanedFormData = {
      ...formData,
      formFields: formData.formFields.map((field) => {
        const cleaned = { ...field };
        if (field.type !== 'dropdown' && field.type !== 'multiselect') {
          delete cleaned.options;
        }
        return cleaned;
      }),
    };

    if (editingProduct) {
      updateMutation.mutate({ id: editingProduct.id, data: cleanedFormData });
    } else {
      createMutation.mutate(cleanedFormData);
    }
  };

  const handleDelete = (product: any) => {
    setProductToDelete(product);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (productToDelete) {
      deleteMutation.mutate(productToDelete.id);
    }
  };

  const handleAssignStaff = async () => {
    if (!assigningProduct) return;

    setAssigningLoading(true);

    // Assign staff for each department
    const assignments = [
      { type: 'marketing', ids: staffAssignments.marketing },
      { type: 'contract', ids: staffAssignments.contract },
      { type: 'technical', ids: staffAssignments.technical },
    ];

    try {
      // Execute all assignments
      await Promise.all(
        assignments.map(({ type, ids }) =>
          productsAPI.assignStaff(assigningProduct.id, type, ids)
        )
      );
      
      // Invalidate queries and show success
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Staff assigned successfully');
      setIsAssignStaffModalOpen(false);
      setAssigningProduct(null);
      setStaffAssignments({ marketing: [], contract: [], technical: [] });
    } catch (error: any) {
      toast.error(error.message || 'Failed to assign staff');
    } finally {
      setAssigningLoading(false);
    }
  };

  // Form field management
  const addFormField = () => {
    const newField: FormField = {
      name: `field_${Date.now()}`,
      label: '',
      type: 'text',
      required: false,
      order: formData.formFields.length,
    };
    setFormData({
      ...formData,
      formFields: [...formData.formFields, newField],
    });
  };

  const updateFormField = (index: number, field: Partial<FormField>) => {
    const updatedFields = [...formData.formFields];
    updatedFields[index] = { ...updatedFields[index], ...field };
    setFormData({ ...formData, formFields: updatedFields });
  };

  const removeFormField = (index: number) => {
    const updatedFields = formData.formFields
      .filter((_, i) => i !== index)
      .map((field, i) => ({ ...field, order: i })); // Re-index order
    setFormData({ ...formData, formFields: updatedFields });
  };

  const getStaffName = (staffIds: string[]) => {
    if (!staffIds || staffIds.length === 0) return 'None';
    if (!Array.isArray(allUsers)) return 'Unknown';
    const staffNames = staffIds.map((id) => {
      const staff = allUsers.find((u: any) => (u._id || u.id) === id);
      return staff?.name || 'Unknown';
    });
    return staffNames.join(', ');
  };

  const toggleStaffSelection = (department: 'marketing' | 'contract' | 'technical', staffId: string) => {
    setStaffAssignments((prev) => {
      const current = prev[department];
      const isSelected = current.includes(staffId);
      return {
        ...prev,
        [department]: isSelected
          ? current.filter((id) => id !== staffId)
          : [...current, staffId],
      };
    });
  };

  // Handle image file upload
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    setUploadingImage(true);

    try {
      const result = await uploadAPI.uploadProductImage(file);
      
      // Construct full URL - result.url is like "/uploads/filename.jpg"
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const baseUrl = API_BASE_URL.replace('/api', '');
      const imageUrl = result.url.startsWith('http') 
        ? result.url 
        : `${baseUrl}${result.url.startsWith('/') ? result.url : '/' + result.url}`;
      
      setFormData({ ...formData, imageUrl });
      setImagePreview(imageUrl);
      toast.success('Image uploaded successfully');
    } catch (error: any) {
      toast.error(error.message || 'Failed to upload image');
    } finally {
      setUploadingImage(false);
      // Reset input
      event.target.value = '';
    }
  };

  // Handle image URL change
  const handleImageUrlChange = (url: string) => {
    setFormData({ ...formData, imageUrl: url });
    setImagePreview(url);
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
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-muted-foreground">Manage products and staff assignments.</p>
        </div>
        {isSuperAdmin && (
          <Button onClick={handleOpenCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Button>
        )}
      </motion.div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search products..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Products Table */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : filteredProducts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">No products found</p>
            <p className="text-sm text-muted-foreground">
              {searchQuery ? 'Try a different search term' : isSuperAdmin ? 'Create your first product' : 'No products available'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-xl border border-border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
                <TableHead>Form Fields</TableHead>
              <TableHead>Links</TableHead>
              <TableHead>Staff Assigned</TableHead>
              <TableHead>Updated</TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProducts.map((product: any) => (
              <TableRow key={product.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    {product.imageUrl ? (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg overflow-hidden bg-secondary flex-shrink-0">
                        <img 
                          src={product.imageUrl} 
                          alt={product.name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                            const parent = (e.target as HTMLImageElement).parentElement;
                            if (parent) {
                              parent.innerHTML = '<div class="flex h-12 w-12 items-center justify-center"><svg class="h-5 w-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg></div>';
                            }
                          }}
                        />
                      </div>
                    ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                    </div>
                    )}
                    <div>
                      <p className="font-medium">{product.name}</p>
                      <p className="line-clamp-1 max-w-xs text-sm text-muted-foreground">
                        {product.description || 'No description'}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                    <Badge variant={product.formFields?.length > 0 ? 'default' : 'secondary'}>
                      {product.formFields?.length > 0 ? 'Approval Required' : 'Direct Access'}
                  </Badge>
                </TableCell>
                <TableCell>
                    <Badge variant="outline">
                      {product.formFields?.length || 0} fields
                    </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1 text-xs">
                    {product.downloadUrl && (
                      <a 
                        href={product.downloadUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        <Download className="h-3 w-3" />
                        Download
                      </a>
                    )}
                    {product.redirectUrl && (
                      <a 
                        href={product.redirectUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Redirect
                      </a>
                    )}
                    {!product.downloadUrl && !product.redirectUrl && (
                      <span className="text-muted-foreground">No links</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                    <div className="flex flex-col gap-1 text-xs">
                      <span className="text-muted-foreground">
                        M: {getStaffName(product.marketingStaff || [])}
                      </span>
                      <span className="text-muted-foreground">
                        C: {getStaffName(product.contractStaff || [])}
                      </span>
                      <span className="text-muted-foreground">
                        T: {getStaffName(product.technicalStaff || [])}
                      </span>
                    </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {product.updatedAt
                    ? format(new Date(product.updatedAt), 'MMM d, yyyy')
                    : 'N/A'}
                </TableCell>
                  {isAdmin && (
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                          {isSuperAdmin && (
                            <>
                      <DropdownMenuItem onClick={() => handleOpenEdit(product)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          {isAdmin && (
                            <DropdownMenuItem onClick={() => handleOpenAssignStaff(product)}>
                              <Users className="mr-2 h-4 w-4" />
                              Assign Staff
                            </DropdownMenuItem>
                          )}
                          {isSuperAdmin && (
                            <>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          {isSuperAdmin && (
                            <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => handleDelete(product)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                            </>
                          )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
                  )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      )}

      {/* Create/Edit Product Modal */}
      <Dialog
        open={isCreateModalOpen || !!editingProduct}
        onOpenChange={() => {
        setIsCreateModalOpen(false);
        setEditingProduct(null);
          setFormData({ name: '', description: '', imageUrl: '', downloadUrl: '', redirectUrl: '', formFields: [] });
          setImagePreview('');
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Create Product'}</DialogTitle>
            <DialogDescription>
              {editingProduct
                ? 'Update product details and form fields.'
                : 'Add a new product to the catalog. You can add form fields for approval workflows.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Product name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Product description"
                rows={3}
              />
            </div>

            {/* Product Image/Logo */}
            <div className="space-y-3">
              <Label>Product Image/Logo</Label>
              
              {/* Upload Option */}
              <div className="space-y-2">
                <Label htmlFor="imageUpload" className="text-sm font-normal">
                  Upload Image
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="imageUpload"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploadingImage}
                    className="cursor-pointer"
                  />
                  {uploadingImage && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Upload an image file (max 5MB). Supported formats: JPG, PNG, GIF, WebP
                </p>
              </div>

              {/* OR Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>

              {/* URL Option */}
              <div className="space-y-2">
                <Label htmlFor="imageUrl" className="text-sm font-normal">
                  Image URL
                </Label>
                <Input
                  id="imageUrl"
                  type="url"
                  value={formData.imageUrl}
                  onChange={(e) => handleImageUrlChange(e.target.value)}
                  placeholder="https://example.com/product-image.png"
                />
                <p className="text-xs text-muted-foreground">
                  Enter a URL to an existing image
                </p>
              </div>

              {/* Image Preview */}
              {(imagePreview || formData.imageUrl) && (
                <div className="mt-3">
                  <Label className="text-sm mb-2 block">Preview:</Label>
                  <div className="border rounded-lg p-3 bg-muted/50">
                    <div className="relative">
                      <img 
                        src={imagePreview || formData.imageUrl} 
                        alt="Product preview" 
                        className="max-w-full h-40 object-contain rounded mx-auto"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                          const parent = target.parentElement;
                          if (parent) {
                            parent.innerHTML = `
                              <div class="flex flex-col items-center justify-center h-40 text-muted-foreground">
                                <svg class="h-8 w-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                                </svg>
                                <p class="text-sm">Failed to load image</p>
                              </div>
                            `;
                          }
                        }}
                      />
                      {formData.imageUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute top-2 right-2 h-6 w-6"
                          onClick={() => {
                            setFormData({ ...formData, imageUrl: '' });
                            setImagePreview('');
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Download and Redirect URLs */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="downloadUrl">Download URL</Label>
                <Input
                  id="downloadUrl"
                  type="url"
                  value={formData.downloadUrl}
                  onChange={(e) => setFormData({ ...formData, downloadUrl: e.target.value })}
                  placeholder="https://example.com/file.pdf"
                />
                <p className="text-xs text-muted-foreground">
                  Direct download link for the product
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="redirectUrl">Redirect URL</Label>
                <Input
                  id="redirectUrl"
                  type="url"
                  value={formData.redirectUrl}
                  onChange={(e) => setFormData({ ...formData, redirectUrl: e.target.value })}
                  placeholder="https://example.com/product-page"
                />
                <p className="text-xs text-muted-foreground">
                  External page link for the product
                </p>
              </div>
            </div>

            {/* Form Fields Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
              <Label>Form Fields</Label>
                <Button type="button" variant="outline" size="sm" onClick={addFormField}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Field
                </Button>
              </div>
              {formData.formFields.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                  No form fields. Products without form fields allow direct access.
                </p>
              ) : (
                <div className="space-y-3">
                  {formData.formFields.map((field, index) => (
                    <Card key={index}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-medium">Field {index + 1}</span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeFormField(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label>Field Name *</Label>
                            <Input
                              value={field.name}
                              onChange={(e) => {
                                // Auto-format: lowercase, replace spaces with underscores
                                const formatted = e.target.value
                                  .toLowerCase()
                                  .replace(/\s+/g, '_')
                                  .replace(/[^a-z0-9_]/g, '');
                                updateFormField(index, { name: formatted });
                              }}
                              placeholder="field_name"
                              pattern="[a-zA-Z0-9_]+"
                            />
                            <p className="text-xs text-muted-foreground">
                              Only letters, numbers, and underscores allowed
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label>Field Label *</Label>
                            <Input
                              value={field.label}
                              onChange={(e) =>
                                updateFormField(index, { label: e.target.value })
                              }
                              placeholder="Field Label"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Field Type *</Label>
                            <Select
                              value={field.type}
                              onValueChange={(value) => {
                                // Clear options if changing away from dropdown/multiselect
                                const updates: Partial<FormField> = { type: value };
                                if (value !== 'dropdown' && value !== 'multiselect') {
                                  updates.options = undefined;
                                }
                                updateFormField(index, updates);
                              }}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {FORM_FIELD_TYPES.map((type) => (
                                  <SelectItem key={type.value} value={type.value}>
                                    {type.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Placeholder</Label>
                            <Input
                              value={field.placeholder || ''}
                              onChange={(e) =>
                                updateFormField(index, { placeholder: e.target.value })
                              }
                              placeholder="Placeholder text"
                            />
                          </div>
                        </div>
                        {(field.type === 'dropdown' || field.type === 'multiselect') && (
                          <div className="space-y-2">
                            <Label>Options (comma-separated)</Label>
                            <Input
                              value={field.options?.join(', ') || ''}
                              onChange={(e) =>
                                updateFormField(index, {
                                  options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean),
                                })
                              }
                              placeholder="Option 1, Option 2, Option 3"
                            />
                          </div>
                        )}
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id={`required-${index}`}
                            checked={field.required}
                            onCheckedChange={(checked) =>
                              updateFormField(index, { required: checked as boolean })
                            }
                          />
                          <Label htmlFor={`required-${index}`} className="cursor-pointer">
                            Required field
                          </Label>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
              setIsCreateModalOpen(false);
              setEditingProduct(null);
                setFormData({ name: '', description: '', imageUrl: '', downloadUrl: '', redirectUrl: '', formFields: [] });
                setImagePreview('');
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSave}
              disabled={
                createMutation.isPending ||
                updateMutation.isPending ||
                !formData.name.trim()
              }
            >
              {(createMutation.isPending || updateMutation.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : editingProduct ? (
                'Save Changes'
              ) : (
                'Create Product'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Staff Modal */}
      <Dialog
        open={isAssignStaffModalOpen}
        onOpenChange={(open) => {
          setIsAssignStaffModalOpen(open);
          if (!open) {
            setAssigningProduct(null);
            setStaffAssignments({ marketing: [], contract: [], technical: [] });
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign Staff to {assigningProduct?.name}</DialogTitle>
            <DialogDescription>
              {isSuperAdmin 
                ? 'Select staff members or admins for each department. These users will receive notifications when requests are submitted for this product (first come, first served).'
                : `Select staff members from your department (${currentUserDepartment}). These staff will receive notifications when requests are submitted for this product (first come, first served).`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            {/* Marketing Staff - Only show if Super Admin or Marketing Admin */}
            {(isSuperAdmin || currentUserDepartment === 'marketing') && (
            <div className="space-y-3">
              <Label>Marketing Staff</Label>
              {marketingStaff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No marketing staff available</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                  {marketingStaff.map((staff: any) => {
                    const staffId = String(staff._id || staff.id || '');
                    if (!staffId) return null;
                    const isSelected = staffAssignments.marketing.includes(staffId);
                    return (
                      <div key={staffId} className="flex items-center space-x-2">
                        <Checkbox
                          id={`marketing-${staffId}`}
                          checked={isSelected}
                          onCheckedChange={() =>
                            toggleStaffSelection('marketing', staffId)
                          }
                        />
                        <Label
                          htmlFor={`marketing-${staffId}`}
                          className="flex-1 cursor-pointer"
                        >
                          {staff.name || 'Unknown'} ({staff.email || 'No email'})
                        </Label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* Contract Staff - Only show if Super Admin or Contract Admin */}
            {(isSuperAdmin || currentUserDepartment === 'contract') && (
            <div className="space-y-3">
              <Label>Contract Staff</Label>
              {contractStaff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No contract staff available</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                  {contractStaff.map((staff: any) => {
                    const staffId = String(staff._id || staff.id || '');
                    if (!staffId) return null;
                    const isSelected = staffAssignments.contract.includes(staffId);
                    return (
                      <div key={staffId} className="flex items-center space-x-2">
                        <Checkbox
                          id={`contract-${staffId}`}
                          checked={isSelected}
                          onCheckedChange={() =>
                            toggleStaffSelection('contract', staffId)
                          }
                        />
                        <Label
                          htmlFor={`contract-${staffId}`}
                          className="flex-1 cursor-pointer"
                        >
                          {staff.name || 'Unknown'} ({staff.email || 'No email'})
                        </Label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* Technical Staff - Only show if Super Admin or Technical Admin */}
            {(isSuperAdmin || currentUserDepartment === 'technical') && (
            <div className="space-y-3">
              <Label>Technical Staff</Label>
              {technicalStaff.length === 0 ? (
                <p className="text-sm text-muted-foreground">No technical staff available</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                  {technicalStaff.map((staff: any) => {
                    const staffId = String(staff._id || staff.id || '');
                    if (!staffId) return null;
                    const isSelected = staffAssignments.technical.includes(staffId);
                    return (
                      <div key={staffId} className="flex items-center space-x-2">
                        <Checkbox
                          id={`technical-${staffId}`}
                          checked={isSelected}
                          onCheckedChange={() =>
                            toggleStaffSelection('technical', staffId)
                          }
                        />
                        <Label
                          htmlFor={`technical-${staffId}`}
                          className="flex-1 cursor-pointer"
                        >
                          {staff.name || 'Unknown'} ({staff.email || 'No email'})
                        </Label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAssignStaffModalOpen(false);
                setAssigningProduct(null);
                setStaffAssignments({ marketing: [], contract: [], technical: [] });
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAssignStaff}
              disabled={assigningLoading}
            >
              {assigningLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                'Assign Staff'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete the product "{productToDelete?.name}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Products;
