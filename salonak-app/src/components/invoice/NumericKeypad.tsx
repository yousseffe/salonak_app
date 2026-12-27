import React from 'react';
import { Delete, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ar } from '@/lib/translations';
import { cn } from '@/lib/utils';

interface NumericKeypadProps {
  value: string;
  onChange: (value: string) => void;
  onConfirm: () => void;
}

const NumericKeypad = ({ value, onChange, onConfirm }: NumericKeypadProps) => {
  const handleKeyPress = (key: string) => {
    if (key === 'C') {
      onChange('');
    } else if (key === 'back') {
      onChange(value.slice(0, -1));
    } else if (key === '.') {
      if (!value.includes('.')) {
        onChange(value + key);
      }
    } else {
      onChange(value + key);
    }
  };

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '.'];

  return (
    <Card className="bg-gradient-to-br from-primary to-primary/90 border-0 shadow-xl overflow-hidden">
      <CardContent className="p-4 space-y-4">
        {/* Display */}
        <div className="bg-primary-foreground/10 backdrop-blur rounded-xl p-4">
          <p className="text-xs text-primary-foreground/60 mb-1">{ar.customAmount}</p>
          <p className="text-4xl font-bold text-primary-foreground text-left tracking-wide" dir="ltr">
            {value || '0'} <span className="text-lg opacity-60">{ar.currencySymbol}</span>
          </p>
        </div>

        {/* Keys */}
        <div className="grid grid-cols-3 gap-2">
          {keys.map((key, index) => (
            <Button
              key={key}
              variant="secondary"
              onClick={() => handleKeyPress(key)}
              className={cn(
                "h-14 text-xl font-semibold transition-all duration-150",
                "bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground border-0",
                "active:scale-95 animate-fade-in",
                key === 'C' && "text-destructive"
              )}
              style={{ animationDelay: `${index * 30}ms` }}
            >
              {key}
            </Button>
          ))}
        </div>

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={() => handleKeyPress('back')}
            className="h-14 bg-primary-foreground/10 hover:bg-primary-foreground/20 text-primary-foreground border-0 active:scale-95 transition-all"
          >
            <Delete className="w-6 h-6" />
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!value || parseFloat(value) <= 0}
            className="h-14 bg-gradient-to-l from-accent to-accent/80 hover:from-accent hover:to-accent/90 text-accent-foreground font-bold text-lg shadow-lg shadow-accent/30 active:scale-95 transition-all disabled:opacity-50"
          >
            <Plus className="w-5 h-5 ml-1" />
            إضافة
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default NumericKeypad;
