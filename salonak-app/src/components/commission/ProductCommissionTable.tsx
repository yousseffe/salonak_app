import React, { useEffect, useState, useMemo } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { commissionApi, productApi, ProductData, ProductCommissionData } from '@/lib/ipc-api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Search, Loader2, Save, Trash2, Check, Filter, X, Edit2 } from 'lucide-react';

interface ProductCommissionTableProps {
  employeeId: string;
}

interface EditingState {
  productId: string;
  type: 'percentage' | 'fixed';
  value: number;
}

export const ProductCommissionTable: React.FC<ProductCommissionTableProps> = ({ employeeId }) => {
  const confirm = useConfirm();
  const [products, setProducts] = useState<ProductData[]>([]);
  const [commissions, setCommissions] = useState<Record<string, ProductCommissionData>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Editing state - tracks which row is being edited
  const [editing, setEditing] = useState<EditingState | null>(null);
  
  // Saving state
  const [savingId, setSavingId] = useState<string | null>(null);
  
  // Bulk actions
  const [bulkType, setBulkType] = useState<'percentage' | 'fixed'>('fixed');
  const [bulkValue, setBulkValue] = useState<number>(0);
  const [bulkApplying, setBulkApplying] = useState(false);

  useEffect(() => {
    loadData();
  }, [employeeId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [productsData, commissionsData] = await Promise.all([
        productApi.getAll({ limit: 1000 }),
        commissionApi.getProductCommissions(employeeId)
      ]);
      
      // Handle potential response structure differences
      const productList = Array.isArray(productsData) 
        ? productsData 
        : (productsData as any).data || [];
      
      setProducts(productList);
      
      const commMap: Record<string, ProductCommissionData> = {};
      commissionsData.forEach(c => {
        if (c.productId) {
          commMap[c.productId] = c;
        }
      });
      setCommissions(commMap);
    } catch (error) {
      toast.error('فشل تحميل بيانات المنتجات');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const startEditing = (productId: string) => {
    const existing = commissions[productId];
    setEditing({
      productId,
      type: existing?.commissionType || 'fixed',
      value: existing?.commissionValue || 0
    });
  };

  const cancelEditing = () => {
    setEditing(null);
  };

  const saveCommission = async () => {
    if (!editing) return;
    
    try {
      setSavingId(editing.productId);
      
      const result = await commissionApi.setProductCommission(employeeId, editing.productId, {
        commissionType: editing.type,
        commissionValue: editing.value,
        isDefault: false,
        isActive: true
      });
      
      setCommissions(prev => ({
        ...prev,
        [editing.productId]: result
      }));
      
      toast.success('تم حفظ العمولة بنجاح');
      setEditing(null);
    } catch (error: any) {
      toast.error(error.message || 'حدث خطأ أثناء الحفظ');
      console.error(error);
    } finally {
      setSavingId(null);
    }
  };

  const deleteCommission = async (productId: string) => {
    const commission = commissions[productId];
    if (!commission) return;
    
    try {
      setSavingId(productId);
      await commissionApi.deleteProductCommission(commission.id);
      
      setCommissions(prev => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      toast.success('تم حذف العمولة');
    } catch (error) {
      toast.error('فشل الحذف');
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkApply = async () => {
    if (filteredProducts.length === 0) return;
    const confirmed = await confirm({ message: `سيتم تطبيق العمولة (${bulkValue} ${bulkType === 'percentage' ? '%' : 'ج.م'}) على ${filteredProducts.length} منتج ظاهر في الجدول. هل أنت متأكد؟`, title: 'تطبيق جماعي', confirmText: 'تطبيق', variant: 'warning' });
    if (!confirmed) return;

    setBulkApplying(true);
    try {
      const promises = filteredProducts.map(product => {
        return commissionApi.setProductCommission(employeeId, product.id, {
          commissionType: bulkType,
          commissionValue: bulkValue,
          isDefault: false,
          isActive: true
        });
      });
      
      const results = await Promise.all(promises);
      
      const nextCommissions = { ...commissions };
      results.forEach(c => {
        if (c.productId) nextCommissions[c.productId] = c;
      });
      setCommissions(nextCommissions);
      
      toast.success(`تم تحديث ${results.length} منتج بنجاح`);
    } catch (error) {
      toast.error('حدث خطأ أثناء التحديث الجماعي');
      console.error(error);
    } finally {
      setBulkApplying(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p => 
      p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [products, searchTerm]);

  if (loading) return <div className="flex justify-center p-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      {/* Search and Bulk Actions */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-end bg-muted/20 p-4 rounded-lg border">
        <div className="w-full md:w-1/3 relative">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث عن منتج..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pr-9"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap bg-background p-2 rounded border">
          <div className="text-sm font-medium text-muted-foreground flex items-center gap-2 px-2">
            <Filter className="h-4 w-4" />
            تطبيق على الكل:
          </div>
          <Select value={bulkType} onValueChange={(v: any) => setBulkType(v)}>
            <SelectTrigger className="w-[120px] h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed">مبلغ (ج.م)</SelectItem>
              <SelectItem value="percentage">نسبة (%)</SelectItem>
            </SelectContent>
          </Select>
          <Input 
            type="number" 
            value={bulkValue} 
            onChange={(e) => setBulkValue(Number(e.target.value))} 
            className="w-[100px] h-8 text-sm"
            min={0}
          />
          <Button 
            size="sm" 
            variant="secondary" 
            onClick={handleBulkApply} 
            disabled={bulkApplying || filteredProducts.length === 0}
          >
            {bulkApplying ? <Loader2 className="h-4 w-4 animate-spin" /> : 'تطبيق'}
          </Button>
        </div>
      </div>

      <div className="border rounded-md overflow-hidden bg-background">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="text-right w-[30%]">المنتج</TableHead>
              <TableHead className="text-right w-[15%]">السعر</TableHead>
              <TableHead className="text-right w-[20%]">نوع العمولة</TableHead>
              <TableHead className="text-right w-[15%]">القيمة</TableHead>
              <TableHead className="text-right w-[20%]">الإجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">لا توجد منتجات</TableCell>
              </TableRow>
            ) : (
              filteredProducts.map((product) => {
                const id = product.id;
                const commission = commissions[id];
                const isEditing = editing?.productId === id;
                const isSaving = savingId === id;
                const isSaved = !!commission;
                
                // Display values
                const displayType = isEditing ? editing.type : (commission?.commissionType || 'fixed');
                const displayValue = isEditing ? editing.value : (commission?.commissionValue || 0);
                
                const calculated = displayType === 'percentage' 
                  ? (product.price * displayValue) / 100 
                  : displayValue;

                return (
                  <TableRow key={id} className={isSaved ? "bg-orange-50/30 dark:bg-orange-950/10" : ""}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {product.name}
                        {isSaved && !isEditing && (
                          <Badge variant="outline" className="text-[10px] h-5 border-green-200 text-green-700 bg-green-50">
                            <Check className="h-3 w-3 ml-1" />
                            محفوظ
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{product.price} ج.م</TableCell>
                    <TableCell>
                      {isEditing ? (
                        <Select 
                          value={displayType} 
                          onValueChange={(v: any) => setEditing({...editing, type: v})}
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fixed">مبلغ ثابت (ج.م)</SelectItem>
                            <SelectItem value="percentage">نسبة مئوية (%)</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          {displayType === 'percentage' ? 'نسبة مئوية' : 'مبلغ ثابت'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {isEditing ? (
                        <div className="flex items-center gap-1">
                          <Input 
                            type="number" 
                            value={displayValue}
                            onChange={(e) => setEditing({...editing, value: parseFloat(e.target.value) || 0})}
                            className="h-8 w-20"
                            min={0}
                            autoFocus
                          />
                          <span className="text-xs text-muted-foreground">
                            {displayType === 'percentage' ? '%' : 'ج.م'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{displayValue}</span>
                          <span className="text-xs text-muted-foreground">
                            {displayType === 'percentage' ? '%' : 'ج.م'}
                          </span>
                          {displayType === 'percentage' && displayValue > 0 && (
                            <span className="text-xs text-green-600 mr-2">
                              ({calculated.toFixed(0)} ج.م)
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {isSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
                        ) : isEditing ? (
                          <>
                            <Button 
                              size="sm" 
                              variant="default"
                              className="h-7 px-2 bg-green-600 hover:bg-green-700"
                              onClick={saveCommission}
                            >
                              <Save className="h-3 w-3 ml-1" />
                              حفظ
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              className="h-7 px-2"
                              onClick={cancelEditing}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="h-7 px-2"
                              onClick={() => startEditing(id)}
                            >
                              <Edit2 className="h-3 w-3 ml-1" />
                              تعديل
                            </Button>
                            {isSaved && (
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => deleteCommission(id)}
                                title="حذف العمولة"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
