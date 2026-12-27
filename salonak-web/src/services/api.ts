import axios, { AxiosResponse } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Handle 401 Unauthorized - redirect to login
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    
    const message = error.response?.data?.message || error.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

// --- Interfaces ---

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Service {
  _id: string;
  title: string;
  description: string;
  price: number;
  images: Array<{ url: string; publicId: string }>;
  videoUrl?: { url: string; publicId: string };
  availableDays: number[];
  slug: string;
  isActive: boolean;
  viewCount: number;
  bookingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  _id: string;
  serviceId?: Service | string | null;
  phone: string;
  bookingDate: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  notes?: string;
  customerName?: string;
  customerEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  overview: {
    totalServices: number;
    activeServices: number;
    totalBookings: number;
    recentBookings: number;
    totalViews: number;
    uniqueVisitors: number;
    conversionRate: string;
  };
  platforms: {
    mobile: number;
    tablet: number;
    desktop: number;
  };
  sources: {
    direct: number;
    social: number;
    search: number;
    referral: number;
  };
  topServices: Service[];
}

export interface TimelineData {
  date: string;
  pageViews: number;
  uniqueVisitors: number;
  bookings: number;
}

export interface PlatformData {
  mobile: number;
  tablet: number;
  desktop: number;
  unknown: number;
}

export interface SourceData {
  direct: number;
  social: number;
  search: number;
  referral: number;
  other: number;
}

// --- API Methods ---

// Services API
export const servicesAPI = {
  getAll: (params?: any): Promise<ApiResponse<Service[]>> => api.get('/services', { params }),
  getOne: (idOrSlug: string): Promise<ApiResponse<Service>> => {
    // Forward UTM params from browser URL to backend for analytics tracking
    const browserParams = new URLSearchParams(window.location.search);
    const utmParams: Record<string, string> = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
      const val = browserParams.get(key);
      if (val) utmParams[key] = val;
    }
    return api.get(`/services/${idOrSlug}`, { params: utmParams });
  },
  create: (data: any): Promise<ApiResponse<Service>> => api.post('/services', data),
  update: (id: string, data: any): Promise<ApiResponse<Service>> => api.put(`/services/${id}`, data),
  delete: (id: string): Promise<ApiResponse<void>> => api.delete(`/services/${id}`),
  getStats: (id: string): Promise<ApiResponse<any>> => api.get(`/services/${id}/stats`),
};

// Bookings API
export const bookingsAPI = {
  getAll: (params?: any): Promise<ApiResponse<Booking[]>> => api.get('/bookings', { params }),
  getOne: (id: string): Promise<ApiResponse<Booking>> => api.get(`/bookings/${id}`),
  create: (data: any): Promise<ApiResponse<Booking>> => api.post('/bookings', data),
  update: (id: string, data: any): Promise<ApiResponse<Booking>> => api.put(`/bookings/${id}`, data),
  delete: (id: string): Promise<ApiResponse<void>> => api.delete(`/bookings/${id}`),
  exportExcel: () => api.get('/bookings/export/excel', { responseType: 'blob' }),
  getStats: (params?: any): Promise<ApiResponse<any>> => api.get('/bookings/stats/overview', { params }),
};

// Analytics API
export const analyticsAPI = {
  getDashboard: (params?: any): Promise<ApiResponse<DashboardStats>> => api.get('/analytics/dashboard', { params }),
  getTimeline: (params?: any): Promise<ApiResponse<TimelineData[]>> => api.get('/analytics/timeline', { params }),
  getPlatforms: (params?: any): Promise<ApiResponse<PlatformData>> => api.get('/analytics/platforms', { params }),
  getSources: (params?: any): Promise<ApiResponse<SourceData>> => api.get('/analytics/sources', { params }),
  getServiceAnalytics: (serviceId: string, params?: any): Promise<ApiResponse<any>> => api.get(`/analytics/service/${serviceId}`, { params }),
};

// Upload API
export const uploadAPI = {
  single: (file: File, folder = 'service-flow'): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    return api.post('/upload/single', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  multiple: (files: File[], folder = 'service-flow'): Promise<ApiResponse<any[]>> => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    formData.append('folder', folder);
    return api.post('/upload/multiple', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  delete: (publicId: string, resourceType = 'image'): Promise<ApiResponse<void>> => {
    return api.delete(`/upload/${encodeURIComponent(publicId)}`, {
      data: { resourceType },
    });
  },
};

// Settings Interface
export interface Settings {
  _id: string;
  businessName: string;
  businessNameAr: string;
  phone: string;
  email: string;
  address: string;
  addressAr: string;
  locationLink: string;
  facebook?: string;
  instagram?: string;
  whatsapp?: string;
  workingHours: string;
  workingHoursAr: string;
  logoUrl: string;
  createdAt: string;
  updatedAt: string;
}

// Settings API
export const settingsAPI = {
  get: (): Promise<ApiResponse<Settings>> => api.get('/settings'),
  update: (data: Partial<Settings>): Promise<ApiResponse<Settings>> => api.put('/settings', data),
  initialize: (): Promise<ApiResponse<Settings>> => api.post('/settings/initialize'),
};

export default api;
