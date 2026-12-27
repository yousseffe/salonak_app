import React, { useState, useEffect } from 'react';
import { useAccounts } from '@/contexts/AccountsContext';
import { PaymentSplit } from '@/types/account';
import { accountTypeConfig } from '@/lib/accountConfig';
import MultiPaymentSelector from './MultiPaymentSelector';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Wallet, Banknote, Smartphone, CreditCard, ArrowLeftRight, Landmark, HelpCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/translations';
import { cn } from '@/lib/utils';

interface PaymentMethodSelectorProps {
  totalAmount: number;
  onConfirm: (payment: PaymentSplit[]) => void;
  onCancel: () => void;
  open: boolean;
}

const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  totalAmount,
  onConfirm,
  onCancel,
  open,
}) => {
  const { getActiveAccounts } = useAccounts();
  const activeAccounts = getActiveAccounts();

  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [showSplitPayment, setShowSplitPayment] = useState(false);
  const [splits, setSplits] = useState<PaymentSplit[]>([]);
  const [isSplitValid, setIsSplitValid] = useState(false);

  // Set default account when modal opens
  useEffect(() => {
    if (open && activeAccounts.length > 0 && !selectedAccountId) {
      // Prefer 'cash' type account as default if exists, otherwise first one
      const defaultAccount = activeAccounts.find(acc => acc.type === 'cash') || activeAccounts[0];
      setSelectedAccountId(defaultAccount.id);
    }
  }, [open, activeAccounts, selectedAccountId]);

  const handleAccountSelect = (accountId: string) => {
    setSelectedAccountId(accountId);
    setShowSplitPayment(false);
  };

  const handleConfirm = () => {
    if (showSplitPayment) {
      if (isSplitValid) {
        onConfirm(splits);
      }
      return;
    }

    if (selectedAccountId) {
      onConfirm([{ accountId: selectedAccountId, amount: totalAmount }]);
    } else {
      console.error('No suitable account selected for payment');
    }
  };

  const handleSplitPaymentChange = (newSplits: PaymentSplit[], isValid: boolean) => {
    setSplits(newSplits);
    setIsSplitValid(isValid);
  };

  const getAccountIcon = (type: string) => {
    switch (type) {
      case 'cash': return Banknote;
      case 'instapay': return Smartphone;
      case 'vodafone_cash': return CreditCard;
      case 'bank': return Landmark;
      default: return HelpCircle;
    }
  };
  
  const getAccountStyle = (type: string) => {
    switch (type) {
      case 'cash': return { color: 'from-green-500 to-green-600', bgColor: 'bg-green-50', borderColor: 'border-green-200', textColor: 'text-green-700' };
      case 'instapay': return { color: 'from-blue-500 to-blue-600', bgColor: 'bg-blue-50', borderColor: 'border-blue-200', textColor: 'text-blue-700' };
      case 'vodafone_cash': return { color: 'from-red-500 to-red-600', bgColor: 'bg-red-50', borderColor: 'border-red-200', textColor: 'text-red-700' };
      case 'bank': return { color: 'from-orange-500 to-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200', textColor: 'text-orange-700' };
      default: return { color: 'from-gray-500 to-gray-600', bgColor: 'bg-gray-50', borderColor: 'border-gray-200', textColor: 'text-gray-700' };
    }
  };

  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent className="sm:max-w-[700px] rounded-[2rem] border-0 shadow-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent to-accent/70 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-accent-foreground" />
            </div>
            اختر طريقة الدفع
          </DialogTitle>
          <DialogDescription className="font-medium text-base">
            المبلغ الكلي: <span className="font-black text-xl text-foreground">{formatCurrency(totalAmount)}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-6">
          {/* Dynamic Account Selection Grid */}
          {!showSplitPayment && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {activeAccounts.length > 0 ? (
                activeAccounts.map((account) => {
                  const Icon = getAccountIcon(account.type);
                  const style = getAccountStyle(account.type);
                  const isSelected = selectedAccountId === account.id;

                  return (
                    <Card
                      key={account.id}
                      className={cn(
                        'cursor-pointer transition-all duration-300 hover:scale-105 border-2 relative overflow-hidden',
                        isSelected
                          ? `${style.borderColor} shadow-lg ring-2 ring-offset-2 ring-accent/20`
                          : 'border-transparent hover:border-muted'
                      )}
                      onClick={() => handleAccountSelect(account.id)}
                    >
                      <CardContent className="p-4 flex flex-col items-center gap-3 text-center">
                        <div
                          className={cn(
                            'w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-colors',
                            isSelected
                              ? `bg-gradient-to-br ${style.color} text-white`
                              : style.bgColor
                          )}
                        >
                          <Icon className={cn('w-7 h-7', !isSelected && style.textColor)} />
                        </div>
                        <div>
                          <p className={cn("font-black text-sm", isSelected ? 'text-foreground' : 'text-muted-foreground')}>
                            {account.name}
                          </p>
                          <div className="flex flex-col gap-0.5 mt-1.5">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground/60">{accountTypeConfig[account.type]?.labelAr || account.type}</span>
                            <span className="text-xs font-mono font-medium opacity-80">{formatCurrency(account.balance)}</span>
                          </div>
                        </div>
                        {isSelected && (
                            <div className={`absolute top-0 right-0 w-3 h-3 rounded-bl-lg bg-gradient-to-br ${style.color}`} />
                        )}
                      </CardContent>
                    </Card>
                  );
                })
              ) : (
                <div className="col-span-full py-8 text-center text-muted-foreground bg-muted/20 rounded-2xl border-dashed border-2">
                  <p>لا توجد حسابات نشطة متاحة.</p>
                  <Button variant="link" className="text-accent mt-2">إدارة الحسابات</Button>
                </div>
              )}
            </div>
          )}

          {/* Split Payment Toggle */}
          <div>
            <Button
              type="button"
              variant={showSplitPayment ? 'default' : 'outline'}
              size="lg"
              onClick={() => {
                setShowSplitPayment(!showSplitPayment);
                // Clear single selection when toggling split
                if (!showSplitPayment) setSelectedAccountId('');
              }}
              className={cn(
                'w-full h-16 rounded-2xl gap-3 font-bold text-base transition-all',
                showSplitPayment &&
                  'bg-gradient-to-r from-purple-500 to-purple-600 shadow-lg shadow-purple-500/20'
              )}
            >
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center',
                  showSplitPayment ? 'bg-white/20' : 'bg-purple-50'
                )}
              >
                <ArrowLeftRight
                  className={cn('w-5 h-5', showSplitPayment ? 'text-white' : 'text-purple-600')}
                />
              </div>
              {showSplitPayment ? 'دفع بحساب واحد' : 'دفع مجزأ (عدة حسابات)'}
            </Button>
          </div>

          {/* Split Payment Selector */}
          {showSplitPayment && (
            <div className="animate-fade-in">
              <MultiPaymentSelector
                totalAmount={totalAmount}
                onPaymentChange={handleSplitPaymentChange}
              />
            </div>
          )}
        </div>

        <DialogFooter className="gap-3 sm:flex-col">
          <Button
            onClick={handleConfirm}
            disabled={(showSplitPayment && !isSplitValid) || (!showSplitPayment && !selectedAccountId)}
            className="w-full h-14 rounded-2xl bg-gradient-to-r from-accent to-accent/80 text-lg font-black shadow-lg shadow-accent/20 disabled:opacity-50"
          >
            تأكيد الدفع
          </Button>
          <Button
            variant="ghost"
            onClick={onCancel}
            className="w-full rounded-2xl h-12 text-muted-foreground hover:text-foreground font-bold"
          >
            إلغاء
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentMethodSelector;
