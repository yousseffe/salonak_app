import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { Service, Booking } from "@/types";
import { slugify } from "@/lib/slugify";

interface AppContextType {
  services: Service[];
  bookings: Booking[];
  addService: (data: Omit<Service, "id" | "slug" | "createdAt">) => Service;
  updateService: (id: string, data: Partial<Omit<Service, "id" | "slug" | "createdAt">>) => void;
  deleteService: (id: string) => void;
  addBooking: (data: Omit<Booking, "id" | "createdAt">) => { success: boolean; error?: string };
  deleteBooking: (id: string) => void;
  getServiceBySlug: (slug: string) => Service | undefined;
  cleanOldBookings: (days: number) => void;
}

const AppContext = createContext<AppContextType | null>(null);

const STORAGE_KEY = "bookflow-data";

interface AppState {
  services: Service[];
  bookings: Booking[];
}

const loadState = (): AppState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { services: [], bookings: [] };
  } catch {
    return { services: [], bookings: [] };
  }
};

const genId = () => crypto.randomUUID();

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [services, setServices] = useState<Service[]>(() => loadState().services);
  const [bookings, setBookings] = useState<Booking[]>(() => loadState().bookings);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ services, bookings }));
  }, [services, bookings]);

  const makeUniqueSlug = useCallback(
    (title: string, excludeId?: string) => {
      let base = slugify(title);
      let slug = base;
      let i = 1;
      while (services.some((s) => s.slug === slug && s.id !== excludeId)) {
        slug = `${base}-${i++}`;
      }
      return slug;
    },
    [services]
  );

  const addService = useCallback(
    (data: Omit<Service, "id" | "slug" | "createdAt">) => {
      const service: Service = {
        ...data,
        id: genId(),
        slug: makeUniqueSlug(data.title),
        createdAt: new Date().toISOString(),
      };
      setServices((prev) => [...prev, service]);
      return service;
    },
    [makeUniqueSlug]
  );

  const updateService = useCallback(
    (id: string, data: Partial<Omit<Service, "id" | "slug" | "createdAt">>) => {
      setServices((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const updated = { ...s, ...data };
          if (data.title) updated.slug = makeUniqueSlug(data.title, id);
          return updated;
        })
      );
    },
    [makeUniqueSlug]
  );

  const deleteService = useCallback((id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
    setBookings((prev) => prev.filter((b) => b.serviceId !== id));
  }, []);

  const addBooking = useCallback(
    (data: Omit<Booking, "id" | "createdAt">) => {
      const duplicate = bookings.some(
        (b) =>
          b.serviceId === data.serviceId &&
          b.phone === data.phone &&
          b.bookingDate === data.bookingDate
      );
      if (duplicate) {
        return { success: false, error: "لديك حجز بالفعل في هذا التاريخ." };
      }
      const booking: Booking = {
        ...data,
        id: genId(),
        createdAt: new Date().toISOString(),
      };
      setBookings((prev) => [...prev, booking]);
      return { success: true };
    },
    [bookings]
  );

  const deleteBooking = useCallback((id: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const getServiceBySlug = useCallback(
    (slug: string) => services.find((s) => s.slug === slug),
    [services]
  );

  const cleanOldBookings = useCallback((days: number) => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    setBookings((prev) => prev.filter((b) => new Date(b.createdAt) > cutoff));
  }, []);

  return (
    <AppContext.Provider
      value={{
        services,
        bookings,
        addService,
        updateService,
        deleteService,
        addBooking,
        deleteBooking,
        getServiceBySlug,
        cleanOldBookings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
};
