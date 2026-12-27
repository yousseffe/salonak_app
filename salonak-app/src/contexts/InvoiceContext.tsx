import React, { createContext, useContext, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useAccounts } from './AccountsContext';
import { useCustomers } from './CustomersContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invoiceApi, InvoiceData, PaymentBreakdown as IPCPaymentBreakdown } from '@/lib/ipc-api';
import { toast } from 'sonner';
import { PaymentSplit } from '@/types/account';

// Types
export interface InvoiceItem {
  id: string;
  type: 'service' | 'product';
  name: string;
  price: number;
  quantity: number;
  productId?: string;
  serviceId?: string;
  employeeId?: string; // New field
  employeeName?: string; // Snapshot
}

export interface Service {
  id: string;
  name: string;
  nameAr: string;
  price: number;
  icon?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
  description?: string;
  lowStockThreshold: number;
}

export interface PaymentBreakdown {
  method: string;
  amount: number;
  accountId?: string;
}

export interface InvoicePayment {
  total: number;
  breakdown: PaymentBreakdown[];
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  items: InvoiceItem[];
  discount: { type: 'percentage' | 'fixed'; value: number } | null;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerDateOfBirth?: string | Date;
  subtotal?: number;
  discountAmount?: number;
  total: number;
  payment?: InvoicePayment;
  paymentMethod?: 'cash' | 'card' | 'other'; // Deprecated
  notes?: string;
  isVoided?: boolean;
  createdAt: Date;
}

interface InvoiceContextType {
  invoices: Invoice[];
  isLoading: boolean;
  currentInvoice: {
    items: InvoiceItem[];
    discount: { type: 'percentage' | 'fixed'; value: number } | null;
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    customerDateOfBirth?: Date;
    paymentSplits?: PaymentSplit[];
  };
  activeEmployeeId: string | undefined;
  setActiveEmployeeId: (id: string | undefined) => void;
  addServiceToInvoice: (service: Service, employeeId?: string) => void;
  addProductToInvoice: (product: Product, employeeId?: string) => void;
  increaseServiceQuantity: (itemId: string) => void;
  decreaseServiceQuantity: (itemId: string) => void;
  removeItemFromInvoice: (itemId: string) => void;
  updateItemPrice: (itemId: string, price: number) => void;
  setDiscount: (discount: { type: 'percentage' | 'fixed'; value: number } | null) => void;
  setCustomer: (customerId: string | undefined, customerName?: string, customerPhone?: string, customerDateOfBirth?: Date) => void;
  setPaymentSplits: (splits: PaymentSplit[]) => void;
  getTotal: () => number;
  getSubtotal: () => number;
  completeInvoice: (forceSplits?: PaymentSplit[]) => Promise<Invoice | null>;
  clearInvoice: () => void;
  getTodayInvoices: () => Invoice[];
  getCustomerInvoices: (customerId: string) => Invoice[];
  getInvoiceById: (id: string) => Invoice | undefined;
  refetch: () => void;
  saveAsDraft: () => Promise<void>;
  loadDraft: (invoice: Invoice) => void;
  deleteDraft: (id: string) => void;
  loadInvoiceForEditing: (invoice: Invoice) => void;
  cancelInvoiceEdit: () => void;
  activeEditInvoiceId: string | null;
  drafts: any[];
  invoiceClearSignal: number;
}

const InvoiceContext = createContext<InvoiceContextType | undefined>(undefined);

