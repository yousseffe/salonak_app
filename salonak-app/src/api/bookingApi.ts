/**
 * ============================================
 * BOOKING BACKEND API CLIENT
 * ============================================
 *
 * Separate HTTP client for the booking backend.
 * Authenticates via a static API Key (X-API-Key header)
 * so the desktop admin doesn't need a separate login.
 */

import axios, { AxiosInstance } from 'axios';

// ============================================
// CONFIGURATION
// ============================================

export const BOOKING_API_URL = import.meta.env.VITE_BOOKING_API_URL || "";
/** Online booking appears only when a server is configured for this shop. */
export const BOOKING_ENABLED = Boolean(BOOKING_API_URL);
const DESKTOP_API_KEY = import.meta.env.VITE_BOOKING_API_KEY || '';

// ============================================
// TYPES
// ============================================

export interface BookingService {
  _id: string;
  title: string;
  slug: string;
  price: number;
  description?: string;
  availableDays: number[];
  isActive: boolean;
  images?: { url: string; publicId: string }[];
  viewCount: number;
  bookingCount: number;
  createdAt: string;
}

export interface BookingData {
  _id: string;
  serviceId?: BookingService | { _id: string; title: string; slug: string; price: number } | null;
  phone: string;
  bookingDate: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  notes?: string;
  customerName?: string;
  customerEmail?: string;
  source?: 'website' | 'desktop' | 'manual';
  createdAt: string;
  updatedAt: string;
}

export interface BookingListResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  pages: number;
  data: BookingData[];
}

export interface BookingStatsResponse {
  success: boolean;
  data: {
    total: number;
    byStatus: Record<string, number>;
    recent: BookingData[];
  };
}

export interface CreateBookingPayload {
  serviceId?: string;
  phone: string;
  bookingDate: string;
  customerName?: string;
  customerEmail?: string;
  notes?: string;
  status?: 'pending' | 'confirmed';
}

// ============================================
// AXIOS INSTANCE — API Key Auth (no login needed)
// ============================================

const bookingAxios: AxiosInstance = axios.create({
  baseURL: BOOKING_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': DESKTOP_API_KEY,
  },
});

/**
 * Test connectivity to the booking backend
 * Returns true if the backend is reachable and the API key is valid
 */
export const testBookingConnection = async (): Promise<boolean> => {
  try {
    const { data } = await bookingAxios.get('/bookings/stats/overview');
    return data.success === true;
  } catch {
    return false;
  }
};

// ============================================
// BOOKING API
// ============================================

export const bookingApi = {
  /** Get all bookings (paginated, filterable) */
  getAll: async (params?: {
    page?: number;
    limit?: number;
    serviceId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<BookingListResponse> => {
    const { data } = await bookingAxios.get('/bookings', { params });
    return data;
  },

  /** Get single booking by ID */
  getById: async (id: string): Promise<BookingData> => {
    const { data } = await bookingAxios.get(`/bookings/${id}`);
    return data.data;
  },

  /** Create booking from admin/desktop */
  create: async (payload: CreateBookingPayload): Promise<BookingData> => {
    const { data } = await bookingAxios.post('/bookings/admin', payload);
    return data.data;
  },

  /** Update booking (status, notes, etc.) */
  update: async (id: string, payload: Partial<{
    status: string;
    bookingDate: string;
    notes: string;
    customerName: string;
    customerEmail: string;
  }>): Promise<BookingData> => {
    const { data } = await bookingAxios.put(`/bookings/${id}`, payload);
    return data.data;
  },

  /** Delete booking */
  delete: async (id: string): Promise<void> => {
    await bookingAxios.delete(`/bookings/${id}`);
  },

  /** Get booking statistics */
  getStats: async (params?: {
    startDate?: string;
    endDate?: string;
  }): Promise<BookingStatsResponse['data']> => {
    const { data } = await bookingAxios.get('/bookings/stats/overview', { params });
    return data.data;
  },

  /** Get recent bookings after a timestamp (for polling) */
  getRecent: async (since: string): Promise<BookingData[]> => {
    const { data } = await bookingAxios.get('/bookings/recent', { params: { since } });
    return data.data;
  },

  /** Get all services (for booking creation dropdown) */
  getServices: async (): Promise<BookingService[]> => {
    const { data } = await bookingAxios.get('/services', { params: { isActive: 'true' } });
    return data.data;
  },

  /** Export bookings to Excel — returns blob */
  exportExcel: async (): Promise<Blob> => {
    const { data } = await bookingAxios.get('/bookings/export/excel', { responseType: 'blob' });
    return data;
  },
};
