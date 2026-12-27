import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invoiceApi } from '@/lib/ipc-api';
import { toast } from 'sonner';

// Types
export interface InvoiceItem {
  type: 'service' | 'product';
  name: string;
  price: number;
  quantity: number;
  productId?: string;
}

import { Invoice } from '@/types';

export interface InvoiceQuery {
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
  customerId?: string;
  paymentMethod?: 'cash' | 'card' | 'other';
  minTotal?: number;
  maxTotal?: number;
}

export interface CreateInvoiceInput {
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  items: InvoiceItem[];
  discount?: {
    type: 'percentage' | 'fixed';
    value: number;
  };
  paymentMethod?: 'cash' | 'card' | 'other';
  notes?: string;
}

// Query keys
export const invoiceKeys = {
  all: ['invoices'] as const,
  lists: () => [...invoiceKeys.all, 'list'] as const,
  list: (query: InvoiceQuery) => [...invoiceKeys.lists(), query] as const,
  details: () => [...invoiceKeys.all, 'detail'] as const,
  detail: (id: string) => [...invoiceKeys.details(), id] as const,
  today: () => [...invoiceKeys.all, 'today'] as const,
  summary: (startDate?: string, endDate?: string) => [...invoiceKeys.all, 'summary', startDate, endDate] as const,
};

// Hooks
export const useInvoices = (query: InvoiceQuery = {}) => {
  return useQuery({
    queryKey: invoiceKeys.list(query),
    queryFn: async () => {
      const response = await invoiceApi.getAll(query);
      const invoicesArray = response?.data || [];
      
      const parsedInvoices = invoicesArray.map((i: any) => {
        // Parse items from JSON string if needed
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
        } else if (i.payment && typeof i.payment.breakdown === 'string') {
           // Sometimes it might come nested
           try {
             paymentBreakdown = JSON.parse(i.payment.breakdown);
           } catch {
             paymentBreakdown = [];
           }
        } else if (i.payment && Array.isArray(i.payment.breakdown)) {
            paymentBreakdown = i.payment.breakdown;
        }
        
        return {
          ...i,
          id: i._id || i.id,
          createdAt: new Date(i.createdAt),
          items: (parsedItems || []).map((item: any, idx: number) => ({
            ...item,
            id: item.id || `item-${i._id || i.id}-${idx}`
          })),
          payment: {
            total: i.total,
            breakdown: paymentBreakdown || []
          }
        };
      }) as Invoice[];

      return {
        data: parsedInvoices,
        meta: response.meta
      };
    },
    staleTime: 10000,
  });
};

export const useInvoiceDetail = (id: string) => {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: async () => {
      const invoice = await invoiceApi.getById(id);
      if (!invoice) return null;
      
      const i = invoice as any;
      
      // Parse items from JSON string if needed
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
      } else if (i.payment && typeof i.payment.breakdown === 'string') {
         try {
           paymentBreakdown = JSON.parse(i.payment.breakdown);
         } catch {
           paymentBreakdown = [];
         }
      } else if (i.payment && Array.isArray(i.payment.breakdown)) {
          paymentBreakdown = i.payment.breakdown;
      }
      
      return {
          ...i,
          id: i._id || i.id,
          createdAt: new Date(i.createdAt),
          items: (parsedItems || []).map((item: any, idx: number) => ({
            ...item,
            id: item.id || `item-${i._id || i.id}-${idx}`
          })),
          payment: {
            total: i.total,
            breakdown: paymentBreakdown || []
          }
      } as Invoice;
    },
    enabled: !!id && id !== 'undefined',
  });
};

export const useTodayInvoices = () => {
  return useQuery({
    queryKey: invoiceKeys.today(),
    queryFn: async () => {
      return await invoiceApi.getToday();
    },
    staleTime: 10000,
  });
};

export const useSalesSummary = (startDate?: string, endDate?: string) => {
  return useQuery({
    queryKey: invoiceKeys.summary(startDate, endDate),
    queryFn: async () => {
      return await invoiceApi.getSummary({ startDate, endDate });
    },
  });
};

export const useCreateInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateInvoiceInput) => {
      return await invoiceApi.create(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      toast.success('تم إنشاء الفاتورة بنجاح');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل إنشاء الفاتورة');
    },
  });
};

export const useVoidInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      return await invoiceApi.void(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
      toast.success('تم إلغاء الفاتورة');
    },
    onError: (error: any) => {
      toast.error(error.message || 'فشل إلغاء الفاتورة');
    },
  });
};

// Thermal printing - Uses Electron IPC
export const printThermalReceipt = async (invoiceId: string) => {
  try {
    // Get the receipt HTML from backend
    const receiptData = await invoiceApi.getById(invoiceId);
    
    // Use Electron's print API if available
    if ((window as any).electronAPI?.printReceipt) {
      // Generate HTML for thermal receipt (you might want to create a helper function for this)
      const html = generateThermalReceiptHTML(receiptData);
      await (window as any).electronAPI.printReceipt(html);
      toast.success('تم إرسال الفاتورة للطباعة');
    } else {
      toast.error('الطباعة غير متاحة');
    }
  } catch (error: any) {
    toast.error(error.message || 'فشل طباعة الفاتورة');
  }
};

// Helper function to generate thermal receipt HTML
const generateThermalReceiptHTML = (invoice: any) => {
  // This is a simplified version - you should customize based on your needs
  return `
    <div style="width: 80mm; font-family: Arial; padding: 10px;">
      <h2 style="text-align: center;">Salonak</h2>
      <p>Invoice #: ${invoice.invoiceNumber}</p>
      <p>Date: ${new Date(invoice.createdAt).toLocaleString('ar-EG')}</p>
      <hr/>
      ${invoice.items.map((item: any) => `
        <div>
          <p>${item.name} x ${item.quantity}</p>
          <p>${item.price * item.quantity} EGP</p>
        </div>
      `).join('')}
      <hr/>
      <p><strong>Total: ${invoice.total} EGP</strong></p>
    </div>
  `;
};

// Export to Excel - Note: Would need IPC implementation
export const exportInvoicesToExcel = async (query: InvoiceQuery = {}) => {
  toast.info('هذه الميزة غير متاحة حالياً في وضع سطح المكتب');
};
