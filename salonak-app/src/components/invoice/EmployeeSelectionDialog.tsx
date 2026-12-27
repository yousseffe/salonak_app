import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Store, User } from 'lucide-react';
import { useEmployees } from '@/contexts/EmployeeContext';

interface EmployeeSelectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (employeeId?: string) => void;
}

const EmployeeSelectionDialog = ({ open, onOpenChange, onSelect }: EmployeeSelectionDialogProps) => {
  const { activeEmployees } = useEmployees();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>من قام بهذه الخدمة؟</DialogTitle>
          <DialogDescription>
            اختر الموظف لإضافته للفاتورة واحتساب العمولة
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4 py-4">
          <Button
            variant="outline"
            className="h-32 flex flex-col gap-3 border-2 border-dashed border-muted hover:border-primary hover:bg-primary/5 transition-all"
            onClick={() => onSelect(undefined)}
          >
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shadow-sm">
              <Store className="w-6 h-6 text-muted-foreground" />
            </div>
            <div className="flex flex-col items-center">
              <span className="font-bold text-lg">المحل</span>
              <span className="text-xs text-muted-foreground">(بدون عمولة)</span>
            </div>
          </Button>

          {activeEmployees.map((emp) => {
             const empId = emp.id || (emp as any)._id || (emp as any).dataValues?.id;
             const empName = emp.name || (emp as any).dataValues?.name;
             return (
            <Button
              key={empId}
              variant="outline"
              className="h-32 flex flex-col gap-3 border-2 hover:border-primary hover:bg-primary/5 relative overflow-hidden transition-all group"
              onClick={() => onSelect(empId)}
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform shadow-sm">
                <User className="w-6 h-6" />
              </div>
              <span className="font-bold text-lg text-center leading-tight">{empName}</span>
            </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default EmployeeSelectionDialog;
