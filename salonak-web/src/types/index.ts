export interface Service {
  id: string;
  title: string;
  description: string;
  price: number;
  images: string[];
  videoUrl: string;
  availableDays: number[];
  slug: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  serviceId?: string | null;
  phone: string;
  bookingDate: string;
  createdAt: string;
}
