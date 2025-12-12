import { useState, useEffect } from 'react';
import { Product } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { X, Loader2, Send, Download } from 'lucide-react';
import { toast } from 'sonner';
import { customerAPI } from '@/lib/api';
import { ScrollArea } from '@/components/ui/scroll-area';

interface RequestModalProps {
  open: boolean;
  onClose: () => void;
  selectedProducts: Product[];
  onRemoveProduct: (productId: string) => void;
  onSuccess?: () => void;
}

interface FormField {
  name: string;
  label: string;
  type: string;
  options?: string[];
  required: boolean;
  placeholder?: string;
  order: number;
}

export function RequestModal({ open, onClose, selectedProducts, onRemoveProduct, onSuccess }: RequestModalProps) {
  const [currentProductIndex, setCurrentProductIndex] = useState(0);
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    email: '',
  });
  const [dynamicFormData, setDynamicFormData] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);

  const currentProduct = selectedProducts[currentProductIndex];
  const formFields: FormField[] = (currentProduct?.formFields as any[]) || [];

  // Reset form when product changes or modal opens
  useEffect(() => {
    if (open && currentProduct) {
      setDynamicFormData({});
      setCustomerInfo({ name: '', email: '' });
    }
  }, [open, currentProduct?.id]);

  // Sort form fields by order
  const sortedFields = [...formFields].sort((a, b) => (a.order || 0) - (b.order || 0));

  const handleFieldChange = (fieldName: string, value: any) => {
    setDynamicFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const validateForm = (): boolean => {
    // Validate customer info
    if (!customerInfo.name.trim()) {
      toast.error('Full Name is required');
      return false;
    }
    if (!customerInfo.email.trim()) {
      toast.error('Email Address is required');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerInfo.email)) {
      toast.error('Please enter a valid email address');
      return false;
    }

    // Validate required form fields
    for (const field of sortedFields) {
      if (field.required) {
        const value = dynamicFormData[field.name];
        if (!value || (Array.isArray(value) && value.length === 0) || (typeof value === 'string' && !value.trim())) {
          toast.error(`Field "${field.label}" is required`);
          return false;
        }
      }
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedProducts.length === 0) return;

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      // Submit request for current product
      const result = await customerAPI.submitRequest({
        productId: currentProduct.id,
        customerName: customerInfo.name,
        customerEmail: customerInfo.email,
        formData: dynamicFormData,
      });

      toast.success('Request submitted successfully!', {
        description: `Tracking ID: ${result.requestId}`,
        duration: 5000,
      });

      // If there are more products, move to next one
      if (currentProductIndex < selectedProducts.length - 1) {
        setCurrentProductIndex(currentProductIndex + 1);
        setDynamicFormData({});
        setLoading(false);
      } else {
        // All products submitted
        onClose();
        setCurrentProductIndex(0);
        setDynamicFormData({});
        setCustomerInfo({ name: '', email: '' });
        if (onSuccess) {
          onSuccess();
        }
      }
    } catch (error: any) {
      toast.error('Failed to submit request', {
        description: error.message || 'Please try again later.',
      });
    } finally {
      setLoading(false);
    }
  };

  const renderFormField = (field: FormField, index: number) => {
    const fieldValue = dynamicFormData[field.name] || '';
    const isRequired = field.required;

    switch (field.type) {
      case 'text':
      case 'number':
        return (
          <div key={field.name} className="space-y-2">
            <Label htmlFor={field.name}>
              {field.label} {isRequired && <span className="text-destructive">*</span>}
            </Label>
            <Input
              id={field.name}
              type={field.type}
              placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
              required={isRequired}
              value={fieldValue}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
            />
          </div>
        );

      case 'textarea':
        return (
          <div key={field.name} className="space-y-2 sm:col-span-2">
            <Label htmlFor={field.name}>
              {field.label} {isRequired && <span className="text-destructive">*</span>}
            </Label>
            <Textarea
              id={field.name}
              placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
              required={isRequired}
              value={fieldValue}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              rows={3}
            />
          </div>
        );

      case 'dropdown':
        return (
          <div key={field.name} className="space-y-2">
            <Label htmlFor={field.name}>
              {field.label} {isRequired && <span className="text-destructive">*</span>}
            </Label>
            <Select
              value={fieldValue}
              onValueChange={(value) => handleFieldChange(field.name, value)}
              required={isRequired}
            >
              <SelectTrigger id={field.name}>
                <SelectValue placeholder={field.placeholder || `Select ${field.label.toLowerCase()}`} />
              </SelectTrigger>
              <SelectContent>
                {field.options && field.options.length > 0 ? (
                  field.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="none" disabled>No options available</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        );

      case 'multiselect':
        return (
          <div key={field.name} className="space-y-2 sm:col-span-2">
            <Label>
              {field.label} {isRequired && <span className="text-destructive">*</span>}
            </Label>
            <div className="space-y-2 border rounded-lg p-3 max-h-40 overflow-y-auto">
              {field.options && field.options.length > 0 ? (
                field.options.map((option) => {
                  const selectedValues = Array.isArray(fieldValue) ? fieldValue : [];
                  const isChecked = selectedValues.includes(option);
                  return (
                    <div key={option} className="flex items-center space-x-2">
                      <Checkbox
                        id={`${field.name}-${option}`}
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          const currentValues = Array.isArray(fieldValue) ? fieldValue : [];
                          if (checked) {
                            handleFieldChange(field.name, [...currentValues, option]);
                          } else {
                            handleFieldChange(field.name, currentValues.filter((v) => v !== option));
                          }
                        }}
                      />
                      <Label htmlFor={`${field.name}-${option}`} className="cursor-pointer font-normal">
                        {option}
                      </Label>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-muted-foreground">No options available</p>
              )}
            </div>
          </div>
        );

      case 'checkbox':
        return (
          <div key={field.name} className="space-y-2 sm:col-span-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id={field.name}
                checked={fieldValue === true || fieldValue === 'true'}
                onCheckedChange={(checked) => handleFieldChange(field.name, checked)}
                required={isRequired}
              />
              <Label htmlFor={field.name} className="cursor-pointer">
                {field.label} {isRequired && <span className="text-destructive">*</span>}
              </Label>
            </div>
          </div>
        );

      default:
        return (
          <div key={field.name} className="space-y-2">
            <Label htmlFor={field.name}>
              {field.label} {isRequired && <span className="text-destructive">*</span>}
            </Label>
            <Input
              id={field.name}
              placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
              required={isRequired}
              value={fieldValue}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
            />
          </div>
        );
    }
  };

  if (selectedProducts.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="border-b pb-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <DialogTitle className="flex items-center gap-2 text-2xl">
                <Send className="h-6 w-6 text-primary" />
                Request {currentProduct?.title}
              </DialogTitle>
              <DialogDescription className="mt-2">
                Fill out the form to request this product
              </DialogDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Product Selector (if multiple products) */}
          {selectedProducts.length > 1 && (
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Product:</span>
              {selectedProducts.map((product, index) => (
                <Badge
                  key={product.id}
                  variant={index === currentProductIndex ? 'default' : 'secondary'}
                  className="cursor-pointer"
                  onClick={() => setCurrentProductIndex(index)}
                >
                  {product.title}
                  {index !== currentProductIndex && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveProduct(product.id);
                        if (index < currentProductIndex) {
                          setCurrentProductIndex(currentProductIndex - 1);
                        } else if (index === currentProductIndex && currentProductIndex > 0) {
                          setCurrentProductIndex(currentProductIndex - 1);
                        }
                      }}
                      className="ml-1 rounded-full p-0.5 hover:bg-muted"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
              <span className="text-sm text-muted-foreground ml-auto">
                {currentProductIndex + 1} of {selectedProducts.length}
              </span>
            </div>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <ScrollArea className="flex-1 px-1">
            <div className="space-y-6 py-4">
              {/* Customer Info Section */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Contact Information
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="customer-name">
                      Full Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="customer-name"
                      placeholder="John Doe"
                      required
                      value={customerInfo.name}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="customer-email">
                      Contact Email <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="customer-email"
                      type="email"
                      placeholder="john@company.com"
                      required
                      value={customerInfo.email}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Form Fields Section */}
              {sortedFields.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                    Product Details
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {sortedFields.map((field, index) => renderFormField(field, index))}
                  </div>
                </div>
              )}

              {/* No form fields message */}
              {sortedFields.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No additional information required for this product.</p>
                </div>
              )}
            </div>
          </ScrollArea>

          <DialogFooter className="border-t pt-4 mt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            {currentProductIndex < selectedProducts.length - 1 ? (
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    Submit & Continue
                    <Send className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            ) : (
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    Submit Request
                    <Send className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
