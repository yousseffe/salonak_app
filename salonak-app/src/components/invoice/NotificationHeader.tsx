import React from 'react';
import { Bell, Package, AlertTriangle } from 'lucide-react';
import { useProducts } from '@/contexts/ProductsContext';
import { ar } from '@/lib/translations';
import { useNavigate } from 'react-router-dom';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

const NotificationHeader = () => {
  const { getLowStockProducts } = useProducts();
  const lowStockProducts = getLowStockProducts();
  const count = lowStockProducts.length;
  const navigate = useNavigate();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          size="icon" 
          className="relative w-12 h-12 rounded-2xl border-dashed border-accent/20 hover:border-accent hover:bg-accent/5 transition-all"
        >
          <Bell className="w-5 h-5 text-accent" />
          {count > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-background animate-in zoom-in">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 mr-4 mt-2 border-accent/20 shadow-2xl rounded-2xl overflow-hidden" align="end">
        <div className="p-4 border-b border-border bg-muted/30">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-foreground flex items-center gap-2">
              <Bell className="w-4 h-4 text-accent" />
              {ar.notifications}
            </h3>
            {count > 0 && (
              <Badge variant="destructive" className="rounded-lg px-2 py-0.5 text-[10px]">
                {count} {ar.lowStock}
              </Badge>
            )}
          </div>
        </div>
        
        {count === 0 ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-3">
              <Bell className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground font-medium">{ar.noNotifications}</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[300px]" style={{ height: Math.min(count * 64, 300) }}>
            <div className="p-2 space-y-1">
              {lowStockProducts.map((product) => (
                <div 
                  key={product.id}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors group"
                >
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    product.quantity === 0 ? "bg-red-500/10" : "bg-yellow-500/10"
                  )}>
                    {product.quantity === 0 ? (
                      <AlertTriangle className="w-5 h-5 text-red-600" />
                    ) : (
                      <Package className="w-5 h-5 text-yellow-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{product.name}</p>
                    <p className={cn(
                      "text-xs font-medium",
                      product.quantity === 0 ? "text-red-500" : "text-yellow-600"
                    )}>
                      {product.quantity === 0 ? ar.outOfStock : `${ar.stock}: ${product.quantity}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="text-[10px] border-accent/20 text-accent group-hover:bg-accent/10 transition-colors">
                      {ar.needRestocking}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
        
        {count > 0 && (
          <div className="p-3 border-t border-border bg-muted/10">
            <Button 
              variant="ghost" 
              className="w-full text-xs font-bold text-accent hover:bg-accent/5 hover:text-accent" 
              size="sm"
              onClick={() => navigate('/products')}
            >
              عرض المخزون بالكامل
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default NotificationHeader;

