import { toLocalDateString } from '@/lib/localDate';
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useForm, FormProvider } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { useCustomers, Customer } from "@/contexts/CustomersContext";
import { useInvoice } from "@/contexts/InvoiceContext";

import { X, UserPlus, Check, Search, Loader2 } from "lucide-react";
import { ar } from "@/lib/translations";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Form, FormField, FormItem, FormControl, FormMessage } from "@/components/ui/form";

/* -------------------------------------------------------------------------- */
/*                                   Schema                                   */
/* -------------------------------------------------------------------------- */

const customerFormSchema = z.object({
  phone: z.string().optional().or(z.literal("")),
  name: z.string().max(100).optional().or(z.literal("")),
  dateOfBirth: z.string().optional().or(z.literal("")),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

/* -------------------------------------------------------------------------- */
/*                                Utils / Hooks                               */
/* -------------------------------------------------------------------------- */

function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = React.useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/* -------------------------------------------------------------------------- */
/*                              UI Sub Components                             */
/* -------------------------------------------------------------------------- */

const CustomerFoundCard = React.memo(({ customer }: { customer: Customer }) => (
  <div className="flex items-center gap-3 p-4 bg-gradient-to-l from-accent/10 to-transparent border border-accent/30 rounded-xl animate-in fade-in slide-in-from-top-2">
    <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center">
      <Check className="w-6 h-6 text-accent-foreground" />
    </div>

    <div className="flex-1 min-w-0">
      <p className="font-semibold truncate">{customer.name || customer.phone}</p>

      <div className="text-sm text-muted-foreground flex gap-2">
        <span>
          {customer.visitCount || 0} {ar.visits}
        </span>
        <span>•</span>
        <span>
          {(customer.totalSpent || 0).toFixed(2)} {ar.currencySymbol}
        </span>
      </div>
    </div>

    <Badge className="bg-accent text-accent-foreground">{ar.customerFound}</Badge>
  </div>
));

CustomerFoundCard.displayName = "CustomerFoundCard";

/* -------------------------------------------------------------------------- */
/*                             Main Component                                 */
/* -------------------------------------------------------------------------- */

const CustomerSelector = () => {
  const { searchCustomers } = useCustomers();
  const { setCustomer, currentInvoice, invoiceClearSignal } = useInvoice();

  const [inputValue, setInputValue] = useState("");
  const [foundCustomer, setFoundCustomer] = useState<Customer | null>(null);

  const [results, setResults] = useState<Customer[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // For portal dropdown positioning
  const inputWrapperRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});

  const methods = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { phone: "", name: "", dateOfBirth: "" },
    mode: "onChange",
  });

  const { control, reset, setValue, watch } = methods;

  const name = watch("name");
  const dateOfBirth = watch("dateOfBirth");

  const debouncedQuery = useDebounce(inputValue, 300);
  const debouncedName = useDebounce(name, 300);
  const debouncedDateOfBirth = useDebounce(dateOfBirth, 300);

  const lastSelectedIdRef = useRef<string | null>(null);

  /* ------------------------------ Helpers ---------------------------------- */

  const clearSelection = useCallback(() => {
    setFoundCustomer(null);
    lastSelectedIdRef.current = null;
    setCustomer(undefined, undefined, undefined, undefined);
  }, [setCustomer]);

  const clearAll = useCallback(() => {
    reset({ phone: "", name: "", dateOfBirth: "" });
    setInputValue("");
    setResults([]);
    setOpen(false);
    setLoading(false);
    clearSelection();
  }, [reset, clearSelection]);

  const selectCustomer = useCallback(
    (customer: Customer) => {
      setFoundCustomer(customer);
      lastSelectedIdRef.current = customer.id;

      // fill form values
      setValue("phone", customer.phone || "");
      setValue("name", customer.name || "");
      setValue(
        "dateOfBirth",
        customer.dateOfBirth ? toLocalDateString(customer.dateOfBirth) : ""
      );

      // show selected label in input
      setInputValue(customer.name || customer.phone || "");

      // update invoice context
      setCustomer(
        customer.id,
        customer.name,
        customer.phone,
        customer.dateOfBirth ? new Date(customer.dateOfBirth) : undefined
      );

      // close dropdown immediately
      setOpen(false);
      setResults([]);
    },
    [setCustomer, setValue]
  );

  // Recalculate dropdown position whenever it opens
  useEffect(() => {
    if (open && inputWrapperRef.current) {
      const rect = inputWrapperRef.current.getBoundingClientRect();
      setDropdownStyle({
        position: "fixed",
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        zIndex: 99999,
      });
    }
  }, [open]);

  /* ------------------------------ Sync with Context ------------------------ */

  // Sync Form with Invoice Context (e.g. when loading draft)
  const prevContextId = useRef<string | undefined>(currentInvoice.customerId);
  const prevContextPhone = useRef<string | undefined>(currentInvoice.customerPhone);

  useEffect(() => {
    const { customerId, customerName, customerPhone, customerDateOfBirth } = currentInvoice;

    // Check if context changed externally (e.g. draft loaded)
    const hasChanged = customerId !== prevContextId.current || customerPhone !== prevContextPhone.current;

    if (hasChanged) {
      prevContextId.current = customerId;
      prevContextPhone.current = customerPhone;

      if (customerId || customerPhone) {
        // 1. Update Form
        const dob = customerDateOfBirth ? toLocalDateString(customerDateOfBirth) : "";
        reset({
          phone: customerPhone || "",
          name: customerName || "",
          dateOfBirth: dob,
        });

        // 2. Update Input Display
        setInputValue(customerName || customerPhone || "");

        // 3. Only set foundCustomer if selection came EXTERNALLY (e.g. draft loaded)
        //    If lastSelectedIdRef already matches → selection came from inside this component
        //    (user picked from dropdown), so we keep the real customer object with correct
        //    visitCount / totalSpent — don't override with a placeholder!
        if (customerId && lastSelectedIdRef.current !== customerId) {
          setFoundCustomer({
            id: customerId,
            name: customerName || "",
            phone: customerPhone || "",
            dateOfBirth: customerDateOfBirth,
            visitCount: 0, // placeholder — only used for externally-loaded drafts
            totalSpent: 0,
            isActive: true,
            createdAt: new Date(),
          } as Customer);
          lastSelectedIdRef.current = customerId;
        }
        // else: customer was selected from dropdown → foundCustomer already has real data, keep it
      } else {
        // Context cleared externally
        if (!inputValue) clearAll();
      }
    }
  }, [currentInvoice, reset, clearAll, inputValue]);

  /* ------------------------------ Input Logic ------------------------------ */
  // RULE: if user types after selection => clear selection and search again
  const handleChange = useCallback(
    (val: string) => {
      setInputValue(val);

      // if there was a selected customer, typing means "start over"
      if (foundCustomer) {
        clearSelection();
      }

      if (!val.trim()) {
        clearAll();
      }
    },
    [foundCustomer, clearSelection, clearAll]
  );

  /* ------------------------------ Search Effect ---------------------------- */

  useEffect(() => {
    let cancelled = false;

    // fix: check inputValue immediately to prevent "ghost" search when clearing
    // (debouncedQuery might still have value while inputValue is empty)
    if (!inputValue.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }

    const q = debouncedQuery.trim();
    if (!q) return;

    // if customer selected, we don't search (but typing clears selection anyway)
    if (foundCustomer) return;

    const run = async () => {
      setLoading(true);
      try {
        const res = await searchCustomers(q);
        if (cancelled) return;

        setResults(res || []);
        setOpen((res || []).length > 0);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, foundCustomer, searchCustomers, inputValue]);

  /* --------------------------- Invoice Clear Signal ------------------------ */

  const prevSignal = useRef(invoiceClearSignal);

  useEffect(() => {
    if (invoiceClearSignal > prevSignal.current) {
      prevSignal.current = invoiceClearSignal;
      clearAll();
    }
  }, [invoiceClearSignal, clearAll]);

  /* --------------------------- New Customer Sync --------------------------- */

  // Only show new customer form if the number is complete AND no search results exist
  // (i.e. the customer is truly not in the system, not just "not selected yet")
  const showNewCustomerForm =
    !foundCustomer &&
    /^\d+$/.test(inputValue) &&
    inputValue.length >= 10 &&
    !open &&
    results.length === 0 &&
    !loading;

  useEffect(() => {
    if (showNewCustomerForm) {
      setCustomer(
        undefined,
        debouncedName || undefined,
        inputValue, // Use the input value as phone
        debouncedDateOfBirth ? new Date(debouncedDateOfBirth) : undefined
      );
    }
  }, [showNewCustomerForm, debouncedName, inputValue, debouncedDateOfBirth, setCustomer]);

  /* -------------------------------- UI ------------------------------------- */

  return (
    <FormProvider {...methods}>
      <Form {...methods}>
        <form className="space-y-4">
          {/* Search Input */}
          <div ref={inputWrapperRef} className="relative">
            <div className="relative">
              {loading ? (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-primary animate-spin" />
              ) : (
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              )}

              <Input
                value={inputValue}
                onChange={(e) => handleChange(e.target.value)}
                placeholder={ar.searchCustomer || "Search Name or Phone"}
                className="h-12 pr-10 pl-10"
                dir="auto"
                autoComplete="off"
              />

              {inputValue && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    clearAll();
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Dropdown rendered via Portal so it's never clipped by parent overflow */}
            {open && results.length > 0 && !foundCustomer &&
              createPortal(
                <div
                  style={dropdownStyle}
                  className="bg-popover text-popover-foreground rounded-md border shadow-xl animate-in fade-in zoom-in-95 overflow-hidden"
                >
                  <div
                    style={{ maxHeight: "240px", overflowY: "auto" }}
                  >
                    {results.map((customer) => (
                      <div
                        key={customer.id}
                        onMouseDown={(e) => {
                          // use onMouseDown to fire before onBlur of input
                          e.preventDefault();
                          selectCustomer(customer);
                        }}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-accent/20 transition-colors border-b last:border-b-0"
                      >
                        <Check
                          className={
                            currentInvoice.customerId === customer.id
                              ? "w-4 h-4 opacity-100 text-primary flex-shrink-0"
                              : "w-4 h-4 opacity-0 flex-shrink-0"
                          }
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium truncate">{customer.name}</span>
                          <span className="text-xs text-muted-foreground">{customer.phone}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>,
                document.body
              )
            }
          </div>

          {/* Hidden fields (optional) */}
          <div className="hidden">
            <FormField
              control={control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>

          {/* Found customer */}
          {foundCustomer && <CustomerFoundCard customer={foundCustomer} />}

          {/* New customer form (simple rule: if typing digits >= 10 and not selected) */}
          {showNewCustomerForm && (
            <div className="space-y-3 p-4 rounded-xl border border-accent/20 bg-gradient-to-l from-accent/5 to-transparent animate-in slide-in-from-top-2">
              <div className="flex items-center gap-2 text-sm text-accent font-medium">
                <UserPlus className="w-4 h-4" />
                {ar.newCustomer}
              </div>

              <FormField
                control={control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input {...field} placeholder={ar.enterCustomerName} className="h-11 bg-background/50" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={control}
                name="dateOfBirth"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input {...field} type="date" className="h-11 bg-background/50 text-right" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <p className="text-xs text-muted-foreground">سيتم حفظ العميل تلقائياً عند إتمام الفاتورة</p>
            </div>
          )}
        </form>
      </Form>
    </FormProvider>
  );
};

export default React.memo(CustomerSelector);
