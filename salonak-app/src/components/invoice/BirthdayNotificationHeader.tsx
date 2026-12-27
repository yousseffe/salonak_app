import React from 'react';
import { Gift, Calendar, Phone } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { customerApi, settingsApi } from '@/lib/ipc-api';
import { format } from 'date-fns';
import { ar } from '@/lib/translations';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

const BirthdayNotificationHeader = () => {
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  const reminderDays = settings?.birthdayReminderDays ?? 7;

  const { data: customers = [] } = useQuery({
    queryKey: ['upcomingBirthdays', reminderDays],
    queryFn: () => customerApi.getUpcomingBirthdays(reminderDays),
    enabled: true,
  });

  const count = customers.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          size="icon" 
          className="relative w-12 h-12 rounded-2xl border-dashed border-pink-500/20 hover:border-pink-500 hover:bg-pink-500/5 transition-all"
        >
          <Gift className="w-5 h-5 text-pink-500" />
          {count > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-[10px] font-bold text-white ring-2 ring-background animate-in zoom-in">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 mr-4 mt-2 border-pink-500/20 shadow-2xl rounded-2xl overflow-hidden" align="end">
        <div className="p-4 border-b border-border bg-muted/30">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-foreground flex items-center gap-2">
              <Gift className="w-4 h-4 text-pink-500" />
              أعياد ميلاد قريبة
            </h3>
            {count > 0 && (
              <Badge variant="secondary" className="bg-pink-100 text-pink-700 hover:bg-pink-200 rounded-lg px-2 py-0.5 text-[10px]">
                {count} عميل
              </Badge>
            )}
          </div>
        </div>
        
        <ScrollArea className="h-full max-h-[350px]">
          {count === 0 ? (
            <div className="p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-3">
                <Gift className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground font-medium">لا يوجد أعياد ميلاد قريبة</p>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {customers.map((customer) => (
                <div 
                  key={customer._id}
                  className="flex flex-col gap-1 p-3 rounded-xl hover:bg-muted/50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-pink-500/10 flex items-center justify-center shrink-0">
                        <Calendar className="w-5 h-5 text-pink-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">{customer.name || customer.phone}</p>
                        <p className="text-xs font-medium text-pink-600">
                           يوم {format(new Date(customer.dateOfBirth), 'dd/MM')}
                        </p>
                      </div>
                      <div className="text-right">
                        <a href={`https://wa.me/${customer.phone.replace(/[^0-9]/g, '').startsWith('0') ? '2' + customer.phone.replace(/[^0-9]/g, '') : '20' + customer.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer">
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600 bg-green-50 hover:bg-green-100">
                             <Phone className="w-4 h-4" />
                          </Button>
                        </a>
                      </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};

export default BirthdayNotificationHeader;
