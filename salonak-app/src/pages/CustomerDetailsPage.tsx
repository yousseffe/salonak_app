import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useCustomers } from '@/contexts/CustomersContext';
import { useInvoice } from '@/contexts/InvoiceContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Phone, Calendar, TrendingUp, Receipt } from 'lucide-react';
import { ar, formatCurrency } from '@/lib/translations';

const CustomerDetailsPage = () => {
  const { id } = useParams<{ id: string }>();
  const { customers } = useCustomers();
  const { getCustomerInvoices, invoices, isLoading } = useInvoice();
  
  const customer = customers.find(c => c.id === id);

  // Get customer invoices - filter by customerId
  const customerInvoices = customer ? getCustomerInvoices(customer.id) : [];
  
  // Debug: Log invoice data
  useEffect(() => {
    if (!customer) return;
    console.log('Customer ID:', customer.id);
    console.log('All invoices:', invoices);
    console.log('Customer invoices:', customerInvoices);
    console.log('Invoices with customerId:', invoices.filter(inv => inv.customerId));
  }, [customer, invoices, customerInvoices]);

  if (!customer) {
    return (
      <div className="p-6">
        <Link to="/customers">
          <Button variant="ghost" className="mb-4">
            <ArrowRight className="ml-2 h-4 w-4" />
            {ar.backToCustomers}
          </Button>
        </Link>
        <Card className="text-center py-12">
          <CardContent>
            <p className="text-muted-foreground">{ar.customerNotFound}</p>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Group invoices by date
  const groupedInvoices = customerInvoices.reduce((acc, invoice) => {
    const date = new Date(invoice.createdAt);
    const dateKey = date.toLocaleDateString('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(invoice);
    return acc;
  }, {} as Record<string, typeof customerInvoices>);

  // Sort dates descending
  const sortedDates = Object.keys(groupedInvoices).sort((a, b) => {
    const dateA = groupedInvoices[a][0]?.createdAt;
    const dateB = groupedInvoices[b][0]?.createdAt;
    return new Date(dateB).getTime() - new Date(dateA).getTime();
  });

  return (
    <div className="p-6">
      <Link to="/customers">
        <Button variant="ghost" className="mb-4">
          <ArrowRight className="ml-2 h-4 w-4" />
          {ar.backToCustomers}
        </Button>
      </Link>

      {/* Customer Info */}
      <Card className="mb-6 border-0 shadow-md">
        <CardContent className="pt-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center">
              <Phone className="w-8 h-8 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{customer.name || customer.phone}</h1>
              {customer.name && <p className="text-muted-foreground" dir="ltr">{customer.phone}</p>}
              <p className="text-muted-foreground">{ar.customerSince} {new Date(customer.lastVisit).getFullYear()}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-secondary/50 rounded-xl p-4 text-center">
              <TrendingUp className="w-6 h-6 mx-auto mb-2 text-accent" />
              <p className="text-2xl font-bold text-foreground">{customer.visitCount}</p>
              <p className="text-sm text-muted-foreground">{ar.totalVisits}</p>
            </div>
            <div className="bg-secondary/50 rounded-xl p-4 text-center">
              <span className="text-accent font-bold text-2xl block mb-2">{ar.currencySymbol}</span>
              <p className="text-2xl font-bold text-foreground">{customer.totalSpent}</p>
              <p className="text-sm text-muted-foreground">{ar.totalSpent}</p>
            </div>
            <div className="bg-secondary/50 rounded-xl p-4 text-center">
              <Calendar className="w-6 h-6 mx-auto mb-2 text-primary" />
              <p className="text-lg font-bold text-foreground">
                {new Date(customer.lastVisit).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}
              </p>
              <p className="text-sm text-muted-foreground">{ar.lastVisit}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoice History */}
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            {ar.invoiceHistory}
            <Badge variant="secondary" className="mr-auto">
              {customerInvoices.length} {customerInvoices.length === 1 ? 'فاتورة' : 'فواتير'}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <p className="text-muted-foreground mt-4">جاري تحميل الفواتير...</p>
            </div>
          ) : sortedDates.length === 0 ? (
            <div className="text-center py-8">
              <Receipt className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">{ar.noInvoicesYet}</p>
              <p className="text-sm text-muted-foreground/70 mt-2">
                لا توجد فواتير مسجلة لهذا العميل
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {sortedDates.map(date => (
                <div key={date}>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    {date}
                  </h3>
                  <div className="space-y-3">
                    {groupedInvoices[date].map(invoice => (
                      <Link 
                        key={invoice.id}
                        to={`/invoice/${invoice.id}`}
                        className="block"
                      >
                        <div 
                          className="bg-secondary/30 rounded-xl p-4 flex items-center justify-between transition-all duration-200 hover:bg-secondary/50 hover:shadow-md hover:scale-[1.02] cursor-pointer group"
                        >
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-foreground group-hover:text-accent transition-colors">
                                {new Date(invoice.createdAt).toLocaleTimeString('ar-EG', { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </span>
                              {invoice.discount && (
                                <Badge variant="secondary" className="text-xs">
                                  {invoice.discount.type === 'percentage' 
                                    ? `${invoice.discount.value}% ${ar.off}` 
                                    : `${invoice.discount.value} ${ar.currencySymbol} ${ar.off}`}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {invoice.items.map(i => i.name).join('، ')}
                            </p>
                          </div>
                          <span className="text-lg font-bold text-accent group-hover:scale-110 transition-transform">
                            {formatCurrency(invoice.total)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CustomerDetailsPage;