export const InvoiceProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { getAccountById, accounts } = useAccounts();
  const { customers } = useCustomers();

  const [currentInvoice, setCurrentInvoice] = useState<{
    items: InvoiceItem[];
    discount: { type: 'percentage' | 'fixed'; value: number } | null;
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    customerDateOfBirth?: Date;
    paymentSplits?: PaymentSplit[];
  }>({
    items: [],
    discount: null,
  });

  const [activeEmployeeId, setActiveEmployeeId] = useState<string | undefined>(undefined);

  /* Local Storage Drafts State */
  const [drafts, setDrafts] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('invoice_drafts');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Track currently active draft ID to support "Update Draft" and "Delete on Finalize"
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  // Track currently edited finalized invoice ID
  const [activeEditInvoiceId, setActiveEditInvoiceId] = useState<string | null>(null);

  // Sync drafts to localStorage whenever they change
  React.useEffect(() => {
    localStorage.setItem('invoice_drafts', JSON.stringify(drafts));
  }, [drafts]);

  // ... (keeping existing query)
  const { data: invoicesData, isLoading, refetch } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => {
      const response = await invoiceApi.getAllPages();
      // response is { data: Invoice[], meta: { ... } }
      const invoicesArray = response?.data || [];
      return invoicesArray.map((i: any) => {
        // Parse items from JSON string if needed (SQLite stores JSON as string)
        let parsedItems = i.items;
        if (typeof i.items === 'string') {
          try {
            parsedItems = JSON.parse(i.items);
          } catch (e) {
            parsedItems = [];
          }
        }

        // Parse paymentBreakdown from JSON string if needed
        let paymentBreakdown = i.paymentBreakdown;
        if (typeof i.paymentBreakdown === 'string') {
          try {
            paymentBreakdown = JSON.parse(i.paymentBreakdown);
          } catch (e) {
            paymentBreakdown = [];
          }
        }

        return {
          ...i,
          id: i._id || i.id,
          createdAt: new Date(i.createdAt),
          items: (parsedItems || []).map((item: any, idx: number) => ({
            ...item,
            id: item.id || `item-${i._id || i.id}-${idx}` // Generate ID if missing
          })),
          payment: i.payment || (paymentBreakdown ? {
            total: i.total,
            breakdown: paymentBreakdown
          } : undefined)
        };
      }) as Invoice[];
    },
    enabled: isAuthenticated,
    staleTime: 10000,
  });

  const invoices = invoicesData || [];

  // Create invoice mutation
  const createInvoiceMutation = useMutation({
    mutationFn: async (invoiceData: any) => {
      const data = await invoiceApi.create(invoiceData);
      return data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['customers'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      toast.success('تم إنشاء الفاتورة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل العملية');
    },
  });

  // Update invoice mutation
  const updateInvoiceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return await invoiceApi.update(id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['customers'], refetchType: 'all' });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      toast.success('تم تحديث الفاتورة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل العملية');
    },
  });

  const addServiceToInvoice = (service: Service, employeeId?: string) => {

    const newItem: InvoiceItem = {
      id: `${Date.now()}-${service.id}`,
      type: 'service',
      name: service.nameAr,
      price: service.price,
      quantity: 1,
      serviceId: service.id,
      employeeId: employeeId // Attach employee
    };
    setCurrentInvoice(prev => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
  };

  const addProductToInvoice = (product: Product, employeeId?: string) => {
    // Calculate total quantity of this product currently in the invoice 
    // (across all employees/lines for the same product)
    const currentTotalQuantity = currentInvoice.items
      .filter(item => item.type === 'product' && item.productId === product.id)
      .reduce((sum, item) => sum + item.quantity, 0);

    // 1. Validation: Prevent adding if exceeding stock
    if (currentTotalQuantity + 1 > product.quantity) {
      toast.error(`لا يمكن إضافة المزيد. الكمية المتاحة: ${product.quantity}`);
      return;
    }

    // 2. Alert: Warning if stock is dangerously low
    // We check if the remaining stock AFTER adding this item would be at or below threshold
    // Threshold defaults to 5 if not set
    const remainingStock = product.quantity - (currentTotalQuantity + 1);
    const threshold = product.lowStockThreshold || 5;

    if (remainingStock <= threshold) {
      // Show warning only if we are approaching the limit, to avoid spamming 
      // but the user asked for "alert if product is low". 
      // A toast with warning styling seems appropriate.
      toast.warning(`تنبيه: الكمية المتبقية من ${product.name} قليلة (${remainingStock})`, {
        duration: 2000, // Shorter duration for warnings so it's not too annoying
      });
    }

    const existingItem = currentInvoice.items.find(
      item => item.type === 'product' && item.name === product.name && item.employeeId === employeeId
    );

    if (existingItem) {
      setCurrentInvoice(prev => ({
        ...prev,
        items: prev.items.map(item =>
          item.id === existingItem.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ),
      }));
    } else {
      const newItem: InvoiceItem = {
        id: `${Date.now()}-${product.id}`,
        type: 'product',
        name: product.name,
        price: product.price,
        quantity: 1,
        productId: product.id,
        employeeId: employeeId
      };
      setCurrentInvoice(prev => ({
        ...prev,
        items: [...prev.items, newItem],
      }));
    }
  };

  const removeItemFromInvoice = (itemId: string) => {
    setCurrentInvoice(prev => ({
      ...prev,
      items: prev.items.filter(item => item.id !== itemId),
    }));
  };

  const increaseServiceQuantity = (itemId: string) => {
    setCurrentInvoice(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === itemId && item.type === 'service'
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ),
    }));
  };

  const decreaseServiceQuantity = (itemId: string) => {
    setCurrentInvoice(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === itemId && item.type === 'service' && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item
      ),
    }));
  };

  const updateItemPrice = (itemId: string, price: number) => {
    setCurrentInvoice(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.id === itemId ? { ...item, price } : item
      ),
    }));
  };

  const setDiscount = (discount: { type: 'percentage' | 'fixed'; value: number } | null) => {
    setCurrentInvoice(prev => ({ ...prev, discount }));
  };

  const setCustomer = React.useCallback((customerId: string | undefined, customerName?: string, customerPhone?: string, customerDateOfBirth?: Date) => {
    setCurrentInvoice(prev => ({ ...prev, customerId, customerName, customerPhone, customerDateOfBirth }));
  }, []);

  const setPaymentSplits = (paymentSplits: PaymentSplit[]) => {
    setCurrentInvoice(prev => ({ ...prev, paymentSplits }));
  };

  const getSubtotal = () => {
    return currentInvoice.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
  };

  const getTotal = () => {
    const subtotal = getSubtotal();
    if (!currentInvoice.discount) return subtotal;

    if (currentInvoice.discount.type === 'percentage') {
      return subtotal * (1 - currentInvoice.discount.value / 100);
    }
    return Math.max(0, subtotal - currentInvoice.discount.value);
  };

  const prepareInvoiceData = (total: number, forceSplits?: PaymentSplit[]) => {
    // Convert paymentSplits to payment breakdown
    let paymentBreakdown: PaymentBreakdown[];

    const splitsToUse = forceSplits || currentInvoice.paymentSplits;

    if (splitsToUse && splitsToUse.length > 0) {
      // Map PaymentSplit to PaymentBreakdown
      paymentBreakdown = splitsToUse.map(split => {
        const account = getAccountById(split.accountId);
        let method = account ? account.type : 'cash';
        return {
          method,
          amount: split.amount,
          accountId: split.accountId,
        };
      });
    } else {
      // Default to single cash payment if no splits provided
      const defaultAccount = accounts.find(acc => acc.type === 'cash') || accounts[0];

      // If saving as draft, we might not have a payment method yet (optional for draft)
      // But completeInvoice implies defined payment.
      if (!defaultAccount) {
        // If just drafting, maybe empty breakdown OK? But backend requires valid counts if finalized.
        // For now assume standard flow
      }

      paymentBreakdown = defaultAccount ? [{
        method: 'cash',
        amount: total,
        accountId: defaultAccount.id,
      }] : [];
    }

    return {
      items: currentInvoice.items.map(item => ({
        type: item.type,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        employeeId: item.employeeId,
        ...(item.serviceId ? { serviceId: item.serviceId } : {}),
        ...(item.productId ? { productId: item.productId } : {}),
      })),
      discount: currentInvoice.discount || undefined,
      customerId: currentInvoice.customerId || undefined,
      customerName: currentInvoice.customerName || undefined,
      customerPhone: currentInvoice.customerPhone || undefined,
      customerDateOfBirth: currentInvoice.customerDateOfBirth || undefined,
      payment: {
        total,
        breakdown: paymentBreakdown,
      },
      notes: undefined, // Add notes field if needed in context
    };
  };

  const completeInvoice = async (forceSplits?: PaymentSplit[]): Promise<Invoice | null> => {
    try {
      const total = getTotal();
      const invoiceData = prepareInvoiceData(total, forceSplits);

      let result;
      if (activeEditInvoiceId) {
        // Update existing finalized invoice
        result = await updateInvoiceMutation.mutateAsync({ 
          id: activeEditInvoiceId, 
          data: { ...invoiceData, isDraft: false } 
        });
      } else {
        // Create new finalized invoice
        result = await createInvoiceMutation.mutateAsync({ ...invoiceData, isDraft: false });
      }

      // If successful and we came from a draft, delete the draft
      if (result && activeDraftId) {
        setDrafts(prev => prev.filter(d => d.id !== activeDraftId));
      }

      clearInvoice();
      return result as Invoice;
    } catch (error) {
      return null;
    }
  };

  const saveAsDraft = async () => {
    const total = getTotal();
    const invoiceData = prepareInvoiceData(total);

    if (activeDraftId) {
      // Update existing draft
      setDrafts(prev => prev.map(d => {
        if (d.id === activeDraftId) {
          return {
            ...d,
            ...invoiceData,
            total,
            updatedAt: new Date(),
            items: currentInvoice.items
          };
        }
        return d;
      }));
      toast.success('تم تحديث المسودة الحالية');
    } else {
      // Create new draft
      const newDraft = {
        ...invoiceData,
        id: `local-draft-${Date.now()}`,
        createdAt: new Date(),
        total,
        isDraft: true,
        // Store items with display-ready structure
        items: currentInvoice.items
      };
      setDrafts(prev => [newDraft, ...prev]);
      toast.success('تم حفظ مسودة جديدة');
    }

    // Clear invoice to start fresh after saving draft
    clearInvoice();
  };

  const deleteDraft = (id: string) => {
    setDrafts(prev => prev.filter(d => d.id !== id));
    if (activeDraftId === id) {
      setActiveDraftId(null);
    }
    toast.success('تم حذف المسودة');
  };

  const loadDraft = (draft: any) => {
    // First, clear current invoice to reset UI
    setInvoiceClearSignal(prev => prev + 1);

    // Small delay to ensure clear completes
    setTimeout(() => {
      // Load draft data into state
      setCurrentInvoice({
        items: draft.items || [],
        discount: draft.discount || null,
        customerId: draft.customerId,
        customerName: draft.customerName,
        customerPhone: draft.customerPhone,
        customerDateOfBirth: draft.customerDateOfBirth,
        paymentSplits: draft.payment?.breakdown?.map((b: any) => ({
          accountId: b.accountId,
          amount: b.amount
        })) || []
      });

      // Track this draft ID to update it later
      setActiveDraftId(draft.id);

      toast.success('تم استرجاع المسودة');
    }, 100);
  };

  const loadInvoiceForEditing = (invoice: Invoice) => {
    setInvoiceClearSignal(prev => prev + 1);

    setTimeout(() => {
      setCurrentInvoice({
        items: invoice.items || [],
        discount: invoice.discount || null,
        customerId: invoice.customerId,
        customerName: invoice.customerName,
        customerPhone: invoice.customerPhone,
        customerDateOfBirth: invoice.customerDateOfBirth ? new Date(invoice.customerDateOfBirth) : undefined,
        paymentSplits: invoice.payment?.breakdown?.map((b: any) => ({
          accountId: b.accountId,
          amount: b.amount
        })) || []
      });

      setActiveEditInvoiceId(invoice.id);
      toast.success('تم تحميل الفاتورة للتعديل');
    }, 100);
  };

  const cancelInvoiceEdit = () => {
    clearInvoice();
    toast.success('تم إلغاء التعديل');
  };

  /* Clear Signal */
  const [invoiceClearSignal, setInvoiceClearSignal] = useState(0);

  const clearInvoice = () => {
    setActiveDraftId(null);
    setActiveEditInvoiceId(null);
    setInvoiceClearSignal(prev => prev + 1);
    setCurrentInvoice({
      items: [],
      discount: null,
    });
  };

  const getTodayInvoices = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return invoices.filter(inv => {
      const invDate = new Date(inv.createdAt);
      invDate.setHours(0, 0, 0, 0);
      return invDate.getTime() === today.getTime();
    });
  };

  const getCustomerInvoices = (customerId: string) => {
    // Get the customer to access their phone number
    const customer = customers.find(c => c.id === customerId);

    return invoices.filter(inv => {
      // Match by customerId
      if (inv.customerId === customerId) return true;

      // Also match by phone number if customer has one
      if (customer?.phone && inv.customerPhone === customer.phone) return true;

      return false;
    });
  };

  const getInvoiceById = (id: string) => {
    return invoices.find(inv => inv.id === id);
  };

  return (
    <InvoiceContext.Provider
      value={{
        invoices,
        isLoading,
        currentInvoice,
        activeEmployeeId,
        setActiveEmployeeId,
        addServiceToInvoice,
        addProductToInvoice,
        increaseServiceQuantity,
        decreaseServiceQuantity,
        removeItemFromInvoice,
        updateItemPrice,
        setDiscount,
        setCustomer,
        setPaymentSplits,
        getTotal,
        getSubtotal,
        completeInvoice,
        saveAsDraft,
        loadDraft,
        deleteDraft,
        loadInvoiceForEditing,
        cancelInvoiceEdit,
        activeEditInvoiceId,
        drafts,
        clearInvoice,
        invoiceClearSignal, // Exposed
        getTodayInvoices,
        getCustomerInvoices,
        getInvoiceById,
        refetch,
      }}
    >
      {children}
    </InvoiceContext.Provider>
  );
};

export const useInvoice = () => {
  const context = useContext(InvoiceContext);
  if (!context) throw new Error('useInvoice must be used within InvoiceProvider');
  return context;
};
