import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";

// Contexts
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { InvoiceProvider } from "@/contexts/InvoiceContext";
import { CustomersProvider } from "@/contexts/CustomersContext";
import { ProductsProvider } from "@/contexts/ProductsContext";
import { ExpensesProvider } from "@/contexts/ExpensesContext";
import { AccountsProvider } from "@/contexts/AccountsContext";
import { EmployeeProvider } from "@/contexts/EmployeeContext";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";

// Layout
import Layout from "@/components/Layout";

// Pages
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import DashboardPage from "@/pages/DashboardPage";
import InvoicePage from "@/pages/InvoicePage";
import InvoicesListPage from "@/pages/InvoicesListPage";
import InvoiceDetailsPage from "@/pages/InvoiceDetailsPage";
import CustomersPage from "@/pages/CustomersPage";
import CustomerDetailsPage from "@/pages/CustomerDetailsPage";
import ProductsPage from "@/pages/ProductsPage";
import ExpensesPage from "@/pages/ExpensesPage";
import DailyRegisterPage from "@/pages/DailyRegisterPage";
import ExpenseExportPage from "@/pages/ExpenseExportPage";
import ServicesPage from "@/pages/ServicesPage";
import ReportsPage from "@/pages/ReportsPage";
import FinancialReportPage from "@/pages/FinancialReportPage";
import AccountsPage from "@/pages/AccountsPage";
import SettingsPage from "@/pages/SettingsPage";
import NotFound from "@/pages/NotFound";
import EmployeesPage from "@/pages/EmployeesPage";
import EmployeeDetailsPage from "@/pages/EmployeeDetailsPage";
import UsersPage from "@/pages/UsersPage";
import BonusRulesPage from "@/pages/BonusRulesPage";

// Attendance Module
import AttendancePage from "@/pages/AttendancePage";
import EmployeeAttendanceDetailsPage from "@/pages/EmployeeAttendanceDetailsPage";
import AttendanceRulesPage from "@/pages/AttendanceRulesPage";
import AttendanceReportsPage from "@/pages/AttendanceReportsPage";
import FingerprintSettingsPage from "@/pages/FingerprintSettingsPage";

// Booking Module
import BookingsPage from "@/pages/BookingsPage";


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected Route wrapper
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" dir="rtl">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
};

// Public Route wrapper (redirect to dashboard if authenticated)
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" dir="rtl">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
      <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />

      {/* Protected routes */}
      <Route path="/" element={<ProtectedRoute><InvoicePage /></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

      <Route path="/invoices" element={<ProtectedRoute><InvoicesListPage /></ProtectedRoute>} />
      <Route path="/invoice/:id" element={<ProtectedRoute><InvoiceDetailsPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
      <Route path="/financial-report" element={<ProtectedRoute><FinancialReportPage /></ProtectedRoute>} />

      <Route path="/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
      <Route path="/customers/:id" element={<ProtectedRoute><CustomerDetailsPage /></ProtectedRoute>} />
      <Route path="/products" element={<ProtectedRoute><ProductsPage /></ProtectedRoute>} />
      <Route path="/services" element={<ProtectedRoute><ServicesPage /></ProtectedRoute>} />
      <Route path="/expenses" element={<ProtectedRoute><ExpensesPage /></ProtectedRoute>} />
      <Route path="/daily" element={<ProtectedRoute><DailyRegisterPage /></ProtectedRoute>} />
      <Route path="/expenses/export" element={<ProtectedRoute><ExpenseExportPage /></ProtectedRoute>} />
      <Route path="/accounts" element={<ProtectedRoute><AccountsPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute><UsersPage /></ProtectedRoute>} />

      <Route path="/employees" element={<ProtectedRoute><EmployeesPage /></ProtectedRoute>} />
      <Route path="/employees/:id" element={<ProtectedRoute><EmployeeDetailsPage /></ProtectedRoute>} />
      <Route path="/bonuses" element={<ProtectedRoute><BonusRulesPage /></ProtectedRoute>} />

      {/* Attendance Module Routes */}
      <Route path="/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
      <Route path="/attendance/employee/:employeeId" element={<ProtectedRoute><EmployeeAttendanceDetailsPage /></ProtectedRoute>} />
      <Route path="/attendance/rules" element={<ProtectedRoute><AttendanceRulesPage /></ProtectedRoute>} />
      <Route path="/attendance/reports" element={<ProtectedRoute><AttendanceReportsPage /></ProtectedRoute>} />
      <Route path="/attendance/fingerprint" element={<ProtectedRoute><FingerprintSettingsPage /></ProtectedRoute>} />

      {/* Booking Module Routes */}
      <Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />

      {/* Catch all */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster position="top-center" richColors />
        <HashRouter>
          <AuthProvider>
            <EmployeeProvider>
              <AccountsProvider>
                <CustomersProvider>
                  <InvoiceProvider>
                    <ProductsProvider>
                      <ExpensesProvider>
                        <ConfirmDialogProvider>
                          <AppRoutes />
                        </ConfirmDialogProvider>
                      </ExpensesProvider>
                    </ProductsProvider>
                  </InvoiceProvider>
                </CustomersProvider>
              </AccountsProvider>
            </EmployeeProvider>
          </AuthProvider>
        </HashRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
