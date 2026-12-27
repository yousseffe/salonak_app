import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sparkles, Heart, Menu, X, LayoutDashboard, LogOut, Settings } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const navItems = [
  { to: "/admin/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { to: "/admin/services", label: "الخدمات", icon: Sparkles },
  { to: "/admin/bookings", label: "الحجوزات", icon: Heart },
  { to: "/admin/settings", label: "الإعدادات", icon: Settings },
];

export const AdminLayout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    toast.success("تم تسجيل الخروج بنجاح");
    navigate("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar with gradient */}
      <aside className="hidden md:flex w-72 flex-col gradient-bg text-white border-l border-white/10 shadow-2xl relative overflow-hidden">
        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2"></div>

        <div className="p-6 border-b border-white/20 backdrop-blur-sm relative z-10">
          <div className="flex items-center gap-3.5 group cursor-pointer">
            <div className="w-12 h-12 rounded-2xl bg-white/10 p-1.5 backdrop-blur-md flex items-center justify-center shadow-xl border border-white/20 ring-1 ring-white/30 transition-transform duration-300 group-hover:scale-105">
              <img src="/image.png" alt="Salonak" className="w-full h-full object-contain filter drop-shadow-md rounded-xl" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white leading-tight">Salonak</h1>
              <p className="text-xs text-white/70 mt-0.5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white/90 animate-pulse" />
                Beauty Center
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 relative z-10">
          {navItems.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex items-center gap-4 px-5 py-3.5 rounded-2xl text-sm font-medium transition-all duration-300 group relative overflow-hidden",
                pathname.startsWith(to)
                  ? "bg-white/25 text-white shadow-lg backdrop-blur-md scale-105"
                  : "text-white/70 hover:bg-white/15 hover:text-white hover:scale-102"
              )}
            >
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300",
                pathname.startsWith(to)
                  ? "bg-white/20 shadow-md"
                  : "bg-white/10 group-hover:bg-white/15"
              )}>
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-base">{label}</span>
              {pathname.startsWith(to) && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-8 bg-white rounded-r-full"></div>
              )}
            </Link>
          ))}
        </nav>

        <div className="p-6 border-t border-white/20 backdrop-blur-sm relative z-10 space-y-3">
          {/* Logout Button */}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-5 py-3 rounded-2xl text-sm font-medium text-white/70 hover:bg-white/15 hover:text-white transition-all duration-300 group"
          >
            <div className="w-10 h-10 rounded-xl bg-white/10 group-hover:bg-white/15 flex items-center justify-center transition-all duration-300">
              <LogOut className="h-5 w-5" />
            </div>
            <span className="text-base">تسجيل الخروج</span>
          </button>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-center">
            <Heart className="w-8 h-8 mx-auto mb-2 text-white/80" />
            <p className="text-xs text-white/60">Made with ❤️ by Ahmed Amr</p>
            <p className="text-[10px] text-white/40 mt-1">© 2026 Salonak</p>
          </div>
        </div>
      </aside>

      {/* Mobile header with gradient */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 gradient-bg text-white border-b border-white/20 backdrop-blur-lg shadow-xl">
        <div className="flex items-center justify-between px-5 h-16">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg">Salonak</span>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2.5 rounded-xl hover:bg-white/20 transition-all duration-300 backdrop-blur-md"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {mobileOpen && (
          <nav className="px-4 pb-4 space-y-2 border-t border-white/20 pt-4 backdrop-blur-xl bg-gradient-to-b from-transparent to-black/10">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300",
                  pathname.startsWith(to)
                    ? "bg-white/25 text-white shadow-lg backdrop-blur-md"
                    : "text-white/70 hover:bg-white/15 hover:text-white"
                )}
              >
                <div className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center",
                  pathname.startsWith(to) ? "bg-white/20" : "bg-white/10"
                )}>
                  <Icon className="h-4 w-4" />
                </div>
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {/* Main content with subtle background */}
      <main className="flex-1 overflow-auto pt-16 md:pt-0 relative">
        <div className="p-6 md:p-10 w-full relative z-10">{children}</div>
      </main>
    </div>
  );
};
