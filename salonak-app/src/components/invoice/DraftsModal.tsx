import React from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { invoiceApi } from '@/lib/ipc-api';
import { useInvoice } from '@/contexts/InvoiceContext';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/translations';
import { FileText, Calendar, User, Trash2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';

interface DraftsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DraftsModal = ({ open, onOpenChange }: DraftsModalProps) => {
  const navigate = useNavigate();
  const { loadDraft, deleteDraft, drafts } = useInvoice();
  const confirm = useConfirm();

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذه المسودة؟', title: 'حذف مسودة', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      deleteDraft(id);
    }
  };

  const handleSelect = (draft: any) => {
    loadDraft(draft);
    onOpenChange(false);
    navigate('/');
  };

  const isLoading = false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] h-[80vh] flex flex-col p-0 gap-0 overflow-hidden rounded-[2rem]">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-2xl font-black flex items-center gap-2">
            <FileText className="w-6 h-6 text-accent" />
            المسودات المحفوظة
          </DialogTitle>
          <DialogDescription>
            استكمل العمل على الفواتير المحفوظة سابقاً
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 pt-2 space-y-4 scrollbar-thin">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-4 border rounded-2xl">
                <Skeleton className="w-12 h-12 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))
          ) : drafts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50 gap-4 mt-20">
              <FileText className="w-20 h-20 opacity-20" />
              <p className="font-bold">لا توجد مسودات محفوظة</p>
            </div>
          ) : (
            drafts.map((draft: any) => (
              <div
                key={draft.id}
                className="group relative flex items-center justify-between p-4 rounded-2xl border border-border/50 bg-card hover:border-accent hover:shadow-lg hover:shadow-accent/5 transition-all cursor-pointer overflow-hidden"
                onClick={() => handleSelect(draft)}
              >
                <div className="absolute inset-0 bg-accent/5 opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="relative flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center group-hover:bg-accent group-hover:text-accent-foreground transition-colors">
                    <span className="font-black text-lg">{draft.items?.length || 0}</span>
                  </div>

                  <div>
                    <h3 className="font-bold text-lg flex items-center gap-2">
                      {draft.customerName || 'عميل غير مسجل'}
                      <span className="text-xs font-normal text-muted-foreground px-2 py-0.5 bg-muted rounded-full">
                        {formatCurrency(draft.total)}
                      </span>
                    </h3>

                    {/* Item Preview */}
                    <p className="text-sm text-muted-foreground/80 line-clamp-1 mt-0.5 max-w-[280px]">
                      {draft.items && draft.items.length > 0
                        ? draft.items.map((i: any) => i.name).join('، ')
                        : 'لا توجد عناصر'}
                    </p>

                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(draft.createdAt).toLocaleDateString('ar-EG')}
                      </div>
                      <div className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {draft.customerPhone || 'لا يوجد هاتف'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="relative flex items-center gap-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full"
                    onClick={(e) => handleDelete(e, draft.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    className="gap-2 rounded-xl group-hover:translate-x-[-4px] transition-transform"
                  >
                    استكمال
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DraftsModal;
