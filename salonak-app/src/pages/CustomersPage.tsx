import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCustomers, Customer } from '@/contexts/CustomersContext';
import {
  Search,
  UserPlus,
  Phone,
  Calendar,
  Hash,
  ChevronLeft,
  Loader2,
  User,
  Edit,
  Trash2,
  Mail,
  FileText,
  Filter,
  MessageCircle,
  Settings,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ar, formatCurrency } from '@/lib/translations';
import { settingsApi } from '@/lib/ipc-api';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const CustomersPage = () => {
  const {
    customers,
    isLoading,
    pagination,
    queryParams,
    setQueryParams,
    findCustomerByPhone,
    addCustomer,
    updateCustomer,
    deleteCustomer,
  } = useCustomers();

  // Search state
  const [searchPhone, setSearchPhone] = useState('');
  const [foundCustomer, setFoundCustomer] = useState<Customer | undefined>(undefined);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Add customer dialog state
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newCustomer, setNewCustomer] = useState<{
    phone: string;
    name: string;
    email: string;
    notes: string;
    dateOfBirth: string;
  }>({
    phone: '',
    name: '',
    email: '',
    notes: '',
    dateOfBirth: '',
  });
  const [isAdding, setIsAdding] = useState(false);

  // Edit customer dialog state
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editData, setEditData] = useState<{
    phone: string;
    name: string;
    email: string;
    notes: string;
    dateOfBirth: string;
  }>({
    phone: '',
    name: '',
    email: '',
    notes: '',
    dateOfBirth: '',
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete confirmation dialog state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filter and search state
  const [showFilters, setShowFilters] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'churned'>('all');

  // Settings state
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [birthdayReminderDays, setBirthdayReminderDays] = useState(7);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  useEffect(() => {
    settingsApi.get().then(s => {
      if (s?.birthdayReminderDays !== undefined) {
        setBirthdayReminderDays(s.birthdayReminderDays);
      }
    });
  }, []);

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    try {
      await settingsApi.update({ birthdayReminderDays });
      toast.success('تم الحفظ', { description: 'تم حفظ إعدادات إشعارات أعياد الميلاد بنجاح' });
      setShowSettingsDialog(false);
    } catch (error) {
      toast.error('حدث خطأ', { description: 'تعذر حفظ الإعدادات' });
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Churn detection logic
  const checkIsChurned = (customer: Customer): boolean => {
    if (!customer.lastVisit || customer.visitCount <= 3) return false;
    
    const lastVisitDate = new Date(customer.lastVisit);
    const differenceInTime = new Date().getTime() - lastVisitDate.getTime();
    const differenceInDays = differenceInTime / (1000 * 3600 * 24);
    
    return differenceInDays > 45;
  };

  const filteredCustomers = React.useMemo(() => {
    if (statusFilter === 'all') return customers;
    
    return customers.filter(customer => {
      const isChurned = checkIsChurned(customer);
      if (statusFilter === 'churned') return isChurned;
      if (statusFilter === 'active') return !isChurned;
      return true;
    });
  }, [customers, statusFilter]);

  // Update search params with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setQueryParams({ ...queryParams, search: searchTerm, page: 1 });
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSearch = async () => {
    if (!searchPhone.trim()) {
      toast.error('أدخل رقم الهاتف');
      return;
    }
    setIsSearching(true);
    try {
      const customer = await findCustomerByPhone(searchPhone);
      setFoundCustomer(customer || undefined);
      setHasSearched(true);
      if (!customer) {
        setNewCustomer({ ...newCustomer, phone: searchPhone });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddCustomer = async () => {
    if (!newCustomer.phone.trim()) {
      toast.error('أدخل رقم الهاتف أولاً');
      return;
    }
    setIsAdding(true);
    try {
      const customer = await addCustomer(
        newCustomer.phone,
        newCustomer.name.trim() || undefined,
        newCustomer.email.trim() || undefined,
        newCustomer.notes.trim() || undefined,
        newCustomer.dateOfBirth || undefined
      );
      if (customer) {
        setShowAddDialog(false);
        setNewCustomer({ phone: '', name: '', email: '', notes: '', dateOfBirth: '' });
        setFoundCustomer(customer);
        setHasSearched(false);
        setSearchPhone('');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const openEditDialog = (customer: Customer) => {
    setEditingCustomer(customer);
    setEditData({
      phone: customer.phone,
      name: customer.name || '',
      email: customer.email || '',
      notes: customer.notes || '',
      dateOfBirth: customer.dateOfBirth ? format(new Date(customer.dateOfBirth), 'yyyy-MM-dd') : '',
    });
    setShowEditDialog(true);
  };

  const handleUpdateCustomer = async () => {
    if (!editingCustomer) return;
    setIsUpdating(true);
    try {
      await updateCustomer(editingCustomer.id, {
        phone: editData.phone.trim() || undefined,
        name: editData.name.trim() || undefined,
        email: editData.email.trim() || undefined,
        notes: editData.notes.trim() || undefined,
        dateOfBirth: editData.dateOfBirth || undefined,
      });
      setShowEditDialog(false);
      setEditingCustomer(null);
    } finally {
      setIsUpdating(false);
    }
  };

  const openDeleteDialog = (customer: Customer, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDeletingCustomer(customer);
    setShowDeleteDialog(true);
  };

  const handleDeleteCustomer = async () => {
    if (!deletingCustomer) return;
    setIsDeleting(true);
    try {
      await deleteCustomer(deletingCustomer.id);
      setShowDeleteDialog(false);
      setDeletingCustomer(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePageChange = (page: number) => {
    setQueryParams({ ...queryParams, page });
  };

  const openWhatsApp = (e: React.MouseEvent, phone: string) => {
    e.preventDefault();
    e.stopPropagation();
    // Remove leading 0 if present and add country code (assuming Egypt +20)
    let formattedPhone = phone.replace(/\D/g, '');
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '2' + formattedPhone;
    } else if (!formattedPhone.startsWith('20')) {
      formattedPhone = '20' + formattedPhone;
    }
    
    window.open(`https://wa.me/${formattedPhone}`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-accent" />
          <p className="text-muted-foreground">جاري تحميل العملاء...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{ar.customers}</h1>
          <p className="text-muted-foreground">إدارة قاعدة بيانات العملاء</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowSettingsDialog(true)} className="gap-2">
            <Settings className="w-5 h-5" />
            إعدادات التذكير
          </Button>
          <Button onClick={() => setShowAddDialog(true)} className="gap-2">
            <UserPlus className="w-5 h-5" />
            إضافة عميل جديد
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 shadow-lg">
        <CardContent className="p-4 space-y-4">
          {/* Quick Phone Search */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                type="tel"
                value={searchPhone}
                onChange={(e) => {
                  setSearchPhone(e.target.value);
                  setHasSearched(false);
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="البحث برقم الهاتف"
                className="pr-10 h-12"
                dir="ltr"
              />
            </div>
            <Button onClick={handleSearch} disabled={isSearching} className="h-12 px-6">
              {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            </Button>
          </div>

          {/* General Search and Filters */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="البحث بالاسم أو رقم الهاتف..."
                className="pr-10 h-12"
                dir="rtl"
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="h-12 px-4"
            >
              <Filter className="w-5 h-5" />
            </Button>
          </div>

      {/* Filters Panel */}
          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t">
              <div>
                <Label className="text-right block mb-2">الترتيب حسب</Label>
                <Select
                  value={queryParams.sortBy}
                  onValueChange={(value) => setQueryParams({ ...queryParams, sortBy: value as any })}
                >
                  <SelectTrigger className="text-right">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="createdAt">تاريخ الإضافة</SelectItem>
                    <SelectItem value="name">الاسم</SelectItem>
                    <SelectItem value="visitCount">عدد الزيارات</SelectItem>
                    <SelectItem value="totalSpent">إجمالي الإنفاق</SelectItem>
                    <SelectItem value="lastVisit">آخر زيارة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-right block mb-2">الترتيب</Label>
                <Select
                  value={queryParams.sortOrder}
                  onValueChange={(value) =>
                    setQueryParams({ ...queryParams, sortOrder: value as 'asc' | 'desc' })
                  }
                >
                  <SelectTrigger className="text-right">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">تنازلي</SelectItem>
                    <SelectItem value="asc">تصاعدي</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-right block mb-2">الحالة</Label>
                <Select
                  value={statusFilter}
                  onValueChange={(value) => setStatusFilter(value as 'all' | 'active' | 'churned')}
                >
                  <SelectTrigger className="text-right">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    <SelectItem value="active">نشط</SelectItem>
                    <SelectItem value="churned">منقطع (خطر)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-right block mb-2">عدد العناصر</Label>
                <Select
                  value={queryParams.limit?.toString()}
                  onValueChange={(value) =>
                    setQueryParams({ ...queryParams, limit: parseInt(value), page: 1 })
                  }
                >
                  <SelectTrigger className="text-right">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="6">6</SelectItem>
                    <SelectItem value="12">12</SelectItem>
                    <SelectItem value="24">24</SelectItem>
                    <SelectItem value="48">48</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Search Result */}
      {hasSearched && (
        <div className="max-w-md animate-fade-in">
          {foundCustomer ? (
            <Link to={`/customers/${foundCustomer.id}`}>
              <Card className="border-0 shadow-xl hover:shadow-2xl transition-all cursor-pointer">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-accent/10 flex items-center justify-center">
                        <Phone className="w-7 h-7 text-accent" />
                      </div>
                      <div>
                        <p className="text-xl font-bold">{foundCustomer.name || foundCustomer.phone}</p>
                        <p className="text-sm text-muted-foreground">{ar.customerProfile}</p>
                      </div>
                    </div>
                    <ChevronLeft className="w-6 h-6 text-muted-foreground" />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
                      <Hash className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-xs text-muted-foreground">{ar.totalVisits}</p>
                        <p className="font-bold">{foundCustomer.visitCount}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl">
                      <Calendar className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-xs text-muted-foreground">{ar.lastVisit}</p>
                        <p className="font-bold">
                          {foundCustomer.lastVisit
                            ? format(new Date(foundCustomer.lastVisit), 'yyyy/MM/dd')
                            : 'لا توجد زيارات'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                       <Button
                          variant="outline"
                          className="w-full gap-2 text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700 hover:border-green-300"
                          onClick={(e) => openWhatsApp(e, foundCustomer.phone)}
                        >
                          <MessageCircle className="w-4 h-4" />
                          محادثة
                        </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ) : (
            <Card className="border-0 shadow-xl text-center">
              <CardContent className="p-6">
                <div className="w-16 h-16 rounded-2xl bg-muted mx-auto mb-4 flex items-center justify-center">
                  <Search className="w-7 h-7 text-muted-foreground" />
                </div>
                <p className="font-medium mb-2">{ar.noCustomerFound}</p>
                <p className="text-sm text-muted-foreground mb-4">هل تريد إضافة هذا الرقم؟</p>
                <Button onClick={() => setShowAddDialog(true)} className="w-full gap-2">
                  <UserPlus className="w-5 h-5" />
                  {ar.addCustomer}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* All Customers */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">
            {ar.allCustomers} ({filteredCustomers.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            {statusFilter === 'all' 
             ? `صفحة ${pagination.page} من ${pagination.totalPages}`
             : `تم العثور على ${filteredCustomers.length} عميل`
            }
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {filteredCustomers.map((customer, index) => {
             const isChurned = checkIsChurned(customer);
             
             return (
            <Card
              key={customer.id}
              className={`border-0 shadow-md hover:shadow-xl transition-all group animate-fade-in ${isChurned ? 'border-r-4 border-r-orange-500' : ''}`}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <CardContent className="p-4">
                <Link to={`/customers/${customer.id}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center relative">
                        <Phone className="w-4 h-4 text-accent" />
                        {isChurned && (
                           <span className="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full animate-pulse border-2 border-white" title="Customer Retention Risk" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                            <p className="font-bold">{customer.name || customer.phone}</p>
                            {isChurned && (
                                <span className="bg-orange-100 text-orange-700 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                                    منقطع
                                </span>
                            )}
                        </div>
                        {customer.name && (
                          <p className="text-xs text-muted-foreground" dir="ltr">
                            {customer.phone}
                          </p>
                        )}
                        {customer.dateOfBirth && (
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(customer.dateOfBirth), 'yyyy/MM/dd')}
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronLeft className="w-5 h-5 text-muted-foreground" />
                  </div>
                </Link>
                <div className="flex justify-between text-sm text-muted-foreground mb-3">
                  <span>
                    {customer.visitCount} {ar.visits}
                  </span>
                  <span>{formatCurrency(customer.totalSpent)}</span>
                </div>
                <div className="flex gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-2 text-green-600 border-green-200 hover:bg-green-50 hover:text-green-700 hover:border-green-300"
                    onClick={(e) => openWhatsApp(e, customer.phone)}
                  >
                    <MessageCircle className="w-4 h-4" />
                    محادثة
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-2"
                    onClick={(e) => {
                      e.preventDefault();
                      openEditDialog(customer);
                    }}
                  >
                    <Edit className="w-4 h-4" />
                    تعديل
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="px-3"
                    onClick={(e) => openDeleteDialog(customer, e)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )})}
        </div>

        {customers.length === 0 && (
          <Card className="border-0 shadow-lg">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Phone className="w-12 h-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">لا يوجد عملاء</p>
            </CardContent>
          </Card>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => handlePageChange(Math.max(1, pagination.page - 1))}
                  className={pagination.page === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                />
              </PaginationItem>

              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter((page) => {
                  // Show first page, last page, current page, and pages around current
                  return (
                    page === 1 ||
                    page === pagination.totalPages ||
                    Math.abs(page - pagination.page) <= 1
                  );
                })
                .map((page, index, array) => {
                  // Add ellipsis if there's a gap
                  const prevPage = array[index - 1];
                  const showEllipsis = prevPage && page - prevPage > 1;

                  return (
                    <React.Fragment key={page}>
                      {showEllipsis && (
                        <PaginationItem>
                          <span className="px-4">...</span>
                        </PaginationItem>
                      )}
                      <PaginationItem>
                        <PaginationLink
                          onClick={() => handlePageChange(page)}
                          isActive={page === pagination.page}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    </React.Fragment>
                  );
                })}

              <PaginationItem>
                <PaginationNext
                  onClick={() => handlePageChange(Math.min(pagination.totalPages, pagination.page + 1))}
                  className={
                    pagination.page === pagination.totalPages
                      ? 'pointer-events-none opacity-50'
                      : 'cursor-pointer'
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </div>

      {/* Add Customer Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>إضافة عميل جديد</DialogTitle>
            <DialogDescription>أدخل معلومات العميل الجديد</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone">رقم الهاتف *</Label>
              <div className="relative">
                <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="phone"
                  type="tel"
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="pr-10"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">الاسم</Label>
              <div className="relative">
                <User className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="name"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  placeholder="اسم العميل"
                  className="pr-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <div className="relative">
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={newCustomer.email}
                  onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                  placeholder="example@email.com"
                  className="pr-10"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">تاريخ الميلاد</Label>
              <div className="relative">
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={newCustomer.dateOfBirth}
                  onChange={(e) => setNewCustomer({ ...newCustomer, dateOfBirth: e.target.value })}
                  className="text-right"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">ملاحظات</Label>
              <div className="relative">
                <FileText className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
                <Textarea
                  id="notes"
                  value={newCustomer.notes}
                  onChange={(e) => setNewCustomer({ ...newCustomer, notes: e.target.value })}
                  placeholder="أي ملاحظات إضافية..."
                  className="pr-10 min-h-[80px]"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowAddDialog(false)} disabled={isAdding}>
              إلغاء
            </Button>
            <Button onClick={handleAddCustomer} disabled={isAdding} className="gap-2">
              {isAdding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              إضافة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>إعدادات العملاء</DialogTitle>
            <DialogDescription>تكوين إشعارات وتنبيهات العملاء</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reminder-days">تذكير بأعياد الميلاد قبل (عدد الأيام)</Label>
              <div className="flex gap-4 items-center">
                <Input
                  id="reminder-days"
                  type="number"
                  min="0"
                  max="365"
                  value={birthdayReminderDays}
                  onChange={(e) => setBirthdayReminderDays(parseInt(e.target.value) || 0)}
                  className="w-24 text-center"
                />
                <span className="text-sm text-muted-foreground">أيام</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                سيتم ظهور إشعار بأعياد ميلاد العملاء القادمة خلال هذه الفترة في صفحة الفواتير
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSettingsDialog(false)} disabled={isSavingSettings}>
              إلغاء
            </Button>
            <Button onClick={handleSaveSettings} disabled={isSavingSettings}>
              {isSavingSettings ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              حفظ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Customer Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تعديل بيانات العميل</DialogTitle>
            <DialogDescription>تحديث معلومات العميل</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-phone">رقم الهاتف *</Label>
              <div className="relative">
                <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="edit-phone"
                  type="tel"
                  value={editData.phone}
                  onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="pr-10"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-name">الاسم</Label>
              <div className="relative">
                <User className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="edit-name"
                  value={editData.name}
                  onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                  placeholder="اسم العميل"
                  className="pr-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">البريد الإلكتروني</Label>
              <div className="relative">
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="edit-email"
                  type="email"
                  value={editData.email}
                  onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                  placeholder="example@email.com"
                  className="pr-10"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-dateOfBirth">تاريخ الميلاد</Label>
              <div className="relative">
                <Input
                  id="edit-dateOfBirth"
                  type="date"
                  value={editData.dateOfBirth}
                  onChange={(e) => setEditData({ ...editData, dateOfBirth: e.target.value })}
                  className="text-right"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-notes">ملاحظات</Label>
              <div className="relative">
                <FileText className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
                <Textarea
                  id="edit-notes"
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                  placeholder="أي ملاحظات إضافية..."
                  className="pr-10 min-h-[80px]"
                />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowEditDialog(false)} disabled={isUpdating}>
              إلغاء
            </Button>
            <Button onClick={handleUpdateCustomer} disabled={isUpdating} className="gap-2">
              {isUpdating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Edit className="w-4 h-4" />}
              تحديث
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تأكيد الحذف</DialogTitle>
            <DialogDescription>
              هل أنت متأكد من حذف العميل &quot;{deletingCustomer?.name || deletingCustomer?.phone}&quot;؟
            </DialogDescription>
          </DialogHeader>
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
            <p className="text-sm text-destructive">
              سيتم حذف العميل بشكل نهائي ولن تتمكن من استعادته
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={isDeleting}>
              إلغاء
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteCustomer}
              disabled={isDeleting}
              className="gap-2"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              تأكيد الحذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomersPage;
