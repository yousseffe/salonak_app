import React, { createContext, useContext, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Export the Product type for use in other components
export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  costPrice?: number;
  quantity: number;
  lowStockThreshold: number;
  category?: string;
  barcode?: string;
  isActive: boolean;
  isLowStock?: boolean;
  createdAt?: Date;
}

interface ProductsContextType {
  products: Product[];
  isLoading: boolean;
  addProduct: (product: Omit<Product, 'id' | 'isActive' | 'isLowStock' | 'createdAt'>) => Promise<void>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  reduceStock: (productId: string, quantity: number) => Promise<void>;
  addStock: (productId: string, quantity: number) => Promise<void>;
  getLowStockProducts: () => Product[];
  refetch: () => void;
}

const ProductsContext = createContext<ProductsContextType | undefined>(undefined);

export const ProductsProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();

  const { isAuthenticated } = useAuth();

  // Fetch products from API
  const { data: productsData, isLoading, refetch } = useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const response = await productApi.getAll({ limit: 1000 });
      return (response.data || []).map((p: any) => ({
        ...p,
        id: p._id || p.id,
        quantity: p.stock, // Backend uses 'stock', frontend uses 'quantity'
        lowStockThreshold: p.lowStockThreshold || 5, // Default threshold if not set
        costPrice: p.costPrice || 0,
      })) as Product[];
    },
    enabled: isAuthenticated,
    staleTime: 30000,
  });

  const products = productsData || [];

  // Create product mutation
  const createProductMutation = useMutation({
    mutationFn: async (product: Omit<Product, 'id' | 'isActive' | 'isLowStock' | 'createdAt'>) => {
      // Map 'quantity' to 'stock' for backend
      const { quantity, ...rest } = product;
      const payload = { ...rest, stock: quantity };

      const data = await productApi.create(payload as any);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('تم إضافة المنتج بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء إضافة المنتج');
    },
  });

  const addProduct = async (product: Omit<Product, 'id' | 'isActive' | 'isLowStock' | 'createdAt'>) => {
    await createProductMutation.mutateAsync(product);
  };

  // Update product mutation
  const updateProductMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Product> }) => {
      // Map 'quantity' to 'stock' if present
      const payload: any = { ...updates };
      if (updates.quantity !== undefined) {
        payload.stock = updates.quantity;
        delete payload.quantity;
      }

      const data = await productApi.update(id, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('تم تحديث المنتج');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء تحديث المنتج');
    },
  });

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    await updateProductMutation.mutateAsync({ id, updates });
  };

  // Delete product mutation
  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      await productApi.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('تم حذف المنتج');
    },
    onError: (error: any) => {
      toast.error(error.message || 'حدث خطأ أثناء حذف المنتج');
    },
  });

  const deleteProduct = async (id: string) => {
    await deleteProductMutation.mutateAsync(id);
  };

  // Reduce stock mutation
  const reduceStock = async (productId: string, quantity: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      toast.error('المنتج غير موجود');
      return;
    }

    // We update manually since we don't have atomic reduceStock endpoint exposed in ipc-api yet
    // In a real multi-user app this needs atomic op, but for single-device electron it's okay-ish
    // Ideally backend handles invoice stock reduction atomically (which it does in invoiceService).
    // This method is for manual stock adjustment?

    const newQuantity = Math.max(0, product.quantity - quantity);
    await updateProduct(productId, { quantity: newQuantity });
  };

  // Add stock mutation
  const addStock = async (productId: string, quantity: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
      toast.error('المنتج غير موجود');
      return;
    }

    const newQuantity = product.quantity + quantity;
    await updateProduct(productId, { quantity: newQuantity });
  };

  const getLowStockProducts = () => {
    return products.filter(p => p.quantity <= p.lowStockThreshold);
  };

  return (
    <ProductsContext.Provider
      value={{
        products,
        isLoading,
        addProduct,
        updateProduct,
        deleteProduct,
        reduceStock,
        addStock,
        getLowStockProducts,
        refetch,
      }}
    >
      {children}
    </ProductsContext.Provider>
  );
};

export const useProducts = () => {
  const context = useContext(ProductsContext);
  if (!context) throw new Error('useProducts must be used within ProductsProvider');
  return context;
};
