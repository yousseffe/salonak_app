import React, { useState, useEffect } from 'react';
import { useAccounts } from '@/contexts/AccountsContext';
import { PaymentSplit } from '@/types/account';
import { accountTypeConfig } from '@/lib/accountConfig';
import { formatCurrency } from '@/lib/translations';
import { Wallet, Plus, Trash2, AlertCircle, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface MultiPaymentSelectorProps {
  totalAmount: number;
  onPaymentChange: (splits: PaymentSplit[], isValid: boolean) => void;
  disabled?: boolean;
}

const MultiPaymentSelector: React.FC<MultiPaymentSelectorProps> = ({
  totalAmount,
  onPaymentChange,
  disabled = false,
}) => {
  const { getActiveAccounts } = useAccounts();
  const activeAccounts = getActiveAccounts();

  const [splits, setSplits] = useState<PaymentSplit[]>([
    {
      accountId: activeAccounts[0]?.id || '',
      amount: totalAmount,
    },
  ]);

  const [errors, setErrors] = useState<string[]>([]);

  // Calculate totals and validate
  useEffect(() => {
    const total = splits.reduce((sum, split) => sum + split.amount, 0);
    const newErrors: string[] = [];

    // Check if total matches
    if (Math.abs(total - totalAmount) > 0.01) {
      newErrors.push(
        `المجموع (${formatCurrency(total)}) لا يساوي المبلغ المطلوب (${formatCurrency(totalAmount)})`
      );
    }

    // Balance check removed - we are receiving money, not spending from account balance
    /* 
    splits.forEach((split) => {
      const account = activeAccounts.find((acc) => acc.id === split.accountId);
      if (account && account.balance < split.amount) {
        newErrors.push(
          `${account.name}: رصيد غير كافٍ (${formatCurrency(account.balance)})`
        );
      }
    }); 
    */

    // Check for duplicate accounts
    const accountIds = splits.map((s) => s.accountId);
    const duplicates = accountIds.filter(
      (id, index) => accountIds.indexOf(id) !== index
    );
    if (duplicates.length > 0) {
      newErrors.push('لا يمكن استخدام نفس الحساب أكثر من مرة');
    }

    setErrors(newErrors);
    onPaymentChange(splits, newErrors.length === 0 && splits.length > 0);
  }, [splits, totalAmount, activeAccounts, onPaymentChange]);

  const addSplit = () => {
    const remainingAmount = totalAmount - splits.reduce((sum, s) => sum + s.amount, 0);
    const availableAccount = activeAccounts.find(
      (acc) => !splits.some((s) => s.accountId === acc.id)
    );

    if (availableAccount) {
      setSplits([
        ...splits,
        {
          accountId: availableAccount.id,
          amount: Math.max(0, remainingAmount),
        },
      ]);
    }
  };

  const removeSplit = (index: number) => {
    if (splits.length > 1) {
      setSplits(splits.filter((_, i) => i !== index));
    }
  };

  const updateSplit = (index: number, field: keyof PaymentSplit, value: any) => {
    const newSplits = [...splits];
    newSplits[index] = { ...newSplits[index], [field]: value };
    setSplits(newSplits);
  };

  const distributeFairly = () => {
    const perSplit = totalAmount / splits.length;
    setSplits(
      splits.map((split) => ({
        ...split,
        amount: parseFloat(perSplit.toFixed(2)),
      }))
    );
  };

  const currentTotal = splits.reduce((sum, split) => sum + split.amount, 0);
  const remaining = totalAmount - currentTotal;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="w-5 h-5 text-blue-500" />
          <h3 className="font-bold text-sm">طرق الدفع</h3>
        </div>
        <div className="flex items-center gap-2">
          {splits.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={distributeFairly}
              disabled={disabled}
              className="h-8 text-xs rounded-lg"
            >
              توزيع متساوي
            </Button>
          )}
          {splits.length < activeAccounts.length && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addSplit}
              disabled={disabled}
              className="h-8 gap-1.5 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة
            </Button>
          )}
        </div>
      </div>

      {/* Splits */}
      <div className="space-y-3">
        {splits.map((split, index) => {
          const account = activeAccounts.find((acc) => acc.id === split.accountId);
          const config = account ? accountTypeConfig[account.type] : null;

          return (
            <Card key={index} className="border-0 bg-muted/30">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  {/* Account Selector */}
                  <div className="flex-1">
                    <Select
                      value={split.accountId}
                      onValueChange={(value) => updateSplit(index, 'accountId', value)}
                      disabled={disabled}
                    >
                      <SelectTrigger className="h-11 rounded-xl">
                        <SelectValue>
                          {account && config && (
                            <div className="flex items-center gap-2">
                              <span>{account.icon || config.icon}</span>
                              <span className="font-bold">{account.name}</span>
                              <Badge variant="secondary" className="text-[10px]">
                                {formatCurrency(account.balance)}
                              </Badge>
                            </div>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeAccounts.map((acc) => {
                          const accConfig = accountTypeConfig[acc.type];
                          const isUsed = splits.some(
                            (s, i) => s.accountId === acc.id && i !== index
                          );
                          
                          return (
                            <SelectItem
                              key={acc.id}
                              value={acc.id}
                              disabled={isUsed}
                            >
                              <div className="flex items-center gap-2">
                                <span>{acc.icon || accConfig.icon}</span>
                                <span>{acc.name}</span>
                                <span className="text-xs text-muted-foreground">
                                  ({formatCurrency(acc.balance)})
                                </span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Amount Input */}
                  <div className="w-32">
                    <Input
                      type="number"
                      value={split.amount || ''}
                      onChange={(e) =>
                        updateSplit(index, 'amount', parseFloat(e.target.value) || 0)
                      }
                      disabled={disabled}
                      className="h-11 rounded-xl text-center font-bold"
                      dir="ltr"
                      step="0.01"
                      min="0"
                    />
                  </div>

                  {/* Remove Button */}
                  {splits.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeSplit(index)}
                      disabled={disabled}
                      className="h-11 w-11 rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>

                {/* Balance Warning removed - receiving context */}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Summary */}
      <Card className={`border-2 ${errors.length === 0 ? 'border-green-200 bg-green-50' : 'border-rose-200 bg-rose-50'}`}>
        <CardContent className="p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">المبلغ المطلوب:</span>
              <span className="font-bold">{formatCurrency(totalAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">المجموع الحالي:</span>
              <span className={`font-bold ${Math.abs(remaining) > 0.01 ? 'text-rose-500' : 'text-green-500'}`}>
                {formatCurrency(currentTotal)}
              </span>
            </div>
            {Math.abs(remaining) > 0.01 && (
              <div className="flex items-center justify-between text-sm pt-2 border-t">
                <span className="text-muted-foreground">
                  {remaining > 0 ? 'المتبقي:' : 'الزيادة:'}
                </span>
                <span className="font-black text-rose-500">
                  {formatCurrency(Math.abs(remaining))}
                </span>
              </div>
            )}
          </div>

          {/* Validation Messages */}
          {errors.length > 0 ? (
            <Alert className="mt-3 border-rose-200 bg-rose-100">
              <AlertCircle className="h-4 w-4 text-rose-500" />
              <AlertDescription className="text-xs text-rose-600">
                <ul className="list-disc list-inside space-y-1">
                  {errors.map((error, i) => (
                    <li key={i}>{error}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex items-center gap-2 mt-3 text-green-600">
              <Check className="w-4 h-4" />
              <span className="text-xs font-bold">الدفع صالح!</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default MultiPaymentSelector;
