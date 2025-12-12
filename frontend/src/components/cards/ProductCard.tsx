import { Product } from '@/types';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Send, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';

interface ProductCardProps {
  product: Product;
  onRequest: (product: Product) => void;
}

export function ProductCard({ product, onRequest }: ProductCardProps) {
  const hasDownload = !!product.downloadUrl;
  const hasRedirect = !!product.redirectUrl;
  const hasFormFields = product.formFields && product.formFields.length > 0;
  const hasImage = !!product.imageUrl;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="group h-full transition-all duration-300 hover:shadow-elevated flex flex-col">
        {/* Product Image/Logo */}
        {hasImage && (
          <div className="relative w-full h-48 overflow-hidden bg-muted rounded-t-lg">
            <img 
              src={product.imageUrl} 
              alt={product.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute top-2 right-2">
              <Badge variant={hasFormFields ? 'warning' : 'success'}>
                {hasFormFields ? 'Requires Approval' : 'Direct Access'}
              </Badge>
            </div>
          </div>
        )}
        
        <CardHeader>
          {!hasImage && (
            <div className="flex items-start justify-between mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <Badge variant={hasFormFields ? 'warning' : 'success'}>
                {hasFormFields ? 'Requires Approval' : 'Direct Access'}
              </Badge>
            </div>
          )}
          <CardTitle className={hasImage ? 'text-lg' : 'mt-4 text-lg'}>{product.title}</CardTitle>
          <CardDescription className="line-clamp-3 mt-2">{product.description || 'No description available'}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {hasDownload && (
              <span className="flex items-center gap-1">
                <Download className="h-4 w-4" />
                {product.downloadCount || 0} downloads
              </span>
            )}
            {hasFormFields && (
              <span className="flex items-center gap-1">
                <Send className="h-4 w-4" />
                {product.requestCount || 0} requests
              </span>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-2">
          {/* Request Access Button (if has form fields) */}
          {hasFormFields && (
            <Button variant="accent" className="w-full" onClick={() => onRequest(product)}>
              <Send className="mr-2 h-4 w-4" />
              Request Access
            </Button>
          )}
          
          {/* Action Buttons Row - Show if has download or redirect */}
          {(hasDownload || hasRedirect) && (
            <div className={`flex gap-2 w-full ${hasDownload && hasRedirect ? '' : 'w-full'}`}>
              {/* Download Button */}
              {hasDownload && (
                <Button 
                  variant={hasFormFields ? "outline" : "default"} 
                  className={hasDownload && hasRedirect ? "flex-1" : "w-full"} 
                  asChild
                >
                  <a href={product.downloadUrl} target="_blank" rel="noopener noreferrer" download>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </a>
                </Button>
              )}
              
              {/* Redirect Button */}
              {hasRedirect && (
                <Button 
                  variant={hasFormFields ? "outline" : "default"} 
                  className={hasDownload && hasRedirect ? "flex-1" : "w-full"} 
                  asChild
                >
                  <a href={product.redirectUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Visit Page
                  </a>
                </Button>
              )}
            </div>
          )}

          {/* If no form fields and no download/redirect, show message */}
          {!hasFormFields && !hasDownload && !hasRedirect && (
            <Button variant="outline" className="w-full" onClick={() => onRequest(product)}>
              <Send className="mr-2 h-4 w-4" />
              Contact Us
            </Button>
          )}
        </CardFooter>
      </Card>
    </motion.div>
  );
}
