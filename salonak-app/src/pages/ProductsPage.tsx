import React, { useState } from 'react';
import { useProducts, Product } from '@/contexts/ProductsContext';
import {
  Package,
  Plus,
  AlertTriangle,
  X,
  Edit2,
  Trash2,
  Search,
  TrendingDown,
  Archive,
  DollarSign,
  Hash,
  FileText,
  Save,
  MoreHorizontal
} from 'lucide-react';
import { toast } from 'sonner';
import { ar, formatCurrency } from '@/lib/translations';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ProductFormData {
  name: string;
  price: string;
  costPrice: string;
  quantity: string;
  description: string;
  lowStockThreshold: string;
}

const initialFormData: ProductFormData = {
  name: '',
  price: '',
  costPrice: '',
  quantity: '',
  description: '',
  lowStockThreshold: '5',
};

const ProductsPage = () => {
  const { products, addProduct, updateProduct, deleteProduct, getLowStockProducts } = useProducts();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState<ProductFormData>(initialFormData);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const lowStockProducts = getLowStockProducts();

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    product.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalInventoryValue = products.reduce((acc, p) => acc + (p.price * p.quantity), 0);
  const totalProducts = products.length;
  const outOfStockCount = products.filter(p => p.quantity === 0).length;

  const handleOpenAddModal = () => {
    setFormData(initialFormData);
    setEditingProduct(null);
    setShowAddModal(true);
  };

  const handleOpenEditModal = (product: Product) => {
    setFormData({
      name: product.name,
      price: product.price.toString(),
      costPrice: (product.costPrice || 0).toString(),
      quantity: product.quantity.toString(),
      description: product.description || '',
      lowStockThreshold: product.lowStockThreshold.toString(),
    });
    setEditingProduct(product);
    setShowAddModal(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.price || !formData.quantity) {
      toast.error(ar.fillRequiredFields);
      return;
    }

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: formData.name,
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice || '0'),
        quantity: parseInt(formData.quantity),
        description: formData.description || undefined,
        lowStockThreshold: parseInt(formData.lowStockThreshold) || 5,
      });
      toast.success('تم تحديث المنتج بنجاح!');
    } else {
      addProduct({
        name: formData.name,
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice || '0'),
        quantity: parseInt(formData.quantity),
        description: formData.description || undefined,
        lowStockThreshold: parseInt(formData.lowStockThreshold) || 5,
      });
      toast.success(ar.productAdded);
    }

    setFormData(initialFormData);
    setShowAddModal(false);
    setEditingProduct(null);
  };

  const handleDelete = (productId: string) => {
    deleteProduct(productId);
    toast.success('تم حذف المنتج!');
  };

  const handleCloseModal = () => {
    setShowAddModal(false);
    setEditingProduct(null);
    setFormData(initialFormData);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground bg-gradient-to-l from-accent to-foreground bg-clip-text text-transparent">
            {ar.products}
          </h1>
          <p className="text-muted-foreground mt-1">{ar.manageInventory}</p>
        </div>
        <Button
          onClick={handleOpenAddModal}
          className="bg-gradient-to-l from-accent to-accent/80 hover:from-accent hover:to-accent/90 text-accent-foreground shadow-lg shadow-accent/20 transition-all duration-300 hover:shadow-xl hover:shadow-accent/30"
        >
          <Plus className="w-5 h-5 ml-2" />
          {ar.addProduct}
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <Card className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80">إجمالي المنتجات</p>
                <p className="text-3xl font-bold mt-1">{totalProducts}</p>
              </div>
              <Package className="w-10 h-10 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-accent to-accent/80 text-accent-foreground border-none shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80">قيمة المخزون</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(totalInventoryValue)}</p>
              </div>
              <DollarSign className="w-10 h-10 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className={cn(
          "border-none shadow-lg",
          lowStockProducts.length > 0
            ? "bg-gradient-to-br from-yellow-500 to-yellow-600 text-white"
            : "bg-gradient-to-br from-green-500 to-green-600 text-white"
        )}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80">{ar.lowStockAlert}</p>
                <p className="text-3xl font-bold mt-1">{lowStockProducts.length}</p>
              </div>
              <TrendingDown className="w-10 h-10 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className={cn(
          "border-none shadow-lg",
          outOfStockCount > 0
            ? "bg-gradient-to-br from-destructive to-destructive/80 text-destructive-foreground"
            : "bg-gradient-to-br from-slate-500 to-slate-600 text-white"
        )}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-80">نفذ من المخزون</p>
                <p className="text-3xl font-bold mt-1">{outOfStockCount}</p>
              </div>
              <Archive className="w-10 h-10 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Warning */}
      {lowStockProducts.length > 0 && (
        <Card className="bg-destructive/5 border-destructive/20 mb-6 animate-fade-in">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-destructive mb-2">
              <AlertTriangle className="w-5 h-5" />
              <span className="font-semibold">{ar.lowStockAlert}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              {lowStockProducts.map(p => p.name).join('، ')} {ar.needRestocking}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Search & View Toggle */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-6">
        <div className="relative w-full md:w-96">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="البحث في المنتجات..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-10 h-12 rounded-xl bg-card border-border"
          />
        </div>

        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'grid' | 'table')}>
          <TabsList className="grid grid-cols-2 w-48">
            <TabsTrigger value="grid">شبكة</TabsTrigger>
            <TabsTrigger value="table">جدول</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Products Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredProducts.map((product, index) => {
            const isLowStock = product.quantity <= product.lowStockThreshold;
            const isOutOfStock = product.quantity === 0;

            return (
              <Card
                key={product.id}
                className={cn(
                  "overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 group animate-fade-in",
                  isOutOfStock && "opacity-60",
                  isLowStock && !isOutOfStock && "border-2 border-yellow-500/30"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className={cn(
                      "p-3 rounded-xl transition-colors",
                      isOutOfStock
                        ? "bg-destructive/10"
                        : isLowStock
                          ? "bg-yellow-500/10"
                          : "bg-accent/10"
                    )}>
                      <Package className={cn(
                        "w-6 h-6",
                        isOutOfStock
                          ? "text-destructive"
                          : isLowStock
                            ? "text-yellow-600"
                            : "text-accent"
                      )} />
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                          <MoreHorizontal className="w-5 h-5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onClick={() => handleOpenEditModal(product)}>
                          <Edit2 className="w-4 h-4 ml-2" />
                          تعديل
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleDelete(product.id)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="w-4 h-4 ml-2" />
                          حذف
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>

                <CardContent className="pt-0">
                  <CardTitle className="text-lg mb-1">{product.name}</CardTitle>
                  {product.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-4">
                      {product.description}
                    </p>
                  )}

                  <Separator className="my-3" />

                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold bg-gradient-to-l from-accent to-accent/70 bg-clip-text text-transparent">
                      {formatCurrency(product.price)}
                    </span>
                    <div className="flex flex-col items-end">
                      <Badge variant={isOutOfStock ? "destructive" : isLowStock ? "outline" : "secondary"}>
                        {product.quantity} {ar.inStock}
                      </Badge>
                      {isLowStock && !isOutOfStock && (
                        <span className="text-xs text-yellow-600 mt-1">{ar.lowStock}</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Products Table View */}
      {viewMode === 'table' && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">{ar.productName}</TableHead>
                <TableHead className="text-right">{ar.description}</TableHead>
                <TableHead className="text-center">{ar.price} (بيع)</TableHead>
                <TableHead className="text-center">التكلفة (جملة)</TableHead>
                <TableHead className="text-center">صافي الربح</TableHead>
                <TableHead className="text-center">{ar.quantity}</TableHead>
                <TableHead className="text-center">الحالة</TableHead>
                <TableHead className="text-center">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => {
                const isLowStock = product.quantity <= product.lowStockThreshold;
                const isOutOfStock = product.quantity === 0;

                return (
                  <TableRow key={product.id} className={cn(isOutOfStock && "opacity-50")}>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm max-w-xs truncate">
                      {product.description || '-'}
                    </TableCell>
                    <TableCell className="text-center font-bold text-accent">
                      {formatCurrency(product.price)}
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">
                      {formatCurrency(product.costPrice || 0)}
                    </TableCell>
                    <TableCell className="text-center font-bold text-green-600">
                      {formatCurrency(product.price - (product.costPrice || 0))}
                    </TableCell>
                    <TableCell className="text-center">{product.quantity}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={isOutOfStock ? "destructive" : isLowStock ? "outline" : "secondary"}>
                        {isOutOfStock ? 'نفذ' : isLowStock ? ar.lowStock : 'متوفر'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditModal(product)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(product.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Empty State */}
      {filteredProducts.length === 0 && (
        <div className="text-center py-16">
          <Package className="w-16 h-16 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">لا توجد منتجات</h3>
          <p className="text-muted-foreground mb-6">
            {searchQuery ? 'لم يتم العثور على منتجات مطابقة' : 'ابدأ بإضافة منتجاتك الأولى'}
          </p>
          {!searchQuery && (
            <Button onClick={handleOpenAddModal}>
              <Plus className="w-5 h-5 ml-2" />
              {ar.addProduct}
            </Button>
          )}
        </div>
      )}

      {/* Add/Edit Product Modal */}
      <Dialog open={showAddModal} onOpenChange={handleCloseModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {editingProduct ? 'تعديل المنتج' : ar.addProduct}
            </DialogTitle>
            <DialogDescription>
              {editingProduct ? 'قم بتعديل بيانات المنتج' : 'أضف منتج جديد إلى المخزون'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-4">
            {/* Product Name */}
            <div className="space-y-2">
              <Label htmlFor="name" className="flex items-center gap-2">
                <Package className="w-4 h-4 text-muted-foreground" />
                {ar.productName} *
              </Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder={ar.productName}
                className="h-12"
              />
            </div>

            {/* Price & Cost Price Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price" className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  {ar.price} (سعر البيع) *
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="price"
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                    placeholder="0.00"
                    dir="ltr"
                    className="h-12 flex-1"
                  />
                  <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="costPrice" className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  سعر التكلفة (الجملة)
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="costPrice"
                    type="number"
                    value={formData.costPrice}
                    onChange={(e) => setFormData(prev => ({ ...prev, costPrice: e.target.value }))}
                    placeholder="0.00"
                    dir="ltr"
                    className="h-12 flex-1"
                  />
                  <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                </div>
              </div>
            </div>

            {/* Quantity & Threshold Row */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity" className="flex items-center gap-2">
                  <Hash className="w-4 h-4 text-muted-foreground" />
                  {ar.quantity} *
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  value={formData.quantity}
                  onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                  placeholder="0"
                  dir="ltr"
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="threshold" className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-muted-foreground" />
                  {ar.lowStockThreshold}
                </Label>
                <Input
                  id="threshold"
                  type="number"
                  value={formData.lowStockThreshold}
                  onChange={(e) => setFormData(prev => ({ ...prev, lowStockThreshold: e.target.value }))}
                  placeholder="5"
                  dir="ltr"
                  className="h-12"
                />
                <p className="text-xs text-muted-foreground">
                  سيتم تنبيهك عندما يصل المخزون إلى هذا الحد
                </p>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                {ar.description}
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder={ar.optionalDescription}
                className="min-h-[80px] resize-none"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={handleCloseModal}
              className="flex-1"
            >
              {ar.cancel}
            </Button>
            <Button
              onClick={handleSubmit}
              className="flex-1 bg-gradient-to-l from-accent to-accent/80"
            >
              <Save className="w-4 h-4 ml-2" />
              {editingProduct ? 'حفظ التغييرات' : ar.addProduct}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductsPage;
