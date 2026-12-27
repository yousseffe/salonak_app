import React, { useState } from 'react';
import { useProducts } from '@/contexts/ProductsContext';
import { useInvoice } from '@/contexts/InvoiceContext';
import { Package, AlertTriangle, Plus, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { ar, formatCurrency } from '@/lib/translations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import EmployeeSelectionDialog from './EmployeeSelectionDialog';

const ProductSelector = () => {
  const { products, getLowStockProducts } = useProducts();
  const { addProductToInvoice, activeEmployeeId } = useInvoice();
  const [isOpen, setIsOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductForEmployeeSelection, setSelectedProductForEmployeeSelection] = useState<any>(null);
  
  const lowStockProducts = getLowStockProducts();
  
  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="ابحث عن منتج..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-10 pr-9 bg-background/50"
        />
      </div>

      {/* Low Stock Warning */}
      {lowStockProducts.length > 0 && (
        <div className="flex items-center gap-2 p-2 bg-destructive/5 border border-destructive/20 rounded-lg">
          <AlertTriangle className="w-4 h-4 text-destructive" />
          <span className="text-xs text-destructive">
            {lowStockProducts.length} منتجات بحاجة لإعادة تخزين
          </span>
        </div>
      )}

      {/* Products Grid */}
      <ScrollArea className="h-[300px]">
        <div className="grid grid-cols-2 gap-3 p-1">
          {filteredProducts.map((product, index) => {
            const isLowStock = product.quantity <= product.lowStockThreshold;
            const isOutOfStock = product.quantity === 0;
            
            return (
              <Button
                key={product.id}
                variant="outline"
                onClick={() => {
                  if (!isOutOfStock) {
                    // Logic Update: Always prompt for employee selection for products
                    // even if activeEmployeeId is set, to ensure correct commission attribution per product
                    setSelectedProductForEmployeeSelection(product);
                  }
                }}
                disabled={isOutOfStock}
                className={cn(
                  "h-auto p-4 flex-col items-start gap-2 transition-all duration-200 animate-fade-in hover:scale-[1.02]",
                  isOutOfStock && "opacity-50 cursor-not-allowed",
                  isLowStock && !isOutOfStock && "border-yellow-500/50 bg-yellow-50/5",
                  !isLowStock && !isOutOfStock && "hover:border-accent hover:bg-accent/5"
                )}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                <div className="w-full flex items-start justify-between">
                  <div className={cn(
                    "p-2 rounded-lg",
                    isOutOfStock 
                      ? "bg-muted" 
                      : isLowStock 
                        ? "bg-yellow-500/10" 
                        : "bg-accent/10"
                  )}>
                    <Package className={cn(
                      "w-4 h-4",
                      isOutOfStock 
                        ? "text-muted-foreground" 
                        : isLowStock 
                          ? "text-yellow-600" 
                          : "text-accent"
                    )} />
                  </div>
                  {!isOutOfStock && (
                    <Plus className="w-4 h-4 text-muted-foreground group-hover:text-accent transition-colors" />
                  )}
                </div>
                
                <div className="w-full text-right">
                  <p className="font-medium text-sm truncate">{product.name}</p>
                  <div className="flex items-center justify-between mt-1">
                    <span className={cn(
                      "text-xs",
                      isLowStock ? "text-yellow-600" : "text-muted-foreground"
                    )}>
                      {product.quantity} {ar.inStock}
                    </span>
                    <span className="font-bold text-accent text-sm">
                      {formatCurrency(product.price)}
                    </span>
                  </div>
                </div>
                
                {isLowStock && !isOutOfStock && (
                  <Badge variant="outline" className="text-[10px] w-full justify-center border-yellow-500/50 text-yellow-600">
                    {ar.lowStock}
                  </Badge>
                )}
                {isOutOfStock && (
                  <Badge variant="destructive" className="text-[10px] w-full justify-center">
                    نفذ من المخزون
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>
      </ScrollArea>

      {/* Empty State */}
      {filteredProducts.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <Package className="w-10 h-10 mx-auto opacity-50 mb-2" />
          <p className="text-sm">لا توجد منتجات</p>
        </div>
      )}

      {/* Employee Selection Dialog */}
      <EmployeeSelectionDialog 
        open={!!selectedProductForEmployeeSelection} 
        onOpenChange={(open) => !open && setSelectedProductForEmployeeSelection(null)}
        onSelect={(employeeId) => {
          if (selectedProductForEmployeeSelection) {
            addProductToInvoice(selectedProductForEmployeeSelection, employeeId);
            setSelectedProductForEmployeeSelection(null);
          }
        }}
      />
    </div>
  );
};

export default ProductSelector;
